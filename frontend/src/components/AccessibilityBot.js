import { useState, useEffect, useRef } from "react";
import { useAppStore } from "@/lib/store";
import api from "@/lib/api";
import { Accessibility, X, Mic, MicOff, Check } from "lucide-react";

/**
 * Accessibility Bot - voice/text commands to control accessibility settings
 * Commands: "increase font", "high contrast", "read question", "reduce motion", etc.
 */

const COMMANDS = [
  { patterns: ["increase font", "bigger text", "larger font", "font large"], action: "font_large", label: "Font → Large" },
  { patterns: ["decrease font", "smaller text", "smaller font", "font small"], action: "font_small", label: "Font → Small" },
  { patterns: ["font medium", "normal font", "reset font"], action: "font_medium", label: "Font → Medium" },
  { patterns: ["high contrast", "dark mode", "contrast on"], action: "contrast_on", label: "High Contrast ON" },
  { patterns: ["normal contrast", "contrast off", "light mode"], action: "contrast_off", label: "High Contrast OFF" },
  { patterns: ["reduce motion", "stop animation", "no animation"], action: "motion_off", label: "Reduce Motion ON" },
  { patterns: ["enable motion", "animations on", "motion on"], action: "motion_on", label: "Reduce Motion OFF" },
  // stop_read MUST come before read_page so "stop reading" doesn't match "read"
  { patterns: ["stop reading", "stop speaking", "quiet", "silence"], action: "stop_read", label: "Stopped reading" },
  { patterns: ["read aloud", "read this", "read the page", "speak", "read"], action: "read_page", label: "Reading page..." },
  { patterns: ["help", "what can you do", "commands"], action: "help", label: "Showing commands" },
];

function matchCommand(text) {
  const lower = text.toLowerCase();
  for (const cmd of COMMANDS) {
    if (cmd.patterns.some((p) => lower.includes(p))) return cmd;
  }
  return null;
}

export default function AccessibilityBot({ disability = "prefer_not_to_say" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [listening, setListening] = useState(false);
  const [history, setHistory] = useState([]);
  const recognitionRef = useRef(null);
  const { settings, updateSettings } = useAppStore();

  const executeCommand = (cmd) => {
    let msg = cmd.label;
    switch (cmd.action) {
      case "font_large":
        updateSettings({ fontSize: "large" });
        ["font-small","font-medium","font-large","font-extra-large"].forEach(c => document.body.classList.remove(c));
        document.body.classList.add("font-large");
        api.put("/user/settings", { font_size: "large" }).catch(() => {});
        break;
      case "font_small":
        updateSettings({ fontSize: "small" });
        ["font-small","font-medium","font-large","font-extra-large"].forEach(c => document.body.classList.remove(c));
        document.body.classList.add("font-small");
        api.put("/user/settings", { font_size: "small" }).catch(() => {});
        break;
      case "font_medium":
        updateSettings({ fontSize: "medium" });
        ["font-small","font-medium","font-large","font-extra-large"].forEach(c => document.body.classList.remove(c));
        document.body.classList.add("font-medium");
        api.put("/user/settings", { font_size: "medium" }).catch(() => {});
        break;
      case "contrast_on":
        updateSettings({ highContrast: true });
        api.put("/user/settings", { high_contrast: true }).catch(() => {});
        break;
      case "contrast_off":
        updateSettings({ highContrast: false });
        api.put("/user/settings", { high_contrast: false }).catch(() => {});
        break;
      case "motion_off":
        updateSettings({ reduceMotion: true });
        api.put("/user/settings", { reduce_motion: true }).catch(() => {});
        break;
      case "motion_on":
        updateSettings({ reduceMotion: false });
        api.put("/user/settings", { reduce_motion: false }).catch(() => {});
        break;
      case "read_page": {
        const main = document.getElementById("main-content");
        const text = main?.innerText || document.body.innerText;
        if (window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(text.slice(0, 2000));
          utt.rate = 0.85;
          window.speechSynthesis.speak(utt);
        }
        break;
      }
      case "stop_read":
        window.speechSynthesis?.cancel();
        break;
      case "help":
        msg = "Available: increase/decrease font, high contrast, reduce motion, read aloud, stop reading";
        break;
      default:
        break;
    }
    // Announce via TTS
    if (window.speechSynthesis && cmd.action !== "read_page") {
      const utt = new SpeechSynthesisUtterance(msg);
      utt.rate = 1;
      window.speechSynthesis.speak(utt);
    }
    setFeedback(msg);
    setHistory((h) => [{ text: msg, time: new Date().toLocaleTimeString() }, ...h.slice(0, 4)]);
    setTimeout(() => setFeedback(null), 3000);
  };

  const processInput = (text) => {
    const cmd = matchCommand(text);
    if (cmd) {
      executeCommand(cmd);
    } else {
      setFeedback(`Command not recognized: "${text}"`);
      setTimeout(() => setFeedback(null), 2000);
    }
    setInput("");
  };

  const listeningRef = useRef(false);

  const toggleVoice = () => {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      alert("Voice not supported in this browser.");
      return;
    }
    if (listeningRef.current) {
      recognitionRef.current?.stop();
      listeningRef.current = false;
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          const t = e.results[i][0].transcript;
          setInput(t);
          processInput(t);
        }
      }
    };
    r.onerror = (e) => {
      if (e.error !== "no-speech") { listeningRef.current = false; setListening(false); }
    };
    r.onend = () => {
      if (listeningRef.current) {
        try { r.start(); } catch (_) {}
      } else {
        setListening(false);
      }
    };
    recognitionRef.current = r;
    listeningRef.current = true;
    r.start();
    setListening(true);
  };

  const isMotor = disability === "motor" || disability === "multiple";

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`fixed left-4 border-2 border-[#1E293B] shadow-[3px_3px_0px_#1E293B] flex items-center justify-center z-[150] transition-all rounded-full ${
          isMotor ? "bottom-6 w-16 h-16" : "bottom-4 w-12 h-12"
        } ${open ? "bg-[#4F46E5] text-white" : "bg-white text-[#4F46E5]"}`}
        aria-label="Accessibility Bot"
        title="Accessibility Bot - voice commands"
      >
        <Accessibility className={isMotor ? "w-7 h-7" : "w-5 h-5"} />
      </button>

      {/* Feedback toast */}
      {feedback && (
        <div className="fixed bottom-24 left-4 z-[150] bg-[#0F172A] text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg">
          <Check className="w-4 h-4 text-[#0D9488]" />
          {feedback}
        </div>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 left-4 w-72 neura-card p-4 z-[150] bg-white" role="dialog" aria-modal="true" aria-label="Accessibility Bot" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Accessibility className="w-4 h-4 text-[#4F46E5]" />
              <span className="text-sm font-bold text-[#0F172A]" style={{ fontFamily: "Fredoka, sans-serif" }}>
                Accessibility Bot
              </span>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-[#E11D48]/10 text-[#64748B]">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick command buttons */}
          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {[
              { label: "🔤 Bigger Text", cmd: "increase font" },
              { label: "🌑 High Contrast", cmd: "high contrast" },
              { label: "🔇 Reduce Motion", cmd: "reduce motion" },
              { label: "🔊 Read Page", cmd: "read aloud" },
              { label: "⏹ Stop Reading", cmd: "stop reading" },
              { label: "🔤 Normal Text", cmd: "font medium" },
            ].map((b) => (
              <button
                key={b.cmd}
                onClick={() => processInput(b.cmd)}
                className="text-xs px-2 py-2 rounded-xl border-2 border-[#E2E8F0] hover:border-[#4F46E5] hover:bg-[#EEF2FF] font-semibold text-[#334155] text-left"
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Text input */}
          <div className="flex gap-2 mb-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && processInput(input)}
              placeholder='Type a command...'
              className="flex-1 text-xs border-2 border-[#e2e8f0] rounded-xl px-3 py-2 focus:outline-none focus:border-[#4F46E5]"
            />
            <button
              onClick={toggleVoice}
              className={`p-2 rounded-xl border-2 ${listening ? "border-[#E11D48] bg-[#FFE4E6] text-[#E11D48] animate-pulse" : "border-[#E2E8F0] text-[#64748B]"}`}
              aria-label="Voice command"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          {/* History */}
          {history.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#64748B]">Recent</p>
              {history.map((h, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-[#334155]">
                  <Check className="w-3 h-3 text-[#0D9488] shrink-0" />
                  <span>{h.text}</span>
                  <span className="ml-auto text-[#94a3b8]">{h.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
