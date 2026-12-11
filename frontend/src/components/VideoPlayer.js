import React, { useState, useRef } from 'react';
import { PlayCircle, ExternalLink, Volume2, Eye, BookOpen, Lightbulb, ChevronDown, ChevronUp } from 'lucide-react';
import { speak, stopSpeaking } from '@/lib/tts';

// ─── URL helpers ─────────────────────────────────────────────────────────────
function isEmbedUrl(url) {
  return url && (
    url.includes('youtube-nocookie.com/embed') ||
    url.includes('youtube.com/embed') ||
    url.includes('youtu.be') ||
    url.includes('vimeo.com')
  );
}

function buildSearchUrl(topic) {
  const q = encodeURIComponent(`${topic} CBSE explained`);
  return `https://www.youtube.com/results?search_query=${q}`;
}

// ─── Disability-specific config ───────────────────────────────────────────────
function getDisabilityConfig(disability) {
  switch (disability) {
    case 'visual':
      return {
        label: '🔊 Audio Lesson',
        hint:  'Press Read Aloud to hear the full lesson narrated.',
        showText: true,
        showReadBtn: true,
        showImages: false,
        captionStrip: false,
        textSize: 'text-base leading-loose',
        bgAccent: 'bg-indigo-50 border-indigo-200',
        badge: 'bg-indigo-100 text-indigo-800',
      };
    case 'hearing':
      return {
        label: '👁️ Visual Lesson',
        hint:  'Full text transcript is shown below the video. No audio required.',
        showText: true,
        showReadBtn: false,
        showImages: true,
        captionStrip: true,
        textSize: 'text-base leading-relaxed',
        bgAccent: 'bg-teal-50 border-teal-200',
        badge: 'bg-teal-100 text-teal-800',
      };
    case 'dyslexia':
      return {
        label: '📖 Easy Read Lesson',
        hint:  'Text is in a dyslexia-friendly font with extra spacing.',
        showText: true,
        showReadBtn: true,
        showImages: false,
        captionStrip: false,
        textSize: 'text-lg leading-loose tracking-wide',
        bgAccent: 'bg-amber-50 border-amber-200',
        badge: 'bg-amber-100 text-amber-800',
        fontFamily: 'OpenDyslexic, Arial, sans-serif',
      };
    case 'cognitive':
      return {
        label: '🧩 Step-by-Step Lesson',
        hint:  'Content is broken into small, clear steps. Take your time.',
        showText: true,
        showReadBtn: true,
        showImages: false,
        captionStrip: false,
        textSize: 'text-base leading-loose',
        bgAccent: 'bg-purple-50 border-purple-200',
        badge: 'bg-purple-100 text-purple-800',
        stepMode: true,
      };
    case 'motor':
      return {
        label: '⌨️ Keyboard-Friendly Lesson',
        hint:  'All controls work with Tab and Enter. Use Space to play/pause.',
        showText: true,
        showReadBtn: true,
        showImages: false,
        captionStrip: false,
        textSize: 'text-base leading-relaxed',
        bgAccent: 'bg-blue-50 border-blue-200',
        badge: 'bg-blue-100 text-blue-800',
      };
    default:
      return {
        label: '📺 Video Lesson',
        hint:  null,
        showText: true,
        showReadBtn: false,
        showImages: false,
        captionStrip: false,
        textSize: 'text-base leading-relaxed',
        bgAccent: 'bg-slate-50 border-slate-200',
        badge: 'bg-slate-100 text-slate-700',
      };
  }
}

// ─── In-App Lesson Content Player ─────────────────────────────────────────────
// Used when no embeddable video is available. Shows structured lesson content
// tailored per disability. YouTube is offered only as a secondary fallback.
function LessonContentPlayer({ topic, disability, lessonContent, searchUrl }) {
  const cfg = getDisabilityConfig(disability);
  const [expanded, setExpanded] = useState(true);
  const [reading, setReading] = useState(false);
  const readRef = useRef(false);

  // Split lessonContent into paragraphs / steps
  const paragraphs = (lessonContent || '')
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean);

  const handleReadAloud = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      readRef.current = false;
      return;
    }
    setReading(true);
    readRef.current = true;
    speak(`Lesson on ${topic}. ${lessonContent || 'No content available.'}`, {
      rate: disability === 'dyslexia' ? 0.85 : disability === 'cognitive' ? 0.8 : 0.9,
    });
    // Reset state when done (SpeechSynthesis has no clean "onend" across browsers)
    const wordCount = (lessonContent || '').split(' ').length;
    const estimatedMs = (wordCount / 2.5) * 1000;
    setTimeout(() => {
      if (readRef.current) { setReading(false); readRef.current = false; }
    }, estimatedMs + 2000);
  };

  // Cognitive: show one paragraph at a time
  const [step, setStep] = useState(0);
  const isStepMode = cfg.stepMode && paragraphs.length > 1;

  return (
    <div className={`rounded-2xl border-2 overflow-hidden ${cfg.bgAccent}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-current/10">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#4F46E5]" />
          <span className="font-bold text-[#0F172A] text-sm">{topic}</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>
            {cfg.label}
          </span>
        </div>
        <button
          onClick={() => setExpanded(v => !v)}
          className="p-1 rounded-lg hover:bg-black/5 transition-colors"
          aria-label={expanded ? 'Collapse lesson' : 'Expand lesson'}
        >
          {expanded ? <ChevronUp className="w-4 h-4 text-[#64748B]" /> : <ChevronDown className="w-4 h-4 text-[#64748B]" />}
        </button>
      </div>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Accessibility hint */}
          {cfg.hint && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-white/70 border border-current/10">
              <Lightbulb className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <p className="text-xs text-[#64748B]">{cfg.hint}</p>
            </div>
          )}

          {/* Read aloud button */}
          {cfg.showReadBtn && (
            <button
              onClick={handleReadAloud}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm border-2 transition-all w-full justify-center ${
                reading
                  ? 'bg-[#E11D48] border-[#9F1239] text-white'
                  : 'bg-white border-[#4F46E5] text-[#4F46E5] hover:bg-[#EEF2FF]'
              }`}
              aria-label={reading ? 'Stop reading' : 'Read lesson aloud'}
            >
              <Volume2 className="w-4 h-4" />
              {reading ? 'Stop Reading' : 'Read Lesson Aloud'}
            </button>
          )}

          {/* Hearing: caption-style full transcript */}
          {disability === 'hearing' && (
            <div className="bg-[#0F172A] rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 mb-3">
                <Eye className="w-4 h-4 text-teal-400" />
                <p className="text-xs font-bold text-teal-300 uppercase tracking-wider">Full Transcript</p>
              </div>
              {paragraphs.map((p, i) => (
                <p key={i} className="text-white text-sm leading-relaxed border-l-2 border-teal-500 pl-3">
                  {p}
                </p>
              ))}
            </div>
          )}

          {/* Cognitive: step-by-step */}
          {isStepMode && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
                  Step {step + 1} of {paragraphs.length}
                </p>
                <div className="flex gap-1">
                  {paragraphs.map((_, i) => (
                    <div
                      key={i}
                      className={`w-2 h-2 rounded-full transition-all ${i === step ? 'bg-[#4F46E5] w-4' : 'bg-[#E2E8F0]'}`}
                    />
                  ))}
                </div>
              </div>
              <div
                className="bg-white rounded-xl border-2 border-[#4F46E5]/30 p-5 min-h-[80px]"
                style={{ fontFamily: cfg.fontFamily }}
              >
                <p className={`${cfg.textSize} text-[#0F172A]`}>{paragraphs[step]}</p>
              </div>
              <div className="flex gap-2">
                {step > 0 && (
                  <button
                    onClick={() => { setStep(s => s - 1); speak(paragraphs[step - 1]); }}
                    className="flex-1 py-3 rounded-xl border-2 border-[#E2E8F0] bg-white text-[#334155] font-bold text-sm hover:border-[#4F46E5]"
                  >
                    ← Previous
                  </button>
                )}
                {step < paragraphs.length - 1 ? (
                  <button
                    onClick={() => { setStep(s => s + 1); speak(paragraphs[step + 1]); }}
                    className="flex-1 py-3 rounded-xl border-2 border-[#1E293B] bg-[#4F46E5] text-white font-bold text-sm"
                  >
                    Next Step →
                  </button>
                ) : (
                  <div className="flex-1 py-3 rounded-xl bg-[#CCFBF1] border-2 border-[#0D9488] text-[#0F766E] font-bold text-sm text-center">
                    ✅ All steps done!
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Default / visual / dyslexia: full text */}
          {cfg.showText && disability !== 'hearing' && !isStepMode && lessonContent && (
            <div
              className="bg-white rounded-xl border border-[#E2E8F0] p-5"
              style={{ fontFamily: cfg.fontFamily }}
            >
              {paragraphs.map((p, i) => (
                <p key={i} className={`${cfg.textSize} text-[#334155] mb-3 last:mb-0`}>{p}</p>
              ))}
            </div>
          )}

          {/* No content fallback */}
          {!lessonContent && (
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 text-center">
              <p className="text-sm text-[#64748B]">Lesson content is loading. Please try refreshing.</p>
            </div>
          )}

          {/* YouTube fallback — secondary, clearly labelled */}
          <div className="flex items-center gap-3 pt-1 border-t border-current/10">
            <p className="text-xs text-[#64748B] flex-1">
              Still not clear? Watch a video explanation on YouTube.
            </p>
            <a
              href={searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border-2 border-[#E2E8F0] bg-white text-[#334155] hover:border-[#4F46E5] hover:text-[#4F46E5] transition-all shrink-0"
              aria-label={`Watch ${topic} on YouTube`}
            >
              <ExternalLink className="w-3 h-3" /> YouTube
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main VideoPlayer export ──────────────────────────────────────────────────
export default function VideoPlayer({ topic, videoUrl, disability, lessonContent }) {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const cfg = getDisabilityConfig(disability);
  const searchUrl = buildSearchUrl(topic);

  const hasEmbed = isEmbedUrl(videoUrl) && !hasError;

  // Visual impairment: skip the video entirely — no value from an unseen video.
  // Serve audio-first lesson content only.
  if (disability === 'visual') {
    return (
      <LessonContentPlayer
        topic={topic}
        disability={disability}
        lessonContent={lessonContent}
        searchUrl={searchUrl}
      />
    );
  }

  // ── Has a real embed URL ──────────────────────────────────────────────────
  if (hasEmbed) {
    return (
      <div className="space-y-3">
        {/* Video */}
        <div className="rounded-2xl overflow-hidden border-2 border-[#E2E8F0] aspect-video relative bg-[#0F172A]">
          {!loaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none z-0">
              <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
                <PlayCircle className="w-10 h-10 text-white/50" />
              </div>
              <p className="text-white/40 text-sm">Loading video…</p>
            </div>
          )}
          <iframe
            src={videoUrl}
            title={`${topic} — Video Lesson`}
            className="w-full h-full relative z-10"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setLoaded(true)}
            onError={() => setHasError(true)}
          />
        </div>

        {/* Hearing: full transcript below the video */}
        {disability === 'hearing' && lessonContent && (
          <div className="p-4 rounded-xl bg-[#0F172A] border-2 border-[#0D9488]">
            <div className="flex items-center gap-2 mb-3">
              <Eye className="w-4 h-4 text-teal-400" />
              <p className="text-xs font-bold text-teal-300 uppercase tracking-wider">Full Transcript — {topic}</p>
            </div>
            {lessonContent.split(/\n{2,}/).filter(Boolean).map((p, i) => (
              <p key={i} className="text-white/90 text-sm leading-relaxed border-l-2 border-teal-500 pl-3 mb-2 last:mb-0">{p}</p>
            ))}
          </div>
        )}

        {/* Dyslexia: easy-read text companion */}
        {disability === 'dyslexia' && lessonContent && (
          <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-200"
            style={{ fontFamily: 'OpenDyslexic, Arial, sans-serif' }}>
            <p className="text-xs font-bold text-amber-800 mb-2">📖 Easy Read Companion</p>
            <p className="text-base leading-loose tracking-wide text-[#334155]">{lessonContent}</p>
          </div>
        )}

        {/* Cognitive: step-mode companion */}
        {disability === 'cognitive' && lessonContent && (
          <LessonContentPlayer
            topic={`${topic} — Step by Step`}
            disability={disability}
            lessonContent={lessonContent}
            searchUrl={searchUrl}
          />
        )}

        {/* "Not clear?" YouTube link */}
        <div className="flex justify-end">
          <a
            href={searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#4F46E5] transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> Still not clear? Watch on YouTube
          </a>
        </div>
      </div>
    );
  }

  // ── No embed (search URL or error) → show in-app lesson content player ───
  return (
    <LessonContentPlayer
      topic={topic}
      disability={disability}
      lessonContent={lessonContent}
      searchUrl={searchUrl}
    />
  );
}
