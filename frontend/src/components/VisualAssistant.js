/**
 * VisualAssistant — Full conversational voice assistant for Visual Impairment mode
 *
 * Mounts automatically when disability === "visual"
 * Runs always-on speech recognition and speaks proactively.
 *
 * Capabilities:
 *  NAVIGATION   — "go to dashboard", "open settings", "open lessons", "knowledge graph"
 *  READING      — "read the page", "read my score", "read my streak", "repeat"
 *  LESSONS      — "open [subject]", "start lesson", "next lesson"
 *  QUIZ         — "option 1/2/3/4", "next question", "submit quiz"
 *  TOOLS        — "open tutor", "start breathing", "open roadmap"
 *  HELP         — "what can you do?", "help", "commands"
 *  GREET        — speaks a welcome on first mount
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { speak, stopSpeaking } from "@/lib/tts";
import api from "@/lib/api";
import { Mic, MicOff } from "lucide-react";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ── Command patterns ─────────────────────────────────────────────────────────
const COMMANDS = [
  // Navigation
  { patterns: ["go to dashboard","go home","home","dashboard"],           action: "nav_dashboard" },
  { patterns: ["open settings","go to settings","settings"],              action: "nav_settings" },
  { patterns: ["knowledge graph","graph","my graph"],                     action: "nav_graph" },
  { patterns: ["analytics","my progress","my analytics"],                 action: "nav_analytics" },
  { patterns: ["open lessons","my lessons","go to lessons"],              action: "nav_dashboard" },

  // Lesson navigation by subject — handled specially via subject search
  { patterns: ["open mathematics","open math","math lesson","mathematics lesson","start math"], action: "lesson_mathematics" },
  { patterns: ["open science","science lesson","start science"],          action: "lesson_science" },
  { patterns: ["open english","english lesson","start english"],          action: "lesson_english" },
  { patterns: ["open physics","physics lesson","start physics"],          action: "lesson_physics" },
  { patterns: ["open chemistry","chemistry lesson","start chemistry"],    action: "lesson_chemistry" },
  { patterns: ["open biology","biology lesson","start biology"],          action: "lesson_biology" },
  { patterns: ["open computer","computer science","start computer"],      action: "lesson_computer_science" },
  { patterns: ["open social","social studies","start social"],            action: "lesson_social_studies" },
  { patterns: ["open evs","environment","evs lesson"],                    action: "lesson_evs" },
  // Generic "open lesson" / "start lesson" — goes to first recommended lesson
  { patterns: ["open lesson","start lesson","open a lesson","next lesson","first lesson"], action: "lesson_any" },

  // Reading
  { patterns: ["read the page","read page","read this","read aloud","read"],    action: "read_page" },
  { patterns: ["repeat","say again","what did you say"],                        action: "repeat" },
  { patterns: ["read my score","what's my score","my score"],                   action: "read_score" },
  { patterns: ["read my streak","my streak","my days"],                         action: "read_streak" },
  { patterns: ["read my level","my level","my xp"],                            action: "read_level" },
  { patterns: ["stop reading","stop","quiet","silence"],                        action: "stop" },

  // Quiz
  { patterns: ["option a","option one","option 1","first option","answer a","answer 1","first"],   action: "quiz_1" },
  { patterns: ["option b","option two","option 2","second option","answer b","answer 2","second"], action: "quiz_2" },
  { patterns: ["option c","option three","option 3","third option","answer c","answer 3","third"], action: "quiz_3" },
  { patterns: ["option d","option four","option 4","fourth option","answer d","answer 4","fourth"],action: "quiz_4" },
  { patterns: ["next question","next","continue","go on"],                      action: "quiz_next" },
  { patterns: ["previous question","previous","back","go back"],                action: "quiz_prev" },
  { patterns: ["submit","submit quiz","finish quiz","done","i'm done"],         action: "quiz_submit" },
  { patterns: ["start quiz","begin quiz","take quiz","quiz"],                   action: "quiz_start" },

  // Tools
  { patterns: ["open tutor","ask neura","ai tutor","tutor"],                    action: "open_tutor" },
  { patterns: ["breathing","breathe","calm down","i'm stressed","relax"],       action: "breathe" },
  { patterns: ["open roadmap","my roadmap","study plan","roadmap"],             action: "open_roadmap" },
  { patterns: ["open companion","neura companion","companion"],                 action: "open_companion" },

  // Help
  { patterns: ["help","what can you do","commands","what do you do"],           action: "help" },
  { patterns: ["greet","hello neura","hi neura","hello","hi"],                  action: "greet" },
];

function matchCommand(text) {
  const lower = text.toLowerCase().trim();
  for (const cmd of COMMANDS) {
    if (cmd.patterns.some(p => lower.includes(p))) return cmd.action;
  }
  return null;
}

const HELP_TEXT = `Here is what I can do. 
  For navigation say: dashboard, settings, knowledge graph, or analytics. 
  To open a lesson say: open math lesson, open science lesson, open english lesson, or just say open lesson for any lesson. 
  For reading say: read the page, read my score, read my streak, or stop reading. 
  During a quiz say: option one, option two, option three, or option four. Then say next question. 
  For tools say: open tutor, breathing, or open roadmap. 
  Say help anytime to hear this again.`;

export default function VisualAssistant({ onCommand }) {
  const navigate   = useNavigate();
  const location   = useLocation();
  const { user }   = useAuth();
  const { setBreathingActive, setTourActive } = useAppStore();

  const [listening,  setListening]  = useState(false);
  const [transcript, setTranscript] = useState("");
  const [lastCmd,    setLastCmd]    = useState("");
  const [showPanel,  setShowPanel]  = useState(false);

  const recognitionRef  = useRef(null);
  const shouldListenRef = useRef(false);
  const lastSpokenRef   = useRef("");
  const hasGreetedRef   = useRef(false);

  // ── Announce helper (deduplicates repeated speech) ───────────────────────
  const announce = useCallback((text) => {
    if (text === lastSpokenRef.current) return;
    lastSpokenRef.current = text;
    stopSpeaking();
    speak(text);
    setLastCmd(text);
    setTimeout(() => setLastCmd(""), 4000);
  }, []);

  // ── Execute a recognised command ─────────────────────────────────────────
  const execute = useCallback((action) => {
    switch (action) {
      case "nav_dashboard":   navigate("/dashboard");       announce("Opening dashboard."); break;
      case "nav_settings":    navigate("/settings");        announce("Opening settings."); break;
      case "nav_graph":       navigate("/knowledge-graph"); announce("Opening knowledge graph."); break;
      case "nav_analytics":   navigate("/analytics");       announce("Opening analytics."); break;

      // ── Lesson navigation by subject ──────────────────────────────────
      case "lesson_any":
      case "lesson_mathematics":
      case "lesson_science":
      case "lesson_english":
      case "lesson_physics":
      case "lesson_chemistry":
      case "lesson_biology":
      case "lesson_computer_science":
      case "lesson_social_studies":
      case "lesson_evs": {
        const subject = action === "lesson_any" ? null : action.replace("lesson_", "");
        const grade   = user?.grade_level || "class_8";
        announce(subject ? `Finding a ${subject.replace(/_/g, " ")} lesson for you.` : "Finding a lesson for you.");
        api.get(`/lessons?grade=${grade}${subject ? `&subject=${subject}` : ""}`)
          .then(r => {
            const lessons = r.data.lessons || [];
            if (lessons.length === 0) {
              announce("No lessons found. Please check your grade in settings.");
              return;
            }
            const lesson = lessons[0];
            announce(`Opening ${lesson.title}.`);
            navigate(`/lesson/${lesson.id}`);
          })
          .catch(() => announce("Could not load lessons. Please check your internet connection."));
        break;
      }

      case "read_page": {
        const main = document.getElementById("main-content");
        const text = main?.innerText?.slice(0, 3000) || document.body.innerText.slice(0, 3000);
        stopSpeaking();
        speak(text);
        announce("Reading page.");
        break;
      }
      case "repeat": {
        const main = document.getElementById("main-content");
        const text = main?.innerText?.slice(0, 1500) || "";
        speak(text);
        break;
      }
      case "stop":
        stopSpeaking();
        announce("Stopped.");
        break;

      case "read_score": {
        const score = document.querySelector("[data-testid='quiz-score']")?.textContent;
        announce(score ? `Your score is ${score}.` : "No quiz score found on this page.");
        break;
      }
      case "read_streak": {
        const streak = user?.streak || 0;
        announce(`Your streak is ${streak} day${streak !== 1 ? "s" : ""}.`);
        break;
      }
      case "read_level": {
        const xp    = user?.xp    || 0;
        const level = user?.level || 1;
        announce(`You are level ${level} with ${xp} XP.`);
        break;
      }

      case "quiz_1": document.querySelectorAll("[data-testid^='quiz-option-']")[0]?.click(); announce("Selected option A."); break;
      case "quiz_2": document.querySelectorAll("[data-testid^='quiz-option-']")[1]?.click(); announce("Selected option B."); break;
      case "quiz_3": document.querySelectorAll("[data-testid^='quiz-option-']")[2]?.click(); announce("Selected option C."); break;
      case "quiz_4": document.querySelectorAll("[data-testid^='quiz-option-']")[3]?.click(); announce("Selected option D."); break;
      case "quiz_next":
      case "quiz_submit":   document.querySelector("[data-testid='quiz-next-btn']")?.click();    announce("Next question."); break;
      case "quiz_prev":     document.querySelector("[data-testid='quiz-prev-btn']")?.click();    announce("Previous question."); break;
      case "quiz_start":    document.querySelector("[data-testid='start-quiz-btn']")?.click();   announce("Starting quiz."); break;

      case "open_tutor":    document.querySelector("[data-testid='tutor-toggle-btn']")?.click(); announce("Opening AI Tutor."); break;
      case "open_roadmap":  document.querySelector("[data-testid='roadmap-toggle-btn']")?.click(); announce("Opening roadmap."); break;
      case "open_companion":document.querySelector("[data-testid='companion-toggle-btn']")?.click(); announce("Opening Neura."); break;
      case "breathe":       setBreathingActive(true); announce("Opening breathing exercise."); break;

      case "help":   announce(HELP_TEXT); break;
      case "greet":  announce(`Hello ${user?.name?.split(" ")[0] || ""}! I am Neura, your voice assistant. Say help to hear what I can do.`); break;

      default:
        if (onCommand) onCommand(action);
    }
  }, [navigate, user, setBreathingActive, announce, onCommand]);

  // ── Page change — announce new page ──────────────────────────────────────
  useEffect(() => {
    const pageNames = {
      "/dashboard":       "Dashboard",
      "/settings":        "Settings",
      "/knowledge-graph": "Knowledge Graph",
      "/analytics":       "Analytics",
      "/lesson":          "Lesson",
    };
    const name = pageNames[location.pathname] ||
      (location.pathname.startsWith("/lesson/") ? "Lesson" : null);
    if (name) {
      setTimeout(() => speak(`Page changed to ${name}.`), 400);
    }
  }, [location.pathname]);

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
          const action = matchCommand(text);
          if (action) execute(action);
        }
      };

      r.onerror = (e) => {
        if (e.error === "not-allowed") {
          announce("Microphone permission denied. Please allow microphone access.");
          setListening(false);
        } else if (e.error !== "aborted" && e.error !== "no-speech") {
          setListening(false);
        }
      };

      r.onend = () => {
        // Auto-restart continuous listening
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
  }, [execute, announce]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    recognitionRef.current?.stop();
    setListening(false);
    setTranscript("");
    announce("Voice assistant paused. Click the microphone to resume.");
  }, [announce]);

  // ── Auto-start + initial greeting ────────────────────────────────────────
  useEffect(() => {
    if (!SR) return;

    // Greet the user on first mount (once per session)
    if (!hasGreetedRef.current) {
      hasGreetedRef.current = true;
      const name = user?.name?.split(" ")[0] || "there";
      const page = location.pathname.startsWith("/lesson/") ? "lesson" : "dashboard";
      setTimeout(() => {
        speak(
          `Welcome back, ${name}. I am Neura, your voice assistant. ` +
          `You are on the ${page}. ` +
          `Say "read the page" to hear the content. ` +
          `Say "help" to hear all my commands. ` +
          `Say "start quiz" when you are ready to begin. ` +
          `I am always listening.`
        );
      }, 2500); // delayed so page transition completes first
    }

    startListening();
    return () => {
      shouldListenRef.current = false;
      recognitionRef.current?.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!SR) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-[200] flex flex-col items-end gap-2"
      role="complementary"
      aria-label="Visual assistant controls"
    >
      {/* Screen reader live region */}
      <div
        role="status"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {lastCmd}
      </div>

      {/* Transcript bubble */}
      {transcript && (
        <div
          className="px-4 py-2 rounded-2xl border-2 border-[#4F46E5] bg-white text-[#0F172A] text-sm font-bold max-w-[200px] text-center shadow-lg"
          aria-live="polite"
        >
          🎤 "{transcript}"
        </div>
      )}

      {/* Last command feedback */}
      {lastCmd && !transcript && (
        <div className="px-4 py-2 rounded-2xl bg-[#CCFBF1] border-2 border-[#0D9488] text-[#0F766E] text-xs font-bold max-w-[200px] text-center shadow">
          ✓ {lastCmd.length > 50 ? "Command done" : lastCmd}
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
            ["Navigation", '"dashboard", "settings", "knowledge graph", "analytics"'],
            ["Lessons",    '"open math lesson", "open science lesson", "open english lesson", "open lesson"'],
            ["Reading",    '"read the page", "read my score", "read my streak", "stop"'],
            ["Quiz",       '"option 1–4", "next question", "start quiz", "submit"'],
            ["Tools",      '"open tutor", "breathing", "open roadmap"'],
            ["Help",       '"help", "what can you do"'],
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
          onClick={() => { setShowPanel(v => !v); speak(showPanel ? "Commands panel closed." : HELP_TEXT); }}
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

      <p className="text-[10px] text-[#64748B] text-center mt-0.5 font-semibold">
        {listening ? "🔴 Listening…" : "⏸ Paused"}
      </p>
    </div>
  );
}
