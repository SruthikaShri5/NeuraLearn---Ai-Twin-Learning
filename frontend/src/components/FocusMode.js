import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/lib/store";
import { useGradeTheme } from "@/lib/useGradeTheme";
import { useAuth } from "@/lib/auth-context";
import { Focus, X, TreePine, Zap } from "lucide-react";
import FocusTree from "./FocusTree";
import api from "@/lib/api";
import { toast } from "sonner";
import { stopSoundscape } from "@/lib/soundscape";

/**
 * Focus Mode Toggle Button
 */
export function FocusModeToggle() {
  const { focusMode, setFocusMode, focusTreeMinutes } = useAppStore();
  const { isJunior } = useGradeTheme();

  return (
    <button
      onClick={() => setFocusMode(!focusMode)}
      className={`neura-btn text-sm h-10 px-4 flex items-center gap-2 ${
        focusMode
          ? isJunior ? "bg-[#0F172A] text-white" : "bg-[#4F46E5] text-white border-[#4338CA]"
          : isJunior ? "bg-white text-[#0F172A]" : "bg-[#F3F4F6] text-[#0F172A] border-[#D1D5DB]"
      }`}
      aria-pressed={focusMode}
      title="Focus Mode - grow your tree while studying"
      data-testid="focus-mode-toggle"
    >
      <Focus className="w-4 h-4" />
      {focusMode ? `Exit Focus · ${focusTreeMinutes}m 🌿` : "Focus Mode"}
    </button>
  );
}

/**
 * Focus Mode Overlay - banner + tree gamification
 */
export function FocusModeOverlay() {
  const { focusMode, setFocusMode, emotionState, focusTreeMinutes, incrementFocusTree, resetFocusTree } = useAppStore();
  const { isJunior, isSenior } = useGradeTheme();
  const { user } = useAuth();
  const disability = user?.disability_type || "prefer_not_to_say";
  const frustrationTimerRef = useRef(null);
  const treeTimerRef = useRef(null);
  const xpAwardedRef = useRef(false);
  const [showTree, setShowTree] = useState(false);

  // Auto-open tree box when focus mode activates
  useEffect(() => {
    if (focusMode) {
      setShowTree(true);
    } else {
      setShowTree(false);
    }
  }, [focusMode]);
  const [hearingFlash, setHearingFlash] = useState(false);

  // Cognitive: trigger faster (10s), Hearing: visual flash instead of auto-focus
  const triggerDelay = disability === "cognitive" ? 10000 : 30000;

  // Auto-trigger after delay of confused/tired
  useEffect(() => {
    if (emotionState === "confused" || emotionState === "tired") {
      if (!frustrationTimerRef.current) {
        frustrationTimerRef.current = setTimeout(() => {
          if (disability === "hearing") {
            // Visual flash alert instead of focus mode overlay
            setHearingFlash(true);
            setTimeout(() => setHearingFlash(false), 3000);
          } else if (!focusMode) {
            setFocusMode(true);
          }
          frustrationTimerRef.current = null;
        }, triggerDelay);
      }
    } else {
      if (frustrationTimerRef.current) {
        clearTimeout(frustrationTimerRef.current);
        frustrationTimerRef.current = null;
      }
    }
    return () => {
      if (frustrationTimerRef.current) {
        clearTimeout(frustrationTimerRef.current);
        frustrationTimerRef.current = null;
      }
    };
  }, [emotionState, focusMode, setFocusMode, triggerDelay, disability]);

  // Reset XP awarded flag and stop soundscape when focus mode exits
  useEffect(() => {
    if (!focusMode) {
      xpAwardedRef.current = false;
      stopSoundscape();
    }
  }, [focusMode]);

  // Award +50 XP when 25 minutes milestone is reached
  useEffect(() => {
    if (focusMode && focusTreeMinutes >= 25 && !xpAwardedRef.current) {
      xpAwardedRef.current = true;
      api.post("/focus/complete").then(() => {
        toast.success(isJunior ? "🏆 +50 XP earned! You're a Focus Champion!" : "+50 XP — Focus session complete", { duration: 5000 });
        api.get("/auth/me").then((res) => {
          if (res.data.user) {
            window.dispatchEvent(new CustomEvent("neura-xp-update", { detail: res.data.user }));
          }
        }).catch(() => {});
      }).catch(() => {});
    }
  }, [focusTreeMinutes, focusMode, isJunior]);

  // Tree grows every minute in focus mode
  useEffect(() => {
    if (focusMode) {
      treeTimerRef.current = setInterval(() => {
        incrementFocusTree();
      }, 10000); // grows every 10 seconds (visible for demo; 25 steps = full tree)
    } else {
      if (treeTimerRef.current) {
        clearInterval(treeTimerRef.current);
        treeTimerRef.current = null;
      }
    }
    return () => {
      if (treeTimerRef.current) clearInterval(treeTimerRef.current);
    };
  }, [focusMode, incrementFocusTree]);

  if (!focusMode && !hearingFlash) return null;

  // Hearing disability: show a visual flash banner instead of focus overlay
  if (hearingFlash) return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-start justify-center pt-6 animate-pulse">
      <div className="px-6 py-4 rounded-2xl border-4 border-[#FCD34D] bg-[#FFFBEB] shadow-2xl flex items-center gap-3">
        <span className="text-3xl">😕</span>
        <div>
          <p className="font-black text-[#b8860b] text-base">Neura noticed you might be struggling</p>
          <p className="text-sm text-[#92400e]">Take a short break or try a different lesson</p>
        </div>
      </div>
    </div>
  );

  if (!focusMode) return null;

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-40 px-6 py-2 flex items-center justify-between ${
        isJunior
          ? "bg-[#FFFBEB] border-b-4 border-[#FCD34D]"
          : "bg-[#EEF2FF]/90 border-b border-[#4338CA]/30 backdrop-blur-xl"
      }`}
      role="banner"
      aria-label="Focus mode active"
    >
      <div className="flex items-center gap-3">
        <Focus className={`w-4 h-4 ${isJunior ? "text-[#b8860b]" : "text-[#4F46E5]"}`} />
        <span className={`text-sm font-bold ${isJunior ? "text-[#b8860b]" : "text-[#6366F1]"}`}>
          {isJunior ? "🌿 Focus Mode - distractions hidden!" : "Focus Mode Active"}
        </span>
        {/* Tree mini-preview in banner + click to open full view */}
        <button
          onClick={() => setShowTree((v) => !v)}
          className={`flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded-lg ${
            isJunior
              ? "bg-[#FCD34D]/30 text-[#b8860b] hover:bg-[#FCD34D]/50"
              : "bg-[#4F46E5]/10 text-[#4F46E5] hover:bg-[#4F46E5]/20"
          }`}
          title="View your focus tree"
        >
          <FocusTree minutes={focusTreeMinutes} size={32} />
          <span>{focusTreeMinutes}m</span>
        </button>
      </div>
      <button
        onClick={() => setFocusMode(false)}
        className={`flex items-center gap-1 text-xs font-bold ${
          isJunior ? "text-[#b8860b] hover:text-[#0F172A]" : "text-[#4F46E5] hover:text-indigo-200"
        }`}
      >
        <X className="w-3 h-3" /> Exit
      </button>

      {/* Tree popup — floating card, auto-opens with focus mode */}
      {showTree && (
        <div
          className={`fixed bottom-20 right-4 z-[250] p-5 rounded-2xl border-2 shadow-2xl flex flex-col items-center gap-3 bg-white ${
            isJunior ? "border-[#FCD34D]" : "border-[#4338CA]/40"
          }`}
          style={{ minWidth: 200 }}
        >
          {/* Header with close */}
          <div className="flex items-center justify-between w-full">
            <p className={`font-bold text-sm ${isJunior ? "text-[#b8860b]" : "text-[#4F46E5]"}`}>
              {isJunior ? "🌿 Your Focus Tree" : "✨ Focus Crystal"}
            </p>
            <button
              onClick={() => setShowTree(false)}
              className="text-[#94A3B8] hover:text-[#0F172A] text-xs font-bold p-1"
              aria-label="Close tree"
            >✕</button>
          </div>

          {/* Animated tree */}
          <FocusTree minutes={focusTreeMinutes} size={180} />

          {/* Progress info */}
          <div className="w-full">
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span className={isJunior ? "text-[#b8860b]" : "text-[#4F46E5]"}>
                {focusTreeMinutes} / 25 min
              </span>
              <span className="text-[#64748B]">
                {Math.round(Math.min(focusTreeMinutes / 25, 1) * 100)}% grown
              </span>
            </div>
            <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${isJunior ? "bg-[#FCD34D]" : "bg-[#4F46E5]"}`}
                style={{ width: `${Math.min(focusTreeMinutes / 25, 1) * 100}%` }}
              />
            </div>
          </div>

          {/* XP badge at 100% */}
          {focusTreeMinutes >= 25 && (
            <div className={`text-xs font-bold px-3 py-1.5 rounded-full ${
              isJunior ? "bg-[#FCD34D] text-[#0F172A]" : "bg-[#4F46E5] text-white"
            }`}>
              🏆 {isJunior ? "+50 XP earned!" : "+50 XP — Focus Master"}
            </div>
          )}

          {/* Motivational message */}
          <p className="text-[10px] text-[#64748B] text-center leading-relaxed">
            {focusTreeMinutes === 0
              ? isJunior ? "Your tree is waiting to grow! 🌱" : "Start focusing to grow your crystal"
              : focusTreeMinutes < 5
              ? isJunior ? "Great start! Keep going! 💪" : "Building momentum…"
              : focusTreeMinutes < 15
              ? isJunior ? "Looking good! 🌳" : "Crystal growing nicely"
              : isJunior ? "Almost there! 🌟" : "Almost fully charged!"}
          </p>
        </div>
      )}
    </div>
  );
}
