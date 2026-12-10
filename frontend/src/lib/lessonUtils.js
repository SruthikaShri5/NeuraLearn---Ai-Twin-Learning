/** Get disability-specific adaptation text from lesson */
export function getAdaptationText(lesson, disability) {
  if (!lesson || !disability) return null;
  const map = {
    dyslexia: lesson.dyslexia_adaptation,
    visual: lesson.visual_adaptation,
    hearing: lesson.hearing_adaptation,
    cognitive: lesson.cognitive_adaptation,
    motor: lesson.motor_adaptation,
  };
  const val = map[disability] || null;
  
  // If the adaptation is an object (e.g. for visual mode), return a relevant string
  if (val && typeof val === 'object') {
    return val.visual || val.audio || val.reading || val.interactive || null;
  }
  
  return val;
}

export function highlightKeywords(text, keywords = []) {
  if (!text || !keywords?.length) return text;
  // Sanitise text before injecting HTML — strip any existing tags to prevent XSS
  const safe = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  let result = safe;
  keywords.forEach((kw) => {
    if (!kw) return;
    // Escape the keyword for use in regex, then also HTML-encode it for matching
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
