import { useAppStore } from "./store";

/**
 * useGradeTheme — grade-adaptive style hook
 * World-class accessible design system v2
 * Junior (1-5):  Warm Cream (#FDFAF5), Fredoka/Nunito, neo-brutalist cards
 * Senior (6-12): Cool Mist (#F8F9FB), Space Grotesk/Inter, glassmorphism cards
 * Primary: Violet-Sapphire #4F46E5 | Teal: #0D9488 | Amber: #D97706
 */
export function useGradeTheme() {
  const gradeGroup = useAppStore((s) => s.gradeGroup);
  const isJunior = gradeGroup === "junior";
  const isSenior = gradeGroup === "senior";

  return {
    gradeGroup,
    isJunior,
    isSenior,

    // ── Cards ──────────────────────────────────────────────────────────────
    card: "neura-card",

    // ── Buttons ─────────────────────────────────────────────────────────────
    btn: "neura-btn",
    btnPrimary: isJunior
      ? "neura-btn bg-[#4F46E5] text-white border-[#1E293B]"
      : "neura-btn bg-[#4F46E5] text-white border-[#3730A3] hover:bg-[#4338CA]",
    btnSuccess: isJunior
      ? "neura-btn bg-[#0D9488] text-white border-[#1E293B]"
      : "neura-btn bg-[#0D9488] text-white border-[#0F766E] hover:bg-[#0F766E]",
    btnDanger: "neura-btn bg-[#E11D48] text-white border-[#1E293B] hover:bg-[#9F1239]",
    btnSecondary: isJunior
      ? "neura-btn bg-white text-[#0F172A] border-[#1E293B]"
      : "neura-btn bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#4F46E5]",

    // ── Typography ─────────────────────────────────────────────────────────
    headingFont: isJunior
      ? { fontFamily: "Fredoka, sans-serif" }
      : { fontFamily: "Space Grotesk, sans-serif", letterSpacing: "-0.02em" },
    bodyFont: isJunior
      ? { fontFamily: "Nunito, sans-serif" }
      : { fontFamily: "Inter, sans-serif" },

    // ── Backgrounds ────────────────────────────────────────────────────────
    pageBg:    isJunior ? "bg-[#FDFAF5]" : "bg-[#F8F9FB]",
    surfaceBg: "bg-white",

    // ── Text colours ───────────────────────────────────────────────────────
    textPrimary:   "text-[#0F172A]",
    textSecondary: "text-[#334155]",
    textMuted:     "text-[#64748B]",

    // ── Nav ────────────────────────────────────────────────────────────────
    navBg: isJunior
      ? "bg-white/97 border-b-[2.5px] border-[#1E293B]"
      : "bg-white/92 border-b border-[#E2E8F0] backdrop-blur-md",

    // ── Inputs ─────────────────────────────────────────────────────────────
    input: isJunior
      ? "border-2 border-[#1E293B] rounded-xl bg-white text-[#0F172A] px-3 py-2"
      : "border border-[#E2E8F0] rounded-lg bg-white text-[#0F172A] px-3 py-2 focus:border-[#4F46E5]",

    // ── Badges ─────────────────────────────────────────────────────────────
    badge: isJunior
      ? "border-2 border-[#1E293B] rounded-full font-bold"
      : "border border-[#E2E8F0] rounded-md font-medium text-xs",

    // ── Accents ────────────────────────────────────────────────────────────
    accent1: "#4F46E5",
    accent2: "#D97706",
    accent3: "#0D9488",
    accent4: "#E11D48",
    accent5: "#7C3AED",
    accent6: "#EA580C",

    // ── Section headings ───────────────────────────────────────────────────
    sectionHeading: isJunior
      ? "text-xl font-bold text-[#0F172A]"
      : "text-lg font-semibold text-[#0F172A] tracking-tight",

    // ── Progress bars ──────────────────────────────────────────────────────
    progressBar: isJunior
      ? "h-4 rounded-full bg-[#EEF2FF]"
      : "h-2 rounded-full bg-[#E2E8F0]",

    // ── Cartoon / professional toggles ─────────────────────────────────────
    showCartoon:      isJunior,
    showProfessional: isSenior,

    // ── Modals ─────────────────────────────────────────────────────────────
    modalOverlay: "bg-slate-900/50 backdrop-blur-sm",
    modalBg: isJunior
      ? "bg-white border-[3px] border-[#1E293B] rounded-2xl shadow-[8px_8px_0px_#1E293B]"
      : "bg-white border border-[#E2E8F0] rounded-2xl shadow-xl",

    // ── Chat bubbles ───────────────────────────────────────────────────────
    chatBubbleOwn: "bg-[#4F46E5] text-white rounded-br-sm",
    chatBubbleOther: isJunior
      ? "bg-[#F1F5F9] text-[#0F172A] rounded-bl-sm border-2 border-[#E2E8F0]"
      : "bg-[#F1F5F9] text-[#0F172A] rounded-bl-sm border border-[#E2E8F0]",

    // ── Notifications ──────────────────────────────────────────────────────
    notifUnread: "bg-[#EEF2FF] border-[#C7D2FE]",
  };
}
