/**
 * VisualAssistant — Guided conversational voice assistant for Visual Impairment mode
 *
 * State machine flow:
 *   idle → menu → subject_list → lesson_list → lesson_open → quiz_active → quiz_done
 *
 * On dashboard login:
 *   1. Greets student and reads the main menu (what it can do)
 *   2. Student says "lessons" → reads available subjects for their grade
 *   3. Student says a subject → reads lessons in that subject (numbered)
 *   4. Student says a lesson number or title → navigates to that lesson
 *   5. When student is on a lesson and says "quiz" → clicks start quiz
 *   6. After quiz starts: reads question + "Option 1: ..., Option 2: ..., Option 3: ..., Option 4: ..."
 *   7. Student says "option 1/2/3/4" → marks selection, reads confirmation
 *   8. Student says "next" or "submit" → advances or submits
 *   9. Reads final score
 *
 * Always available commands: dashboard, settings, analytics, knowledge graph,
 *   read the page, read my score, read my streak, help, stop, breathing, open tutor
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { speak, stopSpeaking } from "@/lib/tts";
import api from "@/lib/api";
import { Mic, MicOff } from "lucide-react";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ─── State machine states ────────────────────────────────────────────────────
const STATE = {
  IDLE:         "idle",           // just listening, no guided flow
  MENU:         "menu",           // read main menu, waiting for choice
  SUBJECT_LIST: "subject_list",   // listed subjects, waiting for subject choice
  LESSON_LIST:  "lesson_list",    // listed lessons, waiting for lesson number/name
  QUIZ_ACTIVE:  "quiz_active",    // reading questions, waiting for option X
};

// ─── Subject display names ────────────────────────────────────────────────────
const SUBJECT_NAMES = {
  mathematics:    "Mathematics",
  science:        "Science",
  english:        "English",
  evs:            "Environmental Studies",
  social_studies: "Social Studies",
  computer_science:"Computer Science",
  physics:        "Physics",
  chemistry:      "Chemistry",
  biology:        "Biology",
  information_tech:"Information Technology",
};

// ─── Main menu spoken text ───────────────────────────────────────────────────
const MAIN_MENU = `Here is what I can do. Say the number or the name.
  One: Lessons — browse subjects and open a lesson.
  Two: Quiz — start the quiz on the current lesson.
  Three: Dashboard — go back to dashboard.
  Four: Settings — open settings.
  Five: Analytics — view your progress.
  Six: Knowledge Graph — see your learning map.
  Seven: Read the page — hear everything on screen.
  Eight: Breathing — open a breathing exercise.
  Nine: Open tutor — chat with Neura AI tutor.
  Say Help anytime to hear this menu again.`;

// ─── Utility: ordinal word to number ────────────────────────────────────────
function wordToNumber(text) {
  const map = {
    one: 1, first: 1, "1": 1,
    two: 2, second: 2, "2": 2,
    three: 3, third: 3, "3": 3,
    four: 4, fourth: 4, "4": 4,
    five: 5, fifth: 5, "5": 5,
    six: 6, sixth: 6, "6": 6,
    seven: 7, seventh: 7, "7": 7,
    eight: 8, eighth: 8, "8": 8,
    nine: 9, ninth: 9, "9": 9,
    ten: 10, tenth: 10, "10": 10,
  };
  const lower = text.toLowerCase().trim();
  for (const [word, num] of Object.entries(map)) {
    if (lower.includes(word)) return num;
  }
  return null;
}

// ─── Read current quiz question from DOM ─────────────────────────────────────
function readCurrentQuestion() {
  const qEl = document.querySelector("[data-testid='quiz-question']");
  if (!qEl) return null;
  const question = qEl.textContent?.trim();
  if (!question) return null;

  // Collect option buttons — they have data-testid="quiz-option-{optionText}"
  const optionBtns = Array.from(document.querySelectorAll("[data-testid^='quiz-option-']"));
  if (optionBtns.length === 0) return null;

  const options = optionBtns.map((btn, i) => {
    // Strip data-testid prefix to get option text; fallback to button text
    const raw = btn.textContent?.trim() || "";
    // Remove leading checkmark if already selected
    return raw.replace(/^✓\s*/, "");
  });

  const optionText = options
    .map((opt, i) => `Option ${i + 1}: ${opt}`)
    .join(". ");

  return `Question: ${question}. ${optionText}. Say Option 1, 2, 3, or 4 to select your answer.`;
}

// ─── Get question number indicator ──────────────────────────────────────────
function readQuestionProgress() {
  const progressEl = document.querySelector("[data-testid='quiz-progress']");
  return progressEl?.textContent?.trim() || "";
}

export default function VisualAssistant({ onCommand }) {
  const navigate   = useNavigate();
  const location   = useLocation();
  const { user }   = useAuth();
  const { setBreathingActive } = useAppStore();

  const [listening,  setListening]  = useState(false);
  const [transcript, setTranscript] = useState("");
  const [lastCmd,    setLastCmd]    = useState("");
  const [showPanel,  setShowPanel]  = useState(false);

  // State machine
  const [flowState, setFlowState]     = useState(STATE.IDLE);
  const flowStateRef                   = useRef(STATE.IDLE);

  // Subject / lesson cache for guided flow
  const subjectsRef  = useRef([]);   // [{key, name}]
  const lessonsRef   = useRef([]);   // lesson objects from API

  const recognitionRef  = useRef(null);
  const shouldListenRef = useRef(false);
  const lastSpokenRef   = useRef("");
  const hasGreetedRef   = useRef(false);

  // Keep flowStateRef in sync
  const setFlow = useCallback((s) => {
    flowStateRef.current = s;
    setFlowState(s);
  }, []);

  // ── Announce helper (deduplicates repeated speech) ───────────────────────
  const announce = useCallback((text) => {
    if (text === lastSpokenRef.current) return;
    lastSpokenRef.current = text;
    stopSpeaking();
    speak(text);
    setLastCmd(text);
    setTimeout(() => setLastCmd(""), 5000);
  }, []);

  // ── Step: read subjects for student's grade ───────────────────────────────
  const listSubjects = useCallback(async () => {
    const grade = user?.grade_level || "class_5";
    announce("Let me find your subjects. One moment.");
    try {
      const r = await api.get(`/lessons?grade=${grade}`);
      const lessons = r.data.lessons || [];
      // Unique subjects in order
      const seen = new Set();
      const subjects = [];
      for (const l of lessons) {
        if (l.subject && !seen.has(l.subject)) {
          seen.add(l.subject);
          subjects.push({ key: l.subject, name: SUBJECT_NAMES[l.subject] || l.subject.replace(/_/g, " ") });
        }
      }
      subjectsRef.current = subjects;
      lessonsRef.current  = lessons;

      if (subjects.length === 0) {
        announce("No subjects found for your grade. Please check your settings.");
        setFlow(STATE.IDLE);
        return;
      }

      const list = subjects
        .map((s, i) => `${i + 1}: ${s.name}`)
        .join(". ");
      announce(`Here are your subjects. ${list}. Say the number or subject name to hear its lessons.`);
      setFlow(STATE.SUBJECT_LIST);
    } catch {
      announce("Could not load subjects. Please check your internet connection.");
      setFlow(STATE.IDLE);
    }
  }, [user, announce, setFlow]);

  // ── Step: read lessons for a chosen subject ───────────────────────────────
  const listLessonsForSubject = useCallback((subjectKey) => {
    const lessons = lessonsRef.current.filter(l => l.subject === subjectKey);
    if (lessons.length === 0) {
      announce(`No lessons found for ${SUBJECT_NAMES[subjectKey] || subjectKey}. Try another subject.`);
      return;
    }
    const subjectName = SUBJECT_NAMES[subjectKey] || subjectKey.replace(/_/g, " ");
    const list = lessons
      .slice(0, 9)
      .map((l, i) => `${i + 1}: ${l.title}`)
      .join(". ");
    // Store filtered list for indexed selection
    subjectsRef.current = subjectsRef.current; // keep
    lessonsRef.current  = lessons; // replace with subject-filtered
    announce(`${subjectName} has these lessons. ${list}. Say the number to open a lesson, or say back to hear subjects again.`);
    setFlow(STATE.LESSON_LIST);
  }, [announce, setFlow]);

  // ── Step: open a lesson by index ─────────────────────────────────────────
  const openLessonByIndex = useCallback((n) => {
    const lesson = lessonsRef.current[n - 1];
    if (!lesson) {
      announce(`I could not find lesson number ${n}. Please say a number from the list.`);
      return;
    }
    announce(`Opening ${lesson.title}.`);
    navigate(`/lesson/${lesson.id}`);
    setFlow(STATE.IDLE);
  }, [navigate, announce, setFlow]);

  // ── Step: read quiz question after a short DOM-settle delay ──────────────
  const readQuestion = useCallback((delay = 600) => {
    setTimeout(() => {
      const text = readCurrentQuestion();
      if (text) {
        announce(text);
        setFlow(STATE.QUIZ_ACTIVE);
      } else {
        // Might still be loading
        setTimeout(() => {
          const text2 = readCurrentQuestion();
          if (text2) {
            announce(text2);
            setFlow(STATE.QUIZ_ACTIVE);
          } else {
            announce("I could not find the question on screen. Please try again.");
          }
        }, 1200);
      }
    }, delay);
  }, [announce, setFlow]);

  // ── Global always-available command handler ───────────────────────────────
  const handleAlwaysOn = useCallback((lower) => {
    if (/\b(dashboard|go home|home)\b/.test(lower)) {
      navigate("/dashboard"); announce("Opening dashboard."); setFlow(STATE.IDLE); return true;
    }
    if (/\bsettings\b/.test(lower)) {
      navigate("/settings"); announce("Opening settings."); setFlow(STATE.IDLE); return true;
    }
    if (/\b(knowledge graph|graph|my graph)\b/.test(lower)) {
      navigate("/knowledge-graph"); announce("Opening knowledge graph."); setFlow(STATE.IDLE); return true;
    }
    if (/\b(analytics|my progress|progress)\b/.test(lower)) {
      navigate("/analytics"); announce("Opening analytics."); setFlow(STATE.IDLE); return true;
    }
    if (/\b(stop|quiet|silence|stop reading)\b/.test(lower)) {
      stopSpeaking(); announce("Stopped."); return true;
    }
    if (/\b(read (the )?page|read (this|aloud))\b/.test(lower)) {
      const main = document.getElementById("main-content");
      const text = main?.innerText?.slice(0, 3000) || document.body.innerText.slice(0, 3000);
      stopSpeaking(); speak(text); return true;
    }
    if (/\b(read my score|my score)\b/.test(lower)) {
      const score = document.querySelector("[data-testid='quiz-score']")?.textContent;
      announce(score ? `Your score is ${score}.` : "No quiz score found on this page."); return true;
    }
    if (/\b(streak|my streak|my days)\b/.test(lower)) {
      const streak = user?.streak || 0;
      announce(`Your streak is ${streak} day${streak !== 1 ? "s" : ""}.`); return true;
    }
    if (/\b(my level|my xp|level)\b/.test(lower)) {
      const xp = user?.xp || 0; const level = user?.level || 1;
      announce(`You are level ${level} with ${xp} experience points.`); return true;
    }
    if (/\b(breathing|breathe|calm|relax|stressed)\b/.test(lower)) {
      setBreathingActive(true); announce("Opening breathing exercise."); return true;
    }
    if (/\b(open tutor|ai tutor|tutor|neura)\b/.test(lower)) {
      document.querySelector("[data-testid='tutor-toggle-btn']")?.click();
      announce("Opening AI Tutor."); return true;
    }
    if (/\b(open roadmap|roadmap|study plan)\b/.test(lower)) {
      document.querySelector("[data-testid='roadmap-toggle-btn']")?.click();
      announce("Opening roadmap."); return true;
    }
    if (/\b(help|what can you do|commands)\b/.test(lower)) {
      announce(MAIN_MENU); setFlow(STATE.MENU); return true;
    }
    if (/\b(hello|hi|greet)\b/.test(lower)) {
      announce(`Hello ${user?.name?.split(" ")[0] || ""}! I am Neura, your voice assistant. Say Help to hear what I can do.`); return true;
    }
    if (/\brepeat\b/.test(lower)) {
      speak(lastSpokenRef.current || "Nothing to repeat."); return true;
    }
    return false;
  }, [navigate, user, setBreathingActive, announce, setFlow]);

  // ── Main speech handler ───────────────────────────────────────────────────
  const handleSpeech = useCallback((text) => {
    const lower = text.toLowerCase().trim();

    // Always-on commands take priority in every state
    if (handleAlwaysOn(lower)) return;

    const state = flowStateRef.current;

    // ── IDLE / MENU ──────────────────────────────────────────────────────
    if (state === STATE.IDLE || state === STATE.MENU) {
      // "1" or "lessons" → list subjects
      if (/\b(1|one|lesson(s)?|open lesson(s)?|my lesson(s)?|start lesson)\b/.test(lower)) {
        listSubjects(); return;
      }
      // "quiz" / "start quiz" from lesson page
      if (/\b(quiz|start quiz|begin quiz|take quiz)\b/.test(lower)) {
        const startBtn = document.querySelector("[data-testid='start-quiz-btn']");
        if (startBtn) {
          startBtn.click();
          announce("Starting quiz. Get ready.");
          readQuestion(1200);
        } else if (document.querySelector("[data-testid='quiz-question']")) {
          announce("Quiz is already active.");
          readQuestion(300);
        } else {
          announce("Please open a lesson first, then say quiz.");
        }
        return;
      }
      // menu number shortcuts
      if (/\b(2|two)\b/.test(lower)) { navigate("/dashboard"); announce("Opening dashboard."); return; }
      if (/\b(3|three)\b/.test(lower)) { navigate("/dashboard"); announce("Going to dashboard."); return; }
      if (/\b(4|four)\b/.test(lower)) { navigate("/settings"); announce("Opening settings."); return; }
      if (/\b(5|five)\b/.test(lower)) { navigate("/analytics"); announce("Opening analytics."); return; }
      if (/\b(6|six)\b/.test(lower)) { navigate("/knowledge-graph"); announce("Opening knowledge graph."); return; }
      if (/\b(8|eight)\b/.test(lower)) { setBreathingActive(true); announce("Opening breathing."); return; }
      if (/\b(9|nine)\b/.test(lower)) { document.querySelector("[data-testid='tutor-toggle-btn']")?.click(); announce("Opening tutor."); return; }
      announce("I did not understand. Say Help to hear what I can do.");
      return;
    }

    // ── SUBJECT_LIST ─────────────────────────────────────────────────────
    if (state === STATE.SUBJECT_LIST) {
      const subjects = subjectsRef.current;
      // Try number
      const num = wordToNumber(lower);
      if (num && num <= subjects.length) {
        listLessonsForSubject(subjects[num - 1].key); return;
      }
      // Try subject name keyword
      for (const s of subjects) {
        const keywords = s.key.replace(/_/g, " ");
        if (lower.includes(keywords) || lower.includes(s.name.toLowerCase())) {
          listLessonsForSubject(s.key); return;
        }
      }
      // Math shorthand
      if (/\bmath(s)?\b/.test(lower)) { listLessonsForSubject("mathematics"); return; }
      if (/\bcomputer(s)?\b/.test(lower)) { listLessonsForSubject("computer_science"); return; }
      if (/\bsocial\b/.test(lower)) { listLessonsForSubject("social_studies"); return; }

      // back / repeat list
      if (/\b(back|again|repeat|list)\b/.test(lower)) {
        const list = subjects.map((s, i) => `${i + 1}: ${s.name}`).join(". ");
        announce(`Your subjects are. ${list}. Say a number or name.`);
        return;
      }
      announce(`I did not catch that subject. ${subjects.map((s, i) => `${i + 1}: ${s.name}`).join(". ")}. Say a number.`);
      return;
    }

    // ── LESSON_LIST ───────────────────────────────────────────────────────
    if (state === STATE.LESSON_LIST) {
      // "back" → go back to subject list
      if (/\b(back|subjects|go back|previous)\b/.test(lower)) {
        const grade = user?.grade_level || "class_5";
        api.get(`/lessons?grade=${grade}`).then(r => {
          lessonsRef.current = r.data.lessons || [];
          const seen = new Set();
          const subjects = [];
          for (const l of lessonsRef.current) {
            if (l.subject && !seen.has(l.subject)) {
              seen.add(l.subject);
              subjects.push({ key: l.subject, name: SUBJECT_NAMES[l.subject] || l.subject.replace(/_/g, " ") });
            }
          }
          subjectsRef.current = subjects;
          const list = subjects.map((s, i) => `${i + 1}: ${s.name}`).join(". ");
          announce(`Back to subjects. ${list}. Say a number or name.`);
          setFlow(STATE.SUBJECT_LIST);
        }).catch(() => { setFlow(STATE.IDLE); });
        return;
      }
      // Try lesson number
      const num = wordToNumber(lower);
      if (num) { openLessonByIndex(num); return; }
      // Try lesson title match
      const lessons = lessonsRef.current;
      const match = lessons.find(l => lower.includes(l.title.toLowerCase()));
      if (match) {
        announce(`Opening ${match.title}.`);
        navigate(`/lesson/${match.id}`);
        setFlow(STATE.IDLE);
        return;
      }
      // repeat list
      if (/\b(list|again|repeat)\b/.test(lower)) {
        const list = lessons.slice(0, 9).map((l, i) => `${i + 1}: ${l.title}`).join(". ");
        announce(`The lessons are. ${list}. Say a number to open one.`);
        return;
      }
      announce("Please say a lesson number, like say one, two, or three. Or say back to hear subjects.");
      return;
    }

    // ── QUIZ_ACTIVE ───────────────────────────────────────────────────────
    if (state === STATE.QUIZ_ACTIVE) {
      // "read question" / "repeat"
      if (/\b(read|repeat|again|what (was|is) the question)\b/.test(lower)) {
        const text = readCurrentQuestion();
        if (text) announce(text);
        else announce("Could not find question on screen.");
        return;
      }
      // Option selection
      const optionMap = {
        quiz_1: /\b(option (a|one|1)|answer (a|1)|first( option)?|number one|choose one)\b/,
        quiz_2: /\b(option (b|two|2)|answer (b|2)|second( option)?|number two|choose two)\b/,
        quiz_3: /\b(option (c|three|3)|answer (c|3)|third( option)?|number three|choose three)\b/,
        quiz_4: /\b(option (d|four|4)|answer (d|4)|fourth( option)?|number four|choose four)\b/,
      };
      for (const [key, pattern] of Object.entries(optionMap)) {
        if (pattern.test(lower)) {
          const idx = parseInt(key.replace("quiz_", "")) - 1;
          const optionBtns = document.querySelectorAll("[data-testid^='quiz-option-']");
          if (optionBtns[idx]) {
            optionBtns[idx].click();
            const optionText = optionBtns[idx].textContent?.replace(/^✓\s*/, "").trim() || `option ${idx + 1}`;
            announce(`Selected: ${optionText}. Say next to continue, or say another option to change.`);
          } else {
            announce(`Option ${idx + 1} not found. There may be fewer options.`);
          }
          return;
        }
      }
      // next / submit
      if (/\b(next( question)?|continue|go on|submit|finish|done|i.?m done)\b/.test(lower)) {
        const nextBtn = document.querySelector("[data-testid='quiz-next-btn']");
        if (nextBtn) {
          nextBtn.click();
          // Check if it was last question (results appear) or next question
          setTimeout(() => {
            const scoreEl = document.querySelector("[data-testid='quiz-score']");
            if (scoreEl) {
              const score = scoreEl.textContent?.trim();
              announce(`Quiz complete! Your score is ${score}. Great work! Say dashboard to go back.`);
              setFlow(STATE.IDLE);
            } else {
              // Next question loaded
              const progress = readQuestionProgress();
              const qText = readCurrentQuestion();
              if (qText) announce(`${progress ? progress + ". " : ""}${qText}`);
            }
          }, 800);
        } else {
          announce("No next button found. The quiz may already be finished.");
        }
        return;
      }
      // previous
      if (/\b(previous|go back|back)\b/.test(lower)) {
        document.querySelector("[data-testid='quiz-prev-btn']")?.click();
        setTimeout(() => { const t = readCurrentQuestion(); if (t) announce(t); }, 600);
        return;
      }
      announce("Say an option number to select your answer, or say next to move on.");
      return;
    }
  }, [
    handleAlwaysOn, listSubjects, listLessonsForSubject, openLessonByIndex,
    readQuestion, navigate, user, setBreathingActive, announce, setFlow,
  ]);

  // ── Page change — announce new page ──────────────────────────────────────
  useEffect(() => {
    const pageNames = {
      "/dashboard":       "Dashboard",
      "/settings":        "Settings",
      "/knowledge-graph": "Knowledge Graph",
      "/analytics":       "Analytics",
    };
    const name = pageNames[location.pathname] ||
      (location.pathname.startsWith("/lesson/") ? "Lesson page" : null);
    if (name) {
      setTimeout(() => speak(`Page changed to ${name}.`), 400);
    }
    // Reset quiz state when leaving a lesson
    if (!location.pathname.startsWith("/lesson/") && flowStateRef.current === STATE.QUIZ_ACTIVE) {
      setFlow(STATE.IDLE);
    }
  }, [location.pathname, setFlow]);

  // ── Auto-read quiz question when quiz phase mounts ────────────────────────
  // Watches DOM for quiz-question appearing (student clicked Start Quiz button via UI)
  useEffect(() => {
    if (!location.pathname.startsWith("/lesson/")) return;
    const observer = new MutationObserver(() => {
      if (flowStateRef.current === STATE.QUIZ_ACTIVE) return; // already reading
      const qEl = document.querySelector("[data-testid='quiz-question']");
      if (qEl) {
        // Quiz phase just appeared
        setFlow(STATE.QUIZ_ACTIVE);
        const text = readCurrentQuestion();
        if (text) {
          setTimeout(() => announce(text), 500);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [location.pathname, announce, setFlow]);

  // ── Speech recognition core ───────────────────────────────────────────────
  const startListening = useCallback(() => {
    if (!SR) return;
    try {
      const r = new SR();
      r.lang = "en-IN";
      r.continuous = true;
      r.interimResults = true;

      r.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text   = result[0].transcript;
        setTranscript(text);
        if (result.isFinal) {
          setTranscript("");
          handleSpeech(text);
        }
      };

      r.onerror = (e) => {
        if (e.error === "not-allowed") {
          announce("Microphone permission denied. Please allow microphone access in your browser.");
          setListening(false);
        } else if (e.error !== "aborted" && e.error !== "no-speech") {
          setListening(false);
        }
      };

      r.onend = () => {
        if (shouldListenRef.current) {
          try { r.start(); } catch (_) {}
        } else {
          setListening(false);
        }
      };

      recognitionRef.current = r;
      shouldListenRef.current = true;
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [handleSpeech, announce]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    recognitionRef.current?.stop();
    setListening(false);
    setTranscript("");
    announce("Voice assistant paused. Click the microphone button to resume.");
  }, [announce]);

  // ── Auto-start + initial greeting ────────────────────────────────────────
  useEffect(() => {
    if (!SR) return;

    if (!hasGreetedRef.current) {
      hasGreetedRef.current = true;
      const name = user?.name?.split(" ")[0] || "there";
      const page = location.pathname.startsWith("/lesson/") ? "lesson page" : "dashboard";
      setTimeout(() => {
        speak(
          `Welcome back, ${name}. I am Neura, your voice assistant. You are on the ${page}. ` +
          `I will guide you through everything. ` +
          `Say Lessons to browse your subjects and open a lesson. ` +
          `Say Quiz to start a quiz when you are on a lesson. ` +
          `Say Help to hear everything I can do. ` +
          `I am always listening.`
        );
      }, 2500);
    }

    startListening();
    return () => {
      shouldListenRef.current = false;
      recognitionRef.current?.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!SR) return null;

  // ── UI ────────────────────────────────────────────────────────────────────
  const stateLabel = {
    [STATE.IDLE]:         "Listening",
    [STATE.MENU]:         "Main Menu",
    [STATE.SUBJECT_LIST]: "Choose Subject",
    [STATE.LESSON_LIST]:  "Choose Lesson",
    [STATE.QUIZ_ACTIVE]:  "Quiz Mode",
  }[flowState] || "Listening";

  return (
    <div
      className="fixed bottom-20 right-4 z-[200] flex flex-col items-end gap-2"
      role="complementary"
      aria-label="Visual assistant controls"
    >
      {/* Screen reader live region */}
      <div role="status" aria-live="assertive" aria-atomic="true" className="sr-only">
        {lastCmd}
      </div>

      {/* Transcript bubble */}
      {transcript && (
        <div
          className="px-4 py-2 rounded-2xl border-2 border-[#4F46E5] bg-white text-[#0F172A] text-sm font-bold max-w-[220px] text-center shadow-lg"
          aria-live="polite"
        >
          🎤 "{transcript}"
        </div>
      )}

      {/* Last command feedback */}
      {lastCmd && !transcript && (
        <div className="px-4 py-2 rounded-2xl bg-[#CCFBF1] border-2 border-[#0D9488] text-[#0F766E] text-xs font-bold max-w-[220px] text-center shadow">
          ✓ {lastCmd.length > 60 ? "Done" : lastCmd}
        </div>
      )}

      {/* Help panel */}
      {showPanel && (
        <div
          className="bg-white border-2 border-[#E2E8F0] rounded-2xl p-4 w-72 shadow-xl text-xs"
          role="dialog"
          aria-label="Voice commands reference"
        >
          <p className="font-black text-[#4F46E5] uppercase tracking-wider mb-3 text-[11px]">Voice Commands</p>
          {[
            ["Getting started",   '"Help" — hear this menu. "Lessons" — browse subjects.'],
            ["Navigation",        '"Dashboard", "Settings", "Knowledge Graph", "Analytics"'],
            ["Browse lessons",    '"Lessons" → say subject number → say lesson number'],
            ["Quiz",              '"Quiz" or "Start quiz" → say option 1/2/3/4 → "Next"'],
            ["Reading",           '"Read the page", "Read my score", "Read my streak"'],
            ["Tools",             '"Open tutor", "Breathing", "Open roadmap"'],
            ["Controls",          '"Stop", "Repeat", "Back"'],
          ].map(([cat, cmds]) => (
            <div key={cat} className="mb-2">
              <p className="font-bold text-[#0F172A] mb-0.5">{cat}</p>
              <p className="text-[#64748B] leading-relaxed">{cmds}</p>
            </div>
          ))}
        </div>
      )}

      {/* Button row */}
      <div className="flex items-center gap-2">
        {/* Help */}
        <button
          onClick={() => { setShowPanel(v => !v); speak(showPanel ? "Commands panel closed." : MAIN_MENU); }}
          className="w-10 h-10 rounded-full border-2 border-[#E2E8F0] bg-white text-[#4F46E5] flex items-center justify-center shadow-lg hover:bg-[#EEF2FF] transition-colors"
          aria-label="Voice commands help"
          title="Voice commands"
        >
          <span className="text-base font-black">?</span>
        </button>

        {/* Mic */}
        <button
          onClick={listening ? stopListening : startListening}
          className={`w-16 h-16 rounded-full border-4 flex items-center justify-center shadow-xl transition-all ${
            listening
              ? "bg-[#E11D48] border-[#9F1239] text-white animate-pulse"
              : "bg-[#4F46E5] border-[#3730A3] text-white hover:bg-[#4338CA]"
          }`}
          aria-label={listening ? "Pause voice assistant" : "Start voice assistant"}
          aria-pressed={listening}
          title={listening ? "Listening… click to pause" : "Click to start voice assistant"}
        >
          {listening ? <Mic className="w-8 h-8" /> : <MicOff className="w-8 h-8" />}
        </button>
      </div>

      {/* State label */}
      <p className="text-[10px] text-[#64748B] text-center mt-0.5 font-semibold">
        {listening ? `🔴 ${stateLabel}` : "⏸ Paused"}
      </p>
    </div>
  );
}
