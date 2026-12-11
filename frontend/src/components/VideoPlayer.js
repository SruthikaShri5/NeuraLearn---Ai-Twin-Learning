import React, { useState } from 'react';
import { AlertCircle, BookOpen } from 'lucide-react';

export default function VideoPlayer({ topic, videoUrl, disability, lessonContent }) {
  const [hasError, setHasError] = useState(false);
  const isPlaceholder = !videoUrl || videoUrl.includes('placeholder');

  // No video — show clean lesson content card instead of black box
  if (isPlaceholder) {
    return (
      <div className="rounded-2xl border-2 border-[#e2e8f0] bg-gradient-to-br from-[#f0f9ff] to-[#f5f0ff] p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#4F46E5]/20 flex items-center justify-center border-2 border-[#4F46E5]">
            <BookOpen className="w-5 h-5 text-[#4F46E5]" />
          </div>
          <div>
            <p className="font-bold text-[#0F172A] text-base">{topic}</p>
            <p className="text-xs text-[#64748B]">
              {disability === 'visual' ? '🔊 Audio-descriptive lesson' :
               disability === 'hearing' ? '👁️ Visual-only lesson' :
               '📖 Interactive lesson content'}
            </p>
          </div>
        </div>
        {lessonContent && (
          <div className="bg-white rounded-xl border border-[#e2e8f0] p-5">
            <p className="text-base leading-relaxed text-[#334155] whitespace-pre-line">{lessonContent}</p>
          </div>
        )}
      </div>
    );
  }

  // Real YouTube embed
  if (hasError) {
    return (
      <div className="rounded-2xl border-2 border-[#e2e8f0] bg-slate-900 flex flex-col items-center justify-center text-white p-8 min-h-[200px]">
        <AlertCircle className="w-10 h-10 text-[#E11D48] mb-3" />
        <p className="font-bold">Video Unavailable</p>
        <p className="text-sm opacity-70 text-center mt-1">Use the lesson content below instead.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border-2 border-[#E2E8F0] aspect-video">
      <iframe
        src={videoUrl}
        title={topic}
        className="w-full h-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onError={() => setHasError(true)}
      />
    </div>
  );
}
