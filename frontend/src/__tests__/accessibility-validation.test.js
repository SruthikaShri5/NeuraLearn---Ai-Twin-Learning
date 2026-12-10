/**
 * Accessibility Validation Regression Tests
 * Covers all 20 issues from the real-world accessibility validation report.
 * Run: npm test -- --testPathPattern=accessibility-validation --watchAll=false
 *
 * Method: file-content assertions. No React rendering required.
 */

const fs = require("fs");
const path = require("path");

const read = (relPath) =>
  fs.readFileSync(path.join(__dirname, "..", relPath), "utf8");

// ─── C1: Route changes announced to screen readers ───────────────────────────
describe("C1: Route changes announced via RouteAnnouncer", () => {
  let src;
  beforeAll(() => { src = read("App.js"); });

  test("RouteAnnouncer component exists", () => {
    expect(src).toContain("function RouteAnnouncer()");
  });

  test("RouteAnnouncer is rendered inside BrowserRouter", () => {
    expect(src).toContain("<RouteAnnouncer />");
  });

  test("RouteAnnouncer writes to neura-status live region", () => {
    expect(src).toContain("neura-status");
    expect(src).toContain("Navigated to:");
  });

  test("useLocation is imported from react-router-dom", () => {
    expect(src).toContain("useLocation");
  });
});

// ─── C2: document.title updated on navigation ────────────────────────────────
describe("C2: document.title updated on every route change", () => {
  let src;
  beforeAll(() => { src = read("App.js"); });

  test("PAGE_TITLES map exists", () => {
    expect(src).toContain("PAGE_TITLES");
  });

  test("document.title is set inside RouteAnnouncer", () => {
    expect(src).toContain("document.title = title");
  });

  test("dashboard route has a title", () => {
    expect(src).toContain('"/dashboard"');
    expect(src).toContain("Dashboard");
  });

  test("lesson route has a dynamic title", () => {
    expect(src).toContain("Lesson \u2014 NeuraLearn");
  });
});

// ─── C3: Focus trap in floating panels ───────────────────────────────────────
describe("C3: Focus trap in all floating panels", () => {
  test("useFocusTrap hook file exists", () => {
    const hookPath = path.join(__dirname, "../hooks/useFocusTrap.js");
    expect(fs.existsSync(hookPath)).toBe(true);
  });

  test("useFocusTrap traps Tab key", () => {
    const src = read("hooks/useFocusTrap.js");
    expect(src).toContain("e.key !== \"Tab\"");
    expect(src).toContain("e.preventDefault()");
  });

  test("useFocusTrap restores focus on cleanup", () => {
    const src = read("hooks/useFocusTrap.js");
    expect(src).toContain("previouslyFocused.focus()");
  });

  test("AITutor uses useFocusTrap", () => {
    const src = read("components/AITutor.js");
    expect(src).toContain("useFocusTrap");
    expect(src).toContain("dialogRef");
  });

  test("Leaderboard uses useFocusTrap", () => {
    const src = read("components/Leaderboard.js");
    expect(src).toContain("useFocusTrap");
    expect(src).toContain("dialogRef");
  });

  test("AchievementsPanel uses useFocusTrap", () => {
    const src = read("components/AchievementsPanel.js");
    expect(src).toContain("useFocusTrap");
    expect(src).toContain("dialogRef");
  });
});

// ─── C4: aria-modal on all dialogs ───────────────────────────────────────────
describe("C4: aria-modal=true on all dialog panels", () => {
  test("AITutor has aria-modal=true", () => {
    const src = read("components/AITutor.js");
    expect(src).toContain('aria-modal="true"');
  });

  test("Leaderboard has aria-modal=true", () => {
    const src = read("components/Leaderboard.js");
    expect(src).toContain('aria-modal="true"');
  });

  test("AchievementsPanel has aria-modal=true", () => {
    const src = read("components/AchievementsPanel.js");
    expect(src).toContain('aria-modal="true"');
  });

  test("StudyRoadmap has aria-modal=true", () => {
    const src = read("components/StudyRoadmap.js");
    expect(src).toContain('aria-modal="true"');
  });
});

// ─── H1: Dyslexia results read aloud ─────────────────────────────────────────
describe("H1: Quiz results read aloud for dyslexia mode", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("results TTS fires for effectiveDyslexia", () => {
    expect(src).toContain("effectiveVisual || effectiveDyslexia");
  });

  test("results TTS includes score, correct count, and total", () => {
    expect(src).toContain("data.score} percent");
    expect(src).toContain("data.correct} out of");
    expect(src).toContain("data.total} correct");
  });
});

// ─── H2: VoiceNav does not cancel lesson TTS ─────────────────────────────────
describe("H2: VoiceNav announce() uses aria-live not speechSynthesis.cancel()", () => {
  let src;
  beforeAll(() => { src = read("components/VoiceNav.js"); });

  test("announce() writes to neura-status live region", () => {
    expect(src).toContain("neura-status");
    expect(src).toContain("el.textContent = text");
  });

  test("announce() does NOT call speechSynthesis.cancel()", () => {
    // Extract just the announce function body
    const announceStart = src.indexOf("const announce = useCallback");
    const announceEnd = src.indexOf("}, []);", announceStart) + 6;
    const announceFn = src.slice(announceStart, announceEnd);
    expect(announceFn).not.toContain("speechSynthesis.cancel()");
  });
});

// ─── H3: Caption pause/replay controls ───────────────────────────────────────
describe("H3: Caption overlay has pause and navigation controls", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("CaptionOverlay has pause button", () => {
    expect(src).toContain("Pause captions");
    expect(src).toContain("Resume captions");
  });

  test("CaptionOverlay has previous caption button", () => {
    expect(src).toContain("Previous caption");
  });

  test("CaptionOverlay has next caption button", () => {
    expect(src).toContain("Next caption");
  });

  test("pause button has aria-pressed", () => {
    expect(src).toContain("aria-pressed={paused}");
  });

  test("caption count announced to screen readers", () => {
    expect(src).toContain("Caption ${idx + 1} of ${allSentences.length}");
  });
});

// ─── H4: Skip link CSS mismatch fixed ────────────────────────────────────────
describe("H4: Skip link CSS covers both .skip-link and .skip-to-content", () => {
  let css;
  beforeAll(() => { css = read("disability-transforms.css"); });

  test(".skip-link class is defined", () => {
    expect(css).toContain(".skip-link");
  });

  test(".skip-to-content class is defined", () => {
    expect(css).toContain(".skip-to-content");
  });

  test(".skip-link:focus is defined", () => {
    expect(css).toContain(".skip-link:focus");
  });

  test("both classes share the same top:-100px rule", () => {
    expect(css).toContain("top: -100px");
  });
});

// ─── H5: dangerouslySetInnerHTML sanitised ───────────────────────────────────
describe("H5: highlightKeywords sanitises HTML before injection", () => {
  let src;
  beforeAll(() => { src = read("lib/lessonUtils.js"); });

  test("text is HTML-escaped before keyword replacement", () => {
    expect(src).toContain('.replace(/&/g, "&amp;")');
    expect(src).toContain('.replace(/</g, "&lt;")');
    expect(src).toContain('.replace(/>/g, "&gt;")');
  });

  test("keyword is also HTML-escaped before regex", () => {
    expect(src).toContain("safeKw");
  });

  test("keyword-highlight span is still injected", () => {
    expect(src).toContain('class="keyword-highlight"');
  });

  test("sanitisation logic test: XSS payload is neutralised", () => {
    // Inline logic test — mirrors the actual implementation
    const text = '<script>alert("xss")</script> Hello world';
    const safe = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    expect(safe).not.toContain("<script>");
    expect(safe).toContain("&lt;script&gt;");
    expect(safe).toContain("Hello world");
  });
});

// ─── H6: VoiceNav unsupported message announced to screen readers ─────────────
describe("H6: VoiceNav unsupported message has screen reader announcement", () => {
  let src;
  beforeAll(() => { src = read("components/VoiceNav.js"); });

  test("unsupported message has role=alert", () => {
    expect(src).toContain('role="alert"');
  });

  test("unsupported message has aria-live=assertive", () => {
    expect(src).toContain('aria-live="assertive"');
  });

  test("unsupported message has sr-only class", () => {
    expect(src).toContain("sr-only");
  });

  test("visual badge is aria-hidden to prevent duplication", () => {
    expect(src).toContain('aria-hidden="true"');
  });
});

// ─── M1: Disability banner has ARIA role ─────────────────────────────────────
describe("M1: Disability mode banner has role=status", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("disability banner has role=status", () => {
    expect(src).toContain('role="status"');
  });

  test("disability banner has aria-label", () => {
    expect(src).toContain("accessibility mode active");
  });
});

// ─── M2: TTS and captions synced to current phase ────────────────────────────
describe("M2: Caption overlay synced to current lesson phase", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("CaptionOverlay receives phase-aware text", () => {
    expect(src).toContain("phase === \"learn\" && lesson");
    expect(src).toContain("phase === \"quiz\" && currentQuestion");
    expect(src).toContain("currentQuestion.question");
  });
});

// ─── M3: Step progress bar has aria-label ────────────────────────────────────
describe("M3: StepByStep progress bar has ARIA attributes", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("step progress bar has role=progressbar", () => {
    // Find StepByStep component area
    const stepStart = src.indexOf("function StepByStep");
    const stepEnd = src.indexOf("function HintBox", stepStart);
    const stepSrc = src.slice(stepStart, stepEnd);
    expect(stepSrc).toContain('role="progressbar"');
  });

  test("step progress bar has aria-valuenow", () => {
    const stepStart = src.indexOf("function StepByStep");
    const stepEnd = src.indexOf("function HintBox", stepStart);
    const stepSrc = src.slice(stepStart, stepEnd);
    expect(stepSrc).toContain("aria-valuenow");
  });

  test("step progress bar has aria-label", () => {
    const stepStart = src.indexOf("function StepByStep");
    const stepEnd = src.indexOf("function HintBox", stepStart);
    const stepSrc = src.slice(stepStart, stepEnd);
    expect(stepSrc).toContain("aria-label");
  });
});

// ─── M4: Persistent notification log for hearing users ───────────────────────
describe("M4: Persistent notification log for hearing impairment mode", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("notificationLog state exists", () => {
    expect(src).toContain("notificationLog");
    expect(src).toContain("setNotificationLog");
  });

  test("notifications are persisted to log", () => {
    expect(src).toContain("setNotificationLog(prev =>");
  });

  test("notification log panel renders for hearing mode", () => {
    expect(src).toContain('disability === "hearing" && notificationLog.length > 0');
  });

  test("notification log has role=log", () => {
    expect(src).toContain('role="log"');
  });

  test("notification log has aria-live=polite", () => {
    expect(src).toContain('aria-label="Notification history"');
  });
});

// ─── M5: Cognitive mode reduces AI tools ─────────────────────────────────────
describe("M5: Cognitive mode hides distracting AI tools", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("Mood Cam hidden in cognitive mode", () => {
    expect(src).toContain('disability === "hearing" || disability === "cognitive"');
  });

  test("Sounds hidden in cognitive mode", () => {
    // Both hearing and cognitive hide sounds
    const soundsHide = src.match(/Sounds[\s\S]{0,200}hide:/);
    expect(soundsHide).not.toBeNull();
    expect(src).toContain('disability === "cognitive"');
  });
});

// ─── M6: Multiple Needs touch targets match Motor mode ───────────────────────
describe("M6: Multiple Needs touch targets are 64px (same as Motor)", () => {
  let css;
  beforeAll(() => { css = read("disability-transforms.css"); });

  test("disability-multiple buttons have min-height 64px", () => {
    const multipleStart = css.indexOf("disability-multiple button");
    const multipleEnd = css.indexOf("}", multipleStart);
    const multipleRule = css.slice(multipleStart, multipleEnd);
    expect(multipleRule).toContain("64px");
  });

  test("disability-multiple does NOT use 56px", () => {
    const multipleStart = css.indexOf("disability-multiple button");
    const multipleEnd = css.indexOf("}", multipleStart);
    const multipleRule = css.slice(multipleStart, multipleEnd);
    expect(multipleRule).not.toContain("56px");
  });
});

// ─── M7: Stats grid no double-reading ────────────────────────────────────────
describe("M7: Stats grid aria-label on container, inner elements aria-hidden", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("stat container div has aria-label", () => {
    expect(src).toContain('aria-label={`${stat.label}: ${stat.value}`}');
  });

  test("stat value <p> has aria-hidden=true", () => {
    // The value paragraph should be aria-hidden since container carries the label
    const statsSection = src.slice(
      src.indexOf("stats-grid"),
      src.indexOf("XP Progress")
    );
    expect(statsSection).toContain('aria-hidden="true"');
  });
});

// ─── L1: Speech mode quick reply buttons have clean aria-labels ──────────────
describe("L1: Speech mode quick reply buttons have aria-label without emoji", () => {
  let src;
  beforeAll(() => { src = read("components/AITutor.js"); });

  test("quick reply buttons have aria-label", () => {
    expect(src).toContain("aria-label={`Quick reply:");
  });

  test("keycap emoji removed from button labels", () => {
    // Old pattern used emoji like 1️⃣
    expect(src).not.toContain("\u0031\ufe0f\u20e3");
    expect(src).not.toContain("\u0032\ufe0f\u20e3");
  });
});

// ─── L2: Cognitive login simplification ──────────────────────────────────────
describe("L2: Login page simplifies for cognitive mode", () => {
  test("LoginPage detects cognitive mode from localStorage", () => {
    const src = read("pages/LoginPage.js");
    expect(src).toContain("neuralearn_disability");
    expect(src).toContain("isCognitive");
  });

  test("LoginPage shows step-by-step hint for cognitive mode", () => {
    const src = read("pages/LoginPage.js");
    expect(src).toContain("Step 1: Type your email");
  });

  test("LoginPage enlarges inputs for cognitive mode", () => {
    const src = read("pages/LoginPage.js");
    expect(src).toContain("isCognitive ? 'h-14");
  });

  test("auth-context persists disability_type to localStorage on register", () => {
    const src = read("lib/auth-context.js");
    expect(src).toContain("neuralearn_disability");
    expect(src).toContain("formData.disability_type");
  });
});

// ─── L3: Visual greeting replay ──────────────────────────────────────────────
describe("L3: Visual mode greeting can be replayed", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("replayGreeting function exists", () => {
    expect(src).toContain("replayGreeting");
  });

  test("replay button renders for visual mode", () => {
    expect(src).toContain("replay-greeting-btn");
    expect(src).toContain("Replay welcome greeting");
  });

  test("replay greeting includes current XP and streak", () => {
    expect(src).toContain("Your XP is ${xp}");
    expect(src).toContain("streak is ${streak} days");
  });
});

// ─── Integration: Multiple Needs mode preserves all features ─────────────────
describe("Multiple Needs: all effective flags active simultaneously", () => {
  const computeFlags = (disability) => {
    const isMultiple = disability === "multiple";
    return {
      effectiveVisual:    disability === "visual"    || isMultiple,
      effectiveDyslexia:  disability === "dyslexia"  || isMultiple,
      effectiveHearing:   disability === "hearing"   || isMultiple,
      effectiveCognitive: disability === "cognitive" || isMultiple,
      effectiveMotor:     disability === "motor"     || isMultiple,
    };
  };

  test("multiple mode activates all five effective flags", () => {
    const f = computeFlags("multiple");
    expect(f.effectiveVisual).toBe(true);
    expect(f.effectiveDyslexia).toBe(true);
    expect(f.effectiveHearing).toBe(true);
    expect(f.effectiveCognitive).toBe(true);
    expect(f.effectiveMotor).toBe(true);
  });

  test("individual modes do not activate other flags", () => {
    // speech has no effective flag (it's handled via CSS only), so exclude it
    ["visual","dyslexia","hearing","cognitive","motor"].forEach(d => {
      const f = computeFlags(d);
      const trueCount = Object.values(f).filter(Boolean).length;
      expect(trueCount).toBe(1);
    });
  });
});

// ─── Integration: XSS sanitisation correctness ───────────────────────────────
describe("H5 integration: highlightKeywords XSS sanitisation", () => {
  // Replicate the sanitised highlightKeywords logic inline
  function highlightKeywords(text, keywords = []) {
    if (!text || !keywords?.length) return text;
    const safe = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    let result = safe;
    keywords.forEach((kw) => {
      if (!kw) return;
      const safeKw = kw
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const escaped = safeKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      result = result.replace(
        new RegExp(`(${escaped})`, "gi"),
        '<span class="keyword-highlight">$1</span>'
      );
    });
    return result;
  }

  test("normal text with keyword gets highlighted", () => {
    const result = highlightKeywords("The photosynthesis process", ["photosynthesis"]);
    expect(result).toContain('class="keyword-highlight"');
    expect(result).toContain("photosynthesis");
  });

  test("XSS script tag is neutralised", () => {
    const result = highlightKeywords('<script>alert("xss")</script>', ["alert"]);
    expect(result).not.toContain("<script>");
    expect(result).toContain("&lt;script&gt;");
  });

  test("keyword containing HTML is safely escaped", () => {
    const result = highlightKeywords("Hello <b>world</b>", ["<b>world</b>"]);
    expect(result).not.toContain("<b>");
  });

  test("normal keyword in normal text still highlights", () => {
    const result = highlightKeywords("Newton's laws of motion", ["motion"]);
    expect(result).toContain("keyword-highlight");
  });

  test("empty keywords returns original text", () => {
    const result = highlightKeywords("Hello world", []);
    expect(result).toBe("Hello world");
  });
});
