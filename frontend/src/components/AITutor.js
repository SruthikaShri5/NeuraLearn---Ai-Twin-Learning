import { useState, useRef, useEffect, useCallback } from "react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useAuth } from "@/lib/auth-context";
import { useGradeTheme } from "@/lib/useGradeTheme";
import { useAppStore } from "@/lib/store";
import { X, Send, Bot, Sparkles, Volume2, Trash2, Mic, MicOff } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";
import api from "@/lib/api";

const QUICK_PROMPTS = {
  visual:    ["Explain this to me", "Give me an example", "What's the key idea?", "Read the summary"],
  dyslexia:  ["Short explanation please", "Give me bullet points", "Key words only", "One step at a time"],
  hearing:   ["Show me visually", "Text explanation", "Key concepts list", "Step by step"],
  cognitive: ["Explain simply", "One idea at a time", "Give me a hint", "Check my understanding"],
  motor:     ["1) Explain", "2) Example", "3) Hint", "4) Am I right?"],
  speech:    ["Explain this", "Show example", "Give hint", "Is this correct?"],
  multiple:  ["Short explanation", "Step by step", "Give hint", "Key words only"],
  junior:    ["Explain this simply 🧠", "Give me a hint 💡", "Show an example ✏️", "Why is this important? 🌟"],
  senior:    ["Explain the concept", "Give a worked example", "What are common mistakes?", "What can you do?"],
};

async function callBackend({ message, history, lessonContext, disability, grade, emotionState, learningProfile }) {
  const res = await api.post("/ai/tutor", {
    message,
    lesson_context: lessonContext || "",
    disability_type: disability,
    grade_level: grade,
    emotion_state: emotionState || "neutral",
    learning_profile: learningProfile || {},
    history: history.slice(-6).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.text || "",
    })),
  });
  if (res.data?.reply) return res.data.reply;
  throw new Error("No reply in response");
}

function getRuleBasedReply(message, isJunior, disability) {
  const msg = message.toLowerCase();
  const p = isJunior ? "😊 " : "";

  if (msg.includes("hint") || msg.includes("help") || msg.includes("stuck")) {
    if (disability === "cognitive")
      return "Let's go step by step. What is the first thing the question is asking? Tell me in one sentence.";
    return isJunior
      ? `${p}Let's break it down! What do you already know about this topic? 💡`
      : `${p}Identify what information you have, then determine which concept applies.`;
  }
  if (msg.includes("example") || msg.includes("show")) {
    return isJunior
      ? `${p}Think of it like this: if you had 5 apples and got 3 more, you'd have 8. Try the same idea with your numbers! 🍎`
      : `${p}Apply the concept to the simplest case first. Start with concrete numbers before generalising.`;
  }
  if (msg.includes("why") || msg.includes("important")) {
    return isJunior
      ? `${p}This topic helps you understand the world! Scientists and engineers use it every day! 🌍`
      : `${p}This concept underpins more advanced topics and has direct real-world applications.`;
  }
  if (disability === "hearing") {
    if (msg.includes("show") || msg.includes("visual") || msg.includes("visually"))
      return `📊 Visual Breakdown\n\n• Core idea: Every concept has a main rule or definition\n• How it works: Apply the rule step by step\n• Remember: Draw a diagram or table to organise your thinking\n\n✅ Tip: Look for keywords in the question — they tell you which concept to use.`;
    if (msg.includes("step"))
      return `🔢 Step-by-Step Guide\n\nStep 1 → Read the question carefully\nStep 2 → Identify the key concept\nStep 3 → Write down what you know\nStep 4 → Apply the formula or rule\nStep 5 → Check your answer\n\n✅ Take it one step at a time!`;
    if (msg.includes("key") || msg.includes("concept"))
      return `🗝️ Key Concepts\n\n• Definition — What the topic means\n• Formula/Rule — The main method to use\n• Example — A worked solution\n• Common mistakes — What to avoid\n\n📌 Always start by memorising the definition.`;
    if (msg.includes("hint") || msg.includes("help") || msg.includes("stuck"))
      return `💡 Hint\n\n• Re-read the question slowly\n• Underline the key words\n• Match those words to a concept you've studied\n• Write out what you know\n\n🔎 Still stuck? Ask me to explain a specific part.`;
    if (msg.includes("example"))
      return `📝 Example Walkthrough\n\n• Read the problem → Identify given values\n• Choose the right formula\n• Substitute values step by step\n• Write the final answer with units\n\n✅ Practice the same type 3 times to remember it.`;
    return `📖 Text Explanation\n\n• Start by identifying: What is the question asking?\n• Then: Which concept from the lesson applies?\n• Finally: Apply it step by step\n\n💬 Type your specific question and I'll give a detailed visual explanation.`;
  }
  if (disability === "visual")
    return `${p}Good question. Re-read the key concept from the lesson, then try to explain it in your own words. Would you like me to give you a verbal walkthrough?`;
  return isJunior
    ? `${p}That's a great question! Re-read the lesson and try the examples. You're closer than you think! 💪`
    : `${p}Review the core definitions in the lesson. Break the problem into smaller parts and tackle each one.`;
}

function getWelcomeMessage(user, disability, isJunior) {
  const name = user?.name?.split(" ")[0] || "there";
  if (disability === "hearing")
    return `👋 Hello ${name}! I'm Neura, your visual AI tutor.\n\n📌 I'll always respond with:\n• Clear headings\n• Bullet points\n• Step-by-step breakdowns\n• No audio required\n\nWhat topic would you like to explore today?`;
  if (disability === "visual")
    return `Hello ${name}. I'm Neura, your AI tutor. I will guide you through everything. What would you like to do?\n\n1) Continue lesson\n2) Explain a concept\n3) Start quiz\n4) Ask a question`;
  if (disability === "cognitive")
    return `Hi ${name}! 😊 I'm Neura. I'll explain things one small step at a time. What are we learning today?`;
  if (disability === "motor")
    return `Hello ${name}. I'm Neura. Type a number to respond:\n1) Explain lesson\n2) Give example\n3) Start quiz\n4) Ask question`;
  if (disability === "speech")
    return `Hello ${name}. I'm Neura — text only, no speaking needed. What would you like help with?`;
  if (disability === "multiple")
    return `Hi ${name}! I'm Neura. I've combined all your accessibility preferences.\n\n• Short explanations with bullet points\n• Step-by-step breakdowns\n• Large tap buttons below\n• No speaking required\n\nWhat would you like to learn today?`;
  if (isJunior)
    return `Hi ${name}! 👋 I'm Neura, your AI tutor! Ask me anything about what you're learning!`;
  return `Hello ${name}. I'm your AI tutor powered by Groq. What would you like to explore today?`;
}

export default function AITutor({ onClose, lessonContext = "" }) {
  const { user } = useAuth();
  const { isJunior } = useGradeTheme();
  const { emotionState } = useAppStore();
  const isTTSActive = user?.learning_profile?.tts_active || user?.disability_type === "visual";
  const grade = user?.grade_level || "class_5";
  const disability = user?.disability_type || "prefer_not_to_say";
  // Always read live DNA from user — updates after every quiz
  const learningProfile = user?.learning_profile || {};

  const welcomeMsg = getWelcomeMessage(user, disability, isJunior);

  const [messages, setMessages] = useState([{ role: "assistant", text: welcomeMsg }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [slowWarning, setSlowWarning] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const voiceRecRef    = useRef(null);
  const shouldListenRef = useRef(false); // continuous listen flag for visual mode
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);

  const isVisual = disability === "visual";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ── Send a message (called by voice or text) ───────────────────────────
  const sendMessage = useCallback(async (text) => {
    const trimmed = (text || input).trim();
    if (!trimmed || loading) return;
    setInput("");
    setVoiceTranscript("");
    const userMsg = { role: "user", text: trimmed };
    setMessages((m) => [...m, userMsg]);
    setLoading(true);
    setSlowWarning(false);
    const slowTimer = setTimeout(() => setSlowWarning(true), 8000);
    try {
      const reply = await callBackend({
        message: trimmed,
        history: messages,
        lessonContext,
        disability,
        grade,
        emotionState,
        learningProfile,
      });
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
      // Always speak replies for visual disability
      if (isTTSActive || isVisual) {
        stopSpeaking();
        speak(reply, {
          rate: 0.88,
          onend: () => {
            // After speaking, auto-restart listening for visual users
            if (isVisual && shouldListenRef.current) startContinuousListen();
          }
        });
      }
    } catch (err) {
      console.error("AI Tutor backend error:", err?.response?.status, err?.response?.data || err?.message);
      const status = err?.response?.status;
      let fallback;
      if (!status || status === 0) {
        fallback = "Backend is waking up. Please try again in a moment.";
      } else if (status === 429) {
        fallback = "Too many requests. Please wait a moment and try again.";
      } else if (status === 500) {
        fallback = "Server error. Using offline mode. " + getRuleBasedReply(trimmed, isJunior, disability);
      } else {
        fallback = getRuleBasedReply(trimmed, isJunior, disability);
      }
      setMessages((m) => [...m, { role: "assistant", text: fallback }]);
      if (isTTSActive || isVisual) speak(fallback);
    } finally {
      clearTimeout(slowTimer);
      setSlowWarning(false);
      setLoading(false);
    }
  }, [input, loading, messages, lessonContext, disability, grade, emotionState, learningProfile, isTTSActive, isVisual, isJunior]); // eslint-disable-line

  // ── Continuous voice listener (visual disability) ──────────────────────
  const startContinuousListen = useCallback(() => {
    if (!SR || loading) return;
    try {
      const r = new SR();
      r.lang = "en-IN";
      r.continuous = false;    // one utterance at a time, then auto-restart
      r.interimResults = true;

      r.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text = result[0].transcript;
        setVoiceTranscript(text);
        if (result.isFinal) {
          setVoiceTranscript("");
          if (text.trim()) sendMessage(text.trim());
        }
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed") {
          shouldListenRef.current = false;
          setVoiceListening(false);
          speak("Microphone permission denied. Please allow microphone access.");
        }
        // On no-speech or aborted, restart automatically
        else if (shouldListenRef.current) {
          setTimeout(() => startContinuousListen(), 500);
        }
      };
      r.onend = () => {
        // Don't restart if speaking — wait for speech to end (handled in onend of TTS)
        if (shouldListenRef.current && !window.speechSynthesis?.speaking) {
          setTimeout(() => startContinuousListen(), 300);
        } else if (!window.speechSynthesis?.speaking) {
          setVoiceListening(false);
        }
      };

      voiceRecRef.current = r;
      r.start();
      setVoiceListening(true);
    } catch {
      setVoiceListening(false);
    }
  }, [SR, loading, sendMessage]);

  // Single-shot mic for motor disability
  const startVoice = useCallback(() => {
    if (!SR) return;
    const r = new SR();
    r.lang = "en-IN";
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => { setInput(e.results[0][0].transcript); setVoiceListening(false); };
    r.onerror  = () => setVoiceListening(false);
    r.onend    = () => setVoiceListening(false);
    voiceRecRef.current = r;
    r.start();
    setVoiceListening(true);
  }, [SR]);

  const stopVoice = useCallback(() => {
    shouldListenRef.current = false;
    voiceRecRef.current?.stop();
    setVoiceListening(false);
    setVoiceTranscript("");
    stopSpeaking();
  }, []);

  const toggleVisualListen = useCallback(() => {
    if (voiceListening) {
      stopVoice();
      speak("Voice assistant paused.");
    } else {
      shouldListenRef.current = true;
      speak("I am listening. Ask me anything.", {
        onend: () => startContinuousListen()
      });
      setVoiceListening(true);
    }
  }, [voiceListening, stopVoice, startContinuousListen]);

  // Close on Escape
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const handler = () => { stopVoice(); onClose(); };
    el.addEventListener("focustrap-escape", handler);
    return () => el.removeEventListener("focustrap-escape", handler);
  }, [onClose, stopVoice]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // On open: speak welcome + auto-start continuous listening for visual disability
  useEffect(() => {
    if (isVisual) {
      shouldListenRef.current = true;
      setTimeout(() => {
        speak(welcomeMsg, {
          rate: 0.88,
          onend: () => { if (shouldListenRef.current) startContinuousListen(); }
        });
      }, 400);
    } else {
      inputRef.current?.focus();
      if (isTTSActive) setTimeout(() => speak(welcomeMsg), 600);
    }
    return () => { stopVoice(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clearChat = () =>
    setMessages([{ role: "assistant", text: isJunior ? "Chat cleared! Ask me anything 😊" : "Conversation cleared. How can I help?" }]);

  // Pick quick prompts based on disability
  const quickPrompts =
    QUICK_PROMPTS[disability] ||
    (isJunior ? QUICK_PROMPTS.junior : QUICK_PROMPTS.senior);

  return (
    <div
      ref={dialogRef}
      className="relative w-full flex flex-col z-0 neura-card overflow-hidden bg-white"
      style={{ height: "min(560px, 85vh)" }}
      role="dialog"
      aria-modal="true"
      aria-label="AI Tutor"
      data-testid="ai-tutor"
    >
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-3 shrink-0 ${isJunior ? "bg-[#4F46E5]" : "bg-[#4F46E5]"} text-white`}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm" style={isJunior ? { fontFamily: "Fredoka, sans-serif" } : {}}>
              {isJunior ? "Neura AI Tutor 🤖" : "AI Tutor"}
            </p>
            <p className="text-xs text-white/80">
              {disability !== "prefer_not_to_say" ? `${disability} mode` : isJunior ? "Ask me anything!" : "Groq llama-3.1"}
            </p>
          </div>
          {/* Emotion indicator */}
          {emotionState && emotionState !== "neutral" && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/20 text-white">
              {{ happy: "😊", focused: "🎯", tired: "😴", confused: "🤔", frustrated: "😤", excited: "🚀", bored: "😑" }[emotionState] || ""} {emotionState}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={clearChat} className="p-1.5 rounded-lg hover:bg-white/20" aria-label="Clear chat">
            <Trash2 className="w-4 h-4" />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20" aria-label="Close tutor" data-testid="tutor-close-btn">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live DNA status strip */}
      {learningProfile.content_complexity && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#F8F9FB] border-b border-[#E2E8F0] shrink-0 overflow-x-auto">
          <span className="text-[9px] font-black uppercase tracking-widest text-[#94A3B8] shrink-0">🧬 Twin:</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
            learningProfile.content_complexity === 'high' ? 'bg-teal-100 text-teal-800' :
            learningProfile.content_complexity === 'low'  ? 'bg-amber-100 text-amber-800' :
            'bg-[#EEF2FF] text-[#4F46E5]'
          }`}>
            {learningProfile.content_complexity === 'high' ? '🚀 Advanced' : learningProfile.content_complexity === 'low' ? '🌱 Foundation' : '📗 Standard'}
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#7C3AED] shrink-0">
            {learningProfile.learning_style || 'visual'}
          </span>
          {learningProfile.avg_quiz_accuracy > 0 && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B] shrink-0">
              {Math.round(learningProfile.avg_quiz_accuracy)}% avg
            </span>
          )}
        </div>
      )}

      {/* Quick prompts */}
      <div className="flex gap-1.5 px-3 py-2 overflow-x-auto shrink-0 border-b border-[#e2e8f0]">
        {quickPrompts.map((p) => (
          <button key={p} onClick={() => sendMessage(p)}
            className="whitespace-nowrap text-xs font-bold px-2.5 py-1.5 rounded-full border-2 shrink-0 transition-all border-[#C7D2FE] text-[#4F46E5] hover:bg-[#EEF2FF]"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Speech disability: large tap quick-reply grid */}
      {disability === "speech" && (
        <div className="px-3 py-2 border-b border-[#e2e8f0] shrink-0">
          <p className="text-[10px] font-bold text-[#64748B] mb-2 uppercase tracking-wider">Quick Reply — tap to send</p>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: "Explain this",  msg: "Can you explain this topic?" },
              { label: "Give example",  msg: "Give me a worked example" },
              { label: "Show hint",     msg: "Give me a hint" },
              { label: "Is this right?",msg: "Am I on the right track?" },
              { label: "Simpler please",msg: "Explain more simply" },
              { label: "Next concept",  msg: "What should I learn next?" },
            ].map(({ label, msg }, i) => (
              <button key={label} onClick={() => sendMessage(msg)}
                aria-label={`Quick reply: ${label}`}
                className="h-10 px-2 rounded-xl border-2 border-[#4F46E5]/40 bg-[#4F46E5]/5 text-[#4F46E5] text-xs font-bold hover:bg-[#4F46E5]/15 transition-colors text-left flex items-center gap-1.5">
                <span aria-hidden="true">{i + 1}.</span> {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3" role="log" aria-live="polite" aria-label="Conversation with AI Tutor" aria-atomic="false">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-6 h-6 rounded-full bg-[#4F46E5]/10 flex items-center justify-center shrink-0 mr-2 mt-1">
                <Sparkles className="w-3 h-3 text-[#4F46E5]" />
              </div>
            )}
            <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
              msg.role === "user"
                ? "bg-[#4F46E5] text-white rounded-br-sm"
                : "bg-[#F1F5F9] text-[#0F172A] rounded-bl-sm border border-[#E2E8F0]"
            }`}>
              <span style={{ whiteSpace: "pre-wrap" }}>{msg.text}</span>
              {msg.role === "assistant" && (
                <button onClick={() => speak(msg.text)} className="ml-2 opacity-40 hover:opacity-80 inline-flex align-middle" aria-label="Read aloud">
                  <Volume2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start flex-col gap-1">
            <div className="flex items-center">
              <div className="w-6 h-6 rounded-full bg-[#4F46E5]/10 flex items-center justify-center shrink-0 mr-2 mt-1">
                <Sparkles className="w-3 h-3 text-[#4F46E5]" />
              </div>
              <div className="bg-[#f1f5f9] border border-[#e2e8f0] px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
            {slowWarning && (
              <p className="text-[10px] text-[#D97706] font-semibold ml-8">
                ⏳ Waking up backend… please wait (~30s first time)
              </p>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 py-3 border-t border-[#e2e8f0] shrink-0">
        {/* Visual disability: large always-on mic with status */}
        {isVisual ? (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={toggleVisualListen}
              className={`w-16 h-16 rounded-full border-4 flex items-center justify-center transition-all shadow-xl ${
                voiceListening
                  ? "bg-[#E11D48] border-[#9F1239] text-white animate-pulse"
                  : "bg-[#4F46E5] border-[#3730A3] text-white hover:bg-[#4338CA]"
              }`}
              aria-label={voiceListening ? "Pause — click to stop listening" : "Start — click to speak to Neura"}
            >
              {voiceListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>
            {voiceTranscript && (
              <p className="text-xs font-bold text-[#4F46E5] text-center px-2">
                🎤 "{voiceTranscript}"
              </p>
            )}
            <p className="text-[10px] text-[#64748B] text-center font-semibold">
              {voiceListening
                ? loading ? "⏳ Thinking…" : "🔴 Listening — speak your question"
                : "Click mic to speak • Replies read aloud automatically"}
            </p>
            {slowWarning && (
              <p className="text-[10px] text-[#D97706] font-semibold text-center">
                ⏳ Waking up backend… please wait (~30s first time)
              </p>
            )}
          </div>
        ) : (
          /* All other disabilities: text input + optional mic for motor */
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              {disability === "motor" && SR && (
                <button
                  onClick={voiceListening ? stopVoice : startVoice}
                  className={`w-10 h-10 flex items-center justify-center rounded-xl border-2 transition-all shrink-0 ${
                    voiceListening
                      ? "bg-[#E11D48] border-[#9F1239] text-white animate-pulse"
                      : "bg-white border-[#E2E8F0] text-[#4F46E5] hover:border-[#4F46E5]"
                  }`}
                  aria-label={voiceListening ? "Stop voice input" : "Speak your question"}
                >
                  {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder={
                  voiceListening ? "🎤 Listening..." :
                  disability === "motor" ? "Type 1–4 or tap mic..." :
                  isJunior ? "Ask Neura anything... 💬" : "Ask a question..."
                }
                className="flex-1 px-3 py-2.5 rounded-xl text-sm border-2 focus:outline-none focus:border-[#4F46E5] text-[#0F172A] border-[#E2E8F0]"
                disabled={loading}
                aria-label="Message to AI tutor"
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading || !input.trim()}
                className="w-10 h-10 flex items-center justify-center rounded-xl transition-all disabled:opacity-40 bg-[#4F46E5] text-white border-2 border-[#1E293B] shrink-0"
                aria-label="Send message"
                data-testid="tutor-send-btn"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            {slowWarning && (
              <p className="text-[10px] text-[#D97706] font-semibold text-center">
                ⏳ Waking up backend… please wait (~30s first time)
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
