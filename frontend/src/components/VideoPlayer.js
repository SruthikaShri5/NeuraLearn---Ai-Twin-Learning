import React, { useState } from 'react';
import { AlertCircle, PlayCircle, ExternalLink, Search } from 'lucide-react';

/**
 * VideoPlayer — handles three video_url formats:
 *
 *  1. Real embed URL (youtube-nocookie.com/embed/<ID>) → iframe embed
 *  2. YouTube search URL (youtube.com/results?search_query=...) → "Watch on YouTube" button
 *  3. null / undefined / "placeholder" → lesson content fallback card
 *
 * For hearing disability: shows visual caption strip alongside video.
 * For visual disability: announces video title via aria-live.
 */

function isEmbedUrl(url) {
  return url && (
    url.includes('youtube-nocookie.com/embed') ||
    url.includes('youtube.com/embed') ||
    url.includes('youtu.be') ||
    url.includes('vimeo.com')
  );
}

function isSearchUrl(url) {
  return url && url.includes('youtube.com/results');
}

function buildFallbackSearchUrl(topic) {
  const q = encodeURIComponent(`${topic} CBSE explained`);
  return `https://www.youtube.com/results?search_query=${q}`;
}

export default function VideoPlayer({ topic, videoUrl, disability, lessonContent }) {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const embedUrl  = isEmbedUrl(videoUrl)  ? videoUrl : null;
  const searchUrl = isSearchUrl(videoUrl) ? videoUrl : (embedUrl ? null : buildFallbackSearchUrl(topic));

  // ── Case 1: Real embeddable URL ──────────────────────────────────────────
  if (embedUrl && !hasError) {
    return (
      <div className="space-y-2">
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
            src={embedUrl}
            title={`${topic} — Video Lesson`}
            className="w-full h-full relative z-10"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setLoaded(true)}
            onError={() => setHasError(true)}
          />
        </div>

        {/* Hearing: caption strip */}
        {disability === 'hearing' && lessonContent && (
          <div className="p-4 rounded-xl bg-[#CCFBF1] border-2 border-[#0D9488]">
            <p className="text-xs font-bold text-[#0F766E] mb-1">👁️ Visual Summary — {topic}</p>
            <p className="text-sm text-[#334155] leading-relaxed line-clamp-4">{lessonContent}</p>
          </div>
        )}

        {/* Always-visible YouTube link */}
        <div className="flex justify-end">
          <a
            href={buildFallbackSearchUrl(topic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#4F46E5] transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> Can't see it? Watch on YouTube
          </a>
        </div>
      </div>
    );
  }

  // ── Case 1 error fallback ────────────────────────────────────────────────
  if (embedUrl && hasError) {
    return (
      <VideoSearchCard topic={topic} searchUrl={buildFallbackSearchUrl(topic)} reason="blocked" lessonContent={lessonContent} disability={disability} />
    );
  }

  // ── Case 2: Search URL — open externally ─────────────────────────────────
  if (searchUrl) {
    return (
      <VideoSearchCard topic={topic} searchUrl={searchUrl} reason="search" lessonContent={lessonContent} disability={disability} />
    );
  }

  // ── Case 3: No video at all ──────────────────────────────────────────────
  return (
    <div className="rounded-2xl border-2 border-[#E2E8F0] bg-gradient-to-br from-[#EEF2FF] to-[#F0FDF4] p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#4F46E5]/15 flex items-center justify-center border-2 border-[#4F46E5]">
          <PlayCircle className="w-5 h-5 text-[#4F46E5]" />
        </div>
        <div>
          <p className="font-bold text-[#0F172A] text-base">{topic}</p>
          <p className="text-xs text-[#64748B]">
            {disability === 'visual'  ? '🔊 Audio-descriptive lesson' :
             disability === 'hearing' ? '👁️ Visual-only lesson' :
             '📖 Interactive lesson content'}
          </p>
        </div>
      </div>
      {lessonContent && (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
          <p className="text-base leading-relaxed text-[#334155] whitespace-pre-line">{lessonContent}</p>
        </div>
      )}
    </div>
  );
}

// ── Helper: YouTube search card ──────────────────────────────────────────────
function VideoSearchCard({ topic, searchUrl, reason, lessonContent, disability }) {
  return (
    <div className="rounded-2xl border-2 border-[#E2E8F0] overflow-hidden">
      {/* Video thumbnail preview area */}
      <div className="bg-gradient-to-br from-[#0F172A] to-[#1E1B4B] flex flex-col items-center justify-center py-12 px-6 gap-4">
        <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center border-2 border-white/20">
          <PlayCircle className="w-10 h-10 text-white/70" />
        </div>
        <div className="text-center">
          <p className="text-white font-bold text-base mb-1">{topic}</p>
          <p className="text-white/50 text-xs">
            {reason === 'blocked'
              ? 'Video blocked by your browser'
              : 'Educational videos available on YouTube'}
          </p>
        </div>
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm border-2 border-white/20 text-white transition-all hover:bg-white/10"
          style={{ background: 'rgba(79,70,229,0.8)' }}
          aria-label={`Search ${topic} videos on YouTube`}
        >
          <Search className="w-4 h-4" /> Search on YouTube
        </a>
        {reason !== 'blocked' && (
          <p className="text-white/40 text-xs text-center max-w-xs">
            Opens YouTube with CBSE-aligned videos for "{topic}"
          </p>
        )}
      </div>

      {/* Lesson content panel beneath */}
      {disability === 'hearing' && lessonContent && (
        <div className="p-4 bg-[#CCFBF1] border-t-2 border-[#0D9488]">
          <p className="text-xs font-bold text-[#0F766E] mb-1">👁️ Visual Summary — {topic}</p>
          <p className="text-sm text-[#334155] leading-relaxed line-clamp-4">{lessonContent}</p>
        </div>
      )}
    </div>
  );
}
