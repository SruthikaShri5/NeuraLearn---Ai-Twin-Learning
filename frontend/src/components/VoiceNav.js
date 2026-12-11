import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "@/lib/store";
import { useGradeTheme } from "@/lib/useGradeTheme";
import { Mic, MicOff } from "lucide-react";
import { getAdaptiveRate } from "@/lib/tts";

const COMMANDS = [
  // Quiz options FIRST — must match before "next" / "back" patterns
  { patterns: ["option a", "option one", "option 1", "first option", "answer a", "answer 1", "answer one", "choose first", "select first"], action: "quiz_opt_1" },
  { patterns: ["option b", "option two", "option 2", "second option", "answer b", "answer 2", "answer two", "choose second", "select second"], action: "quiz_opt_2" },
  { patterns: ["option c", "option three", "option 3", "third option", "answer c", "answer 3", "answer three", "choose third", "select third"], action: "quiz_opt_3" },
  { patterns: ["option d", "option four", "option 4", "fourth option", "answer d", "answer 4", "answer four", "choose fourth", "select fourth"], action: "quiz_opt_4" },
  { patterns: ["start quiz", "begin quiz", "take quiz"],                action: "start_quiz" },
  { patterns: ["submit quiz", "finish quiz", "submit answer"],          action: "submit" },
  // Navigation commands AFTER options to avoid false matches
  { patterns: ["next question", "next question please"],                action: "next_question" },
  { patterns: ["continue", "go on", "move on"],                        action: "next_question" },
  { patterns: ["previous question", "previous", "go back"],            action: "prev_question" },
  { patterns: ["hint", "give me a hint", "show hint"],                 action: "hint" },
  { patterns: ["focus mode", "focus", "concentrate"],                  action: "focus_mode" },
  { patterns: ["breathe", "breathing", "calm down"],                   action: "breathe" },
  { patterns: ["open tour", "start tour", "tour"],                     action: "open_tour" },
  { patterns: ["open tutor", "tutor", "ask neura"],                    action: "open_tutor" },
  { patterns: ["go home", "home", "go to dashboard", "dashboard"],     action: "go_dashboard" },
  { patterns: ["read aloud", "read this", "read the page"],            action: "read_aloud" },
  { patterns: ["stop reading", "stop", "quiet"],                       action: "stop_reading" },
  { patterns: ["knowledge graph", "graph", "map"],                     action: "go_graph" },
  { patterns: ["analytics", "progress", "stats"],                      action: "go_analytics" },
  { patterns: ["settings"],                                             action: "go_settings" },
];

function matchCommand(text) {
  const lower = text.toLowerCase().trim();
  for (const cmd of COMMANDS) {
    if (cmd.patterns.some((p) => lower.includes(p))) return cmd;
  }
  return null;
}

export default function VoiceNav({ onCommand, disability = "prefer_not_to_say" }) {
  const navigate = useNavigate();
  const { setBreathingActive, setFocusMode, focusMode, setTourActive } = useAppStore();
  const { isJunior, isSenior } = useGradeTheme();
  const [listening, setListening] = useState(false);
  const [lastCommand, setLastCommand] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(null); // null=checking, true, false
  const [browserName, setBrowserName] = useState("");
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const isFirefox = ua.includes("Firefox");
    const isSafari = ua.includes("Safari") && !ua.includes("Chrome") && !ua.includes("Chromium");
    const isSupported = "webkitSpeechRecognition" in window || "SpeechRecognition" in window;
    setSupported(isSupported);
    if (!isSupported) {
      if (isFirefox) setBrowserName("Firefox");
      else if (isSafari) setBrowserName("Safari");
      else setBrowserName("this browser");
    }
  }, []);

  const announce = useCallback((text) => {
    // Use the global polite live region instead of speechSynthesis
    // so voice command confirmations don't cancel ongoing lesson TTS
    const el = document.getElementById("neura-status");
    if (el) {
      el.textContent = "";
      requestAnimationFrame(() => { el.textContent = text; });
    }
  }, []);

  const executeCommand = useCallback((cmd, rawText) => {
    setLastCommand({ action: cmd.action, text: rawText });
    setTimeout(() => setLastCommand(null), 3000);

    switch (cmd.action) {
      // ── Quiz option selection ──────────────────────────────────────────
      case "quiz_opt_1":
        document.querySelectorAll("[data-testid^='quiz-option-']")[0]?.click();
        announce("Selected option A");
        break;
      case "quiz_opt_2":
        document.querySelectorAll("[data-testid^='quiz-option-']")[1]?.click();
        announce("Selected option B");
        break;
      case "quiz_opt_3":
        document.querySelectorAll("[data-testid^='quiz-option-']")[2]?.click();
        announce("Selected option C");
        break;
      case "quiz_opt_4":
        document.querySelectorAll("[data-testid^='quiz-option-']")[3]?.click();
        announce("Selected option D");
        break;
      case "start_quiz":
        document.querySelector("[data-testid='start-quiz-btn']")?.click();
        announce("Starting quiz");
        break;
      case "next_question":
        document.querySelector("[data-testid='quiz-next-btn']")?.click();
        announce("Next question");
        break;
      case "prev_question":
        document.querySelector("[data-testid='quiz-prev-btn']")?.click();
        announce("Going back");
        break;
      case "hint":
        document.querySelector("[data-testid='hint-btn']")?.click();
        announce("Showing hint");
        break;
      case "open_tour":
        setTourActive(true);
        announce("Starting guided tour");
        break;
      case "focus_mode":
        setFocusMode(!focusMode);
        announce(focusMode ? "Focus mode off" : "Focus mode on");
        break;
      case "breathe":
        setBreathingActive(true);
        announce("Opening breathing exercise");
        break;
      case "open_tutor":
        document.querySelector("[data-testid='tutor-toggle-btn']")?.click();
        announce("Opening AI tutor");
        break;
      case "go_dashboard":
        navigate("/dashboard");
        announce("Going to dashboard");
        break;
      case "go_graph":
        navigate("/knowledge-graph");
        announce("Opening knowledge graph");
        break;
      case "go_analytics":
        navigate("/analytics");
        announce("Opening analytics");
        break;
      case "go_settings":
        navigate("/settings");
        announce("Opening settings");
        break;
      case "read_aloud": {
        const main = document.getElementById("main-content");
        const text = main?.innerText?.slice(0, 2000) || "";
        if (window.speechSynthesis && text) {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(text);
          utt.rate = getAdaptiveRate();
          window.speechSynthesis.speak(utt);
        }
        break;
      }
      case "stop_reading":
        window.speechSynthesis?.cancel();
        announce("Stopped reading");
        break;
      case "submit":
        document.querySelector("[data-testid='quiz-next-btn']")?.click();
        announce("Submitting");
        break;
      default:
        if (onCommand) onCommand(cmd.action, rawText);
    }
  }, [navigate, setBreathingActive, setFocusMode, focusMode, setTourActive, announce, onCommand]);

  const startListening = useCallback(() => {
    if (!supported) return;
    setError(null);
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const r = new SR();
      r.lang = "en-US";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text = result[0].transcript;
        setTranscript(text);
        if (result.isFinal) {
          const cmd = matchCommand(text);
          if (cmd) executeCommand(cmd, text);
          setTranscript("");
        }
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed") { setError("Microphone permission denied"); setListening(false); }
        else if (e.error === "no-speech") { /* silently continue */ }
        else if (e.error !== "aborted") { setError("Voice error: " + e.error); setListening(false); }
      };
      r.onend = () => {
        if (shouldListenRef.current) {
          try { recognitionRef.current?.start(); } catch (_) {}
        } else {
          setListening(false);
        }
      };
      recognitionRef.current = r;
      shouldListenRef.current = true;
      r.start();
      setListening(true);
      announce("Voice navigation active. Say a command.");
    } catch (err) {
      setError("Voice not supported in this browser");
      setListening(false);
    }
  }, [supported, executeCommand, announce]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    recognitionRef.current?.stop();
    setListening(false);
    setTranscript("");
  }, []);

  if (supported === null) return null;

  if (!supported) return (
    <div className="fixed bottom-28 right-4 z-[150]">
      {/* Announce to screen readers that voice nav is unavailable */}
      <div role="alert" aria-live="assertive" className="sr-only">
        Voice commands are not supported in {browserName}. Please use Chrome or Edge for voice navigation.
      </div>
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${
        isSenior
          ? "bg-amber-50 border-amber-300 text-amber-700"
          : "bg-[#FCD34D]/20 border-[#E2E8F0] text-[#92400e] shadow-[2px_2px_0px_#0F172A]"
      }`} aria-hidden="true">
        <MicOff className="w-3.5 h-3.5 shrink-0" />
        <span>Voice commands need Chrome or Edge<br />
          <span className="font-normal opacity-75">{browserName} not supported</span>
        </span>
      </div>
    </div>
  );

  const isMotor = typeof window !== "undefined" && (
    document.body.dataset.disability === "motor" ||
    window.__neuraDisability === "motor"
  );

  const isMotor = disability === "motor" || disability === "multiple";

  return (
    <div className={`fixed right-4 z-[150] flex flex-col items-center gap-2 ${isMotor ? "bottom-28" : "bottom-20"}`}>
      {/* Screen reader live region for voice command feedback (WCAG 4.1.3) */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {lastCommand ? `Voice command executed: ${lastCommand.action.replace(/_/g, ' ')}` : ''}
        {error ? `Voice navigation error: ${error}` : ''}
      </div>

      {/* Error message */}
      {error && (
        <div className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-100 border border-red-300 text-red-600 max-w-[180px] text-center">
          {error}
        </div>
      )}

      {/* Transcript bubble */}
      {transcript && (
        <div className="px-3 py-1.5 rounded-xl text-xs font-bold max-w-[180px] text-center bg-white border-2 border-[#1E293B] text-[#0F172A]">
          "{transcript}"
        </div>
      )}

      {/* Last command feedback */}
      {lastCommand && (
        <div className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#CCFBF1] border-2 border-[#0D9488] text-[#0F766E]">
          ✓ {lastCommand.action.replace(/_/g, " ")}
        </div>
      )}

      {/* Mic button */}
      <button
        data-testid="voice-nav-btn"
        onClick={listening ? stopListening : startListening}
        className={`rounded-full border-2 flex items-center justify-center transition-all ${
          isMotor ? "w-16 h-16" : "w-12 h-12"
        } ${
          listening
            ? "bg-[#E11D48] border-[#1E293B] text-white animate-pulse shadow-[0_0_20px_rgba(225,29,72,0.4)]"
            : isSenior
              ? "bg-[#F8F9FB] border-[#C7D2FE] text-[#4F46E5] hover:bg-[#EEF2FF]"
              : "bg-white border-[#1E293B] text-[#4F46E5] hover:bg-[#EEF2FF] shadow-[3px_3px_0px_#1E293B]"
        }`}
        aria-label={listening ? "Stop voice navigation" : "Start voice navigation"}
        title={listening ? "Stop voice commands" : "Start voice commands"}
      >
        {listening
          ? <MicOff className={isMotor ? "w-7 h-7" : "w-5 h-5"} />
          : <Mic    className={isMotor ? "w-7 h-7" : "w-5 h-5"} />
        }
      </button>
    </div>
  );
}
