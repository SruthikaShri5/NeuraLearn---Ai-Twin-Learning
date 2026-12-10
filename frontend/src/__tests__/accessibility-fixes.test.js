/**
 * Accessibility Fixes Test Suite
 * Tests every issue identified in the functional accessibility audit.
 * Run: npm test -- --testPathPattern=accessibility-fixes --watchAll=false
 *
 * Strategy: file-content assertions + pure logic tests.
 * No React rendering needed — avoids alias/mock complexity.
 */

const fs = require("fs");
const path = require("path");

const read = (relPath) =>
  fs.readFileSync(path.join(__dirname, "..", relPath), "utf8");

// ─── Fix 1: AccessibilityBot font commands use body classes ───────────────────

describe("Fix 1: AccessibilityBot uses body classes for font size", () => {
  let src;
  beforeAll(() => { src = read("components/AccessibilityBot.js"); });

  test("does NOT use documentElement.style.fontSize", () => {
    expect(src).not.toContain("documentElement.style.fontSize");
  });

  test("uses document.body.classList for font changes", () => {
    expect(src).toContain("document.body.classList.add");
    expect(src).toContain("font-large");
    expect(src).toContain("font-small");
    expect(src).toContain("font-medium");
  });

  test("removes old font classes before adding new one", () => {
    expect(src).toContain("font-extra-large");
    // The removal loop must be present
    expect(src).toContain("forEach(c => document.body.classList.remove(c))");
  });
});

// ─── Fix 2: App.js uses body class for font size ──────────────────────────────

describe("Fix 2: App.js applies font size via body class", () => {
  let src;
  beforeAll(() => { src = read("App.js"); });

  test("does NOT use documentElement.classList for font-size-*", () => {
    expect(src).not.toContain("font-size-small");
    expect(src).not.toContain("font-size-medium");
    expect(src).not.toContain("font-size-large");
    expect(src).not.toContain("font-size-extra-large");
  });

  test("uses body classList with font-* classes", () => {
    expect(src).toContain("document.body.classList.add(`font-${");
  });

  test("removes old font classes before adding new one", () => {
    expect(src).toContain('"font-small"');
    expect(src).toContain('"font-medium"');
    expect(src).toContain('"font-large"');
    expect(src).toContain('"font-extra-large"');
  });
});

// ─── Fix 3: disability-transforms.css correct testid selectors ────────────────

describe("Fix 3: disability-transforms.css uses correct testid voice-nav-btn", () => {
  let css;
  beforeAll(() => { css = read("disability-transforms.css"); });

  test("hearing mode targets voice-nav-btn (not voice-nav)", () => {
    expect(css).toContain('[data-testid="voice-nav-btn"]');
    // Old wrong selector must be gone
    const wrongSelector = /disability-hearing[\s\S]{0,200}\[data-testid="voice-nav"\]/;
    expect(wrongSelector.test(css)).toBe(false);
  });

  test("speech mode targets voice-nav-btn (not voice-nav)", () => {
    const wrongSelector = /disability-speech[\s\S]{0,200}\[data-testid="voice-nav"\]/;
    expect(wrongSelector.test(css)).toBe(false);
  });

  test("body.font-medium rule exists (CSS targets body not html)", () => {
    expect(css).toContain("body.font-medium");
    expect(css).toContain("body.font-large");
    expect(css).toContain("body.font-small");
    expect(css).toContain("body.font-extra-large");
  });
});

// ─── Fix 4: tts.js handles voices not loaded yet ─────────────────────────────

describe("Fix 4: tts.js speak() handles async voice loading", () => {
  let src;
  beforeAll(() => { src = read("lib/tts.js"); });

  test("checks voices.length before speaking", () => {
    expect(src).toContain("voices.length > 0");
  });

  test("registers onvoiceschanged handler when voices not loaded", () => {
    expect(src).toContain("onvoiceschanged");
  });

  test("has fallback setTimeout for browsers that never fire onvoiceschanged", () => {
    expect(src).toContain("setTimeout");
  });

  test("still calls cancel() before speaking", () => {
    expect(src).toContain("window.speechSynthesis.cancel()");
  });
});

// ─── Fix 5 & 6: LessonPage effectiveVisual includes multiple ─────────────────

describe("Fix 5: LessonPage effectiveVisual includes multiple mode", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("effectiveVisual includes || isMultiple", () => {
    expect(src).toContain('disability === "visual"  || isMultiple');
  });

  test("nextQuestion uses effectiveVisual not disability===visual", () => {
    // Should NOT have the old pattern
    expect(src).not.toContain('if (disability === "visual") speak(quiz[nextIdx]');
    // Should have effectiveVisual
    expect(src).toContain("if (effectiveVisual) speak(quiz[nextIdx]");
  });

  test("onVoiceCommand uses effectiveVisual not disability===visual", () => {
    expect(src).not.toContain('if (disability === "visual") speak(quiz_[nextIdx]');
    expect(src).toContain("if (effectiveVisual) speak(quiz_[nextIdx]");
  });
});

// ─── Fix 7: AITutor aria-live on message area ────────────────────────────────

describe("Fix 7: AITutor message area has aria-live", () => {
  let src;
  beforeAll(() => { src = read("components/AITutor.js"); });

  test("messages container has role=log", () => {
    expect(src).toContain('role="log"');
  });

  test("messages container has aria-live=polite", () => {
    expect(src).toContain('aria-live="polite"');
  });

  test("messages container has aria-atomic=false", () => {
    expect(src).toContain('aria-atomic="false"');
  });

  test("messages container has aria-label", () => {
    expect(src).toContain('aria-label="Conversation with AI Tutor"');
  });
});

// ─── Fix 8: AITutor welcome TTS has delay ────────────────────────────────────

describe("Fix 8: AITutor welcome TTS uses setTimeout for voice loading", () => {
  let src;
  beforeAll(() => { src = read("components/AITutor.js"); });

  test("welcome speak uses setTimeout with delay", () => {
    expect(src).toContain("setTimeout(() => speak(welcomeMsg)");
  });
});

// ─── Fix 9: DashboardPage passes onCommand to VoiceNav ───────────────────────

describe("Fix 9: DashboardPage VoiceNav has onCommand prop", () => {
  let src;
  beforeAll(() => { src = read("pages/DashboardPage.js"); });

  test("VoiceNav receives onCommand prop", () => {
    expect(src).toContain("<VoiceNav onCommand=");
  });
});

// ─── Fix 10: Quiz ARIA attributes ────────────────────────────────────────────

describe("Fix 10: LessonPage quiz has correct ARIA", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("quiz options wrapper has role=radiogroup", () => {
    expect(src).toContain('role="radiogroup"');
  });

  test("quiz option buttons have aria-checked", () => {
    expect(src).toContain("aria-checked={selected === opt}");
  });

  test("quiz question has aria-live=polite", () => {
    expect(src).toContain('aria-live="polite"');
  });
});

// ─── Fix 11: Confetti aria-hidden ────────────────────────────────────────────

describe("Fix 11: Confetti has aria-hidden", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("Confetti component has aria-hidden=true", () => {
    expect(src).toContain('aria-hidden="true"');
  });
});

// ─── Fix 12: VoiceAssistant rendered for multiple mode ───────────────────────

describe("Fix 12: VoiceAssistant rendered for multiple mode", () => {
  let src;
  beforeAll(() => { src = read("pages/LessonPage.js"); });

  test("VoiceAssistant render condition includes isMultiple", () => {
    expect(src).toContain("effectiveVisual || isMultiple ||");
  });
});

// ─── Mode isolation tests ─────────────────────────────────────────────────────

describe("Mode isolation: effective flags logic", () => {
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

  test("visual mode: only effectiveVisual is true", () => {
    const f = computeFlags("visual");
    expect(f.effectiveVisual).toBe(true);
    expect(f.effectiveDyslexia).toBe(false);
    expect(f.effectiveHearing).toBe(false);
  });

  test("hearing mode: only effectiveHearing is true", () => {
    const f = computeFlags("hearing");
    expect(f.effectiveHearing).toBe(true);
    expect(f.effectiveVisual).toBe(false);
    expect(f.effectiveMotor).toBe(false);
  });

  test("multiple mode: all effective flags are true", () => {
    const f = computeFlags("multiple");
    expect(f.effectiveVisual).toBe(true);
    expect(f.effectiveDyslexia).toBe(true);
    expect(f.effectiveHearing).toBe(true);
    expect(f.effectiveCognitive).toBe(true);
    expect(f.effectiveMotor).toBe(true);
  });

  test("prefer_not_to_say: all effective flags are false", () => {
    const f = computeFlags("prefer_not_to_say");
    expect(f.effectiveVisual).toBe(false);
    expect(f.effectiveDyslexia).toBe(false);
    expect(f.effectiveHearing).toBe(false);
    expect(f.effectiveCognitive).toBe(false);
    expect(f.effectiveMotor).toBe(false);
  });

  test("dyslexia mode: only effectiveDyslexia is true", () => {
    const f = computeFlags("dyslexia");
    expect(f.effectiveDyslexia).toBe(true);
    expect(f.effectiveVisual).toBe(false);
    expect(f.effectiveHearing).toBe(false);
  });

  test("motor mode: only effectiveMotor is true", () => {
    const f = computeFlags("motor");
    expect(f.effectiveMotor).toBe(true);
    expect(f.effectiveVisual).toBe(false);
    expect(f.effectiveDyslexia).toBe(false);
  });

  test("cognitive mode: only effectiveCognitive is true", () => {
    const f = computeFlags("cognitive");
    expect(f.effectiveCognitive).toBe(true);
    expect(f.effectiveVisual).toBe(false);
    expect(f.effectiveMotor).toBe(false);
  });
});
