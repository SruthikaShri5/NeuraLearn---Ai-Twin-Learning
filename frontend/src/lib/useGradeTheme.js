import { useAppStore } from "./store";

/**
 * useGradeTheme - grade-adaptive style hook
 * Nordic Botanical & Warm Atelier WCAG AAA Light Theme
 * Junior (1-5): Warm Parchment (#FBF8F1), playful Fredoka, crisp Slate Ink borders
 * Senior (6-12): Calm Mist (#F6F7FB), clean Space Grotesk/Inter, Deep Sapphire (#1D4E89) accents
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

    // ── Buttons (all ≥ 4.5:1 / AAA contrast) ───────────────────────────────
    btn: "neura-btn",
    btnPrimary: isJunior
      ? "neura-btn bg-[#1D4E89] text-white border-[#1E293B]"
      : "neura-btn bg-[#1D4E89] text-white border-[#163C6B] hover:bg-[#163C6B]",
    btnSuccess: isJunior
      ? "neura-btn bg-[#047857] text-white border-[#1E293B]"
      : "neura-btn bg-[#047857] text-white border-[#065F46] hover:bg-[#065F46]",
    btnDanger: "neura-btn bg-[#BE123C] text-white border-[#1E293B] hover:bg-[#9F1239]",
    btnSecondary: isJunior
      ? "neura-btn bg-white text-[#111827] border-[#1E293B]"
      : "neura-btn bg-white text-[#111827] border-[#CBD5E1] hover:border-[#1D4E89]",

    // ── Typography ─────────────────────────────────────────────────────────
    headingFont: isJunior
      ? { fontFamily: "Fredoka, sans-serif" }
      : { fontFamily: "Space Grotesk, sans-serif", letterSpacing: "-0.02em" },
    bodyFont: isJunior
      ? { fontFamily: "Nunito, sans-serif" }
      : { fontFamily: "Inter, sans-serif" },

    // ── Backgrounds ────────────────────────────────────────────────────────
    pageBg:    isJunior ? "bg-[#FBF8F1]" : "bg-[#F6F7FB]",
    surfaceBg: "bg-white",

    // ── Text colours (WCAG AAA calibrated) ─────────────────────────────────
    textPrimary:   "text-[#111827]",
    textSecondary: "text-[#334155]",
    textMuted:     "text-[#475569]",

    // ── Nav ────────────────────────────────────────────────────────────────
    navBg: isJunior
      ? "bg-white/95 border-b-[3px] border-[#1E293B]"
      : "bg-white/95 border-b border-[#DCE2EE] backdrop-blur-md",

    // ── Inputs ─────────────────────────────────────────────────────────────
    input: isJunior
      ? "border-2 border-[#1E293B] rounded-xl bg-white text-[#111827] px-3 py-2"
      : "border border-[#CBD5E1] rounded-lg bg-white text-[#111827] px-3 py-2",

    // ── Badges ─────────────────────────────────────────────────────────────
    badge: isJunior
      ? "border-2 border-[#1E293B] rounded-full font-bold"
      : "border border-[#CBD5E1] rounded-md font-medium text-xs",

    // ── Accent colours ─────────────────────────────────────────────────────
    accent1: "#1D4E89",
    accent2: "#F59E0B",
    accent3: "#047857",
    accent4: "#BE123C",
    accent5: "#6D28D9",
    accent6: "#C2410C",

    // ── Section headings ───────────────────────────────────────────────────
    sectionHeading: isJunior
      ? "text-xl font-bold text-[#111827]"
      : "text-lg font-semibold text-[#111827] tracking-tight",

    // ── Progress bars ──────────────────────────────────────────────────────
    progressBar: isJunior
      ? "h-4 rounded-full bg-[#FEF3C7]"
      : "h-2 rounded-full bg-[#DCE2EE]",

    // ── Show/hide cartoon elements ─────────────────────────────────────────
    showCartoon:      isJunior,
    showProfessional: isSenior,

    // ── Modal overlays ─────────────────────────────────────────────────────
    modalOverlay: "bg-slate-900/45 backdrop-blur-sm",
    modalBg: isJunior
      ? "bg-white border-[3px] border-[#1E293B] rounded-2xl shadow-[8px_8px_0px_#1E293B]"
      : "bg-white border border-[#DCE2EE] rounded-2xl shadow-xl",

    // ── Component-specific helpers ─────────────────────────────────────────
    chatBubbleOwn: "bg-[#1D4E89] text-white rounded-br-sm",
    chatBubbleOther: isJunior
      ? "bg-[#EEF1F7] text-[#111827] rounded-bl-sm border-2 border-[#DCE2EE]"
      : "bg-[#EEF1F7] text-[#111827] rounded-bl-sm border border-[#DCE2EE]",

    // ── Notification colours ───────────────────────────────────────────────
    notifUnread: isJunior
      ? "bg-[#E8F1FA] border-[#DCE2EE]"
      : "bg-[#E8F1FA] border-[#DCE2EE]",
  };
}
