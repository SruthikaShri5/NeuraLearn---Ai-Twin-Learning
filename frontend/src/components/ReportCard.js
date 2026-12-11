import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";

const ACHIEVEMENT_META = {
  first_lesson: { emoji: "🎉", label: "First Lesson" },
  perfect_score: { emoji: "💯", label: "Perfect Score" },
  streak_3: { emoji: "🔥", label: "3-Day Streak" },
  streak_7: { emoji: "🏆", label: "7-Day Streak" },
  streak_30: { emoji: "👑", label: "30-Day Streak" },
  speed_learner: { emoji: "⚡", label: "Speed Learner" },
  knowledge_seeker: { emoji: "📚", label: "Knowledge Seeker" },
  master_mind: { emoji: "🧠", label: "Master Mind" },
  no_hints: { emoji: "💡", label: "Independent Thinker" },
  comeback_kid: { emoji: "💪", label: "Comeback Kid" },
};

export default function ReportCard({ analytics, onClose }) {
  const { user } = useAuth();
  const profile = user?.learning_profile || {};
  const sessions = analytics?.sessions || [];
  const totalMinutes = Math.round((analytics?.total_time_seconds || 0) / 60);
  const avgScore = sessions.length
    ? Math.round(sessions.reduce((a, s) => a + (s.score || 0), 0) / sessions.length)
    : 0;
  const earned = user?.achievements || [];
  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  useEffect(() => {
    const prev = document.title;
    document.title = `NeuraLearn Report Card — ${user?.name || "Student"}`;
    return () => { document.title = prev; };
  }, [user?.name]);

  const handlePrint = () => window.print();

  return (
    <>
      {/* Print styles injected inline */}
      <style>{`
        @media print {
          body > *:not(#report-card-root) { display: none !important; }
          #report-card-root { position: fixed; inset: 0; z-index: 9999; background: white; }
          .no-print { display: none !important; }
          .print-page { box-shadow: none !important; border: none !important; }
        }
      `}</style>

      <div id="report-card-root" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print-overlay" onClick={onClose}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto print-page" onClick={e => e.stopPropagation()}>

          {/* Action bar — hidden on print */}
          <div className="no-print flex items-center justify-between px-6 pt-5 pb-3 border-b border-[#e2e8f0]">
            <p className="font-bold text-[#0F172A]" style={{ fontFamily: "Fredoka, sans-serif" }}>Learning Twin Report Card</p>
            <div className="flex gap-2">
              <button onClick={handlePrint} className="px-4 h-9 text-sm font-bold rounded-xl bg-[#4F46E5] text-white border-2 border-[#E2E8F0]">
                🖨️ Print / Save PDF
              </button>
              <button onClick={onClose} className="px-3 h-9 text-sm font-bold rounded-xl border-2 border-[#E2E8F0] bg-white text-[#0F172A]">✕</button>
            </div>
          </div>

          {/* Report content */}
          <div className="p-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b-2 border-[#E2E8F0]">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center">
                    <span className="text-white text-sm font-bold">N</span>
                  </div>
                  <span className="text-lg font-black text-[#0F172A]" style={{ fontFamily: "Fredoka, sans-serif" }}>NeuraLearn</span>
                </div>
                <p className="text-xs text-[#64748B]">AI-Powered Adaptive Learning Platform</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#64748B]">Generated on</p>
                <p className="font-bold text-sm text-[#0F172A]">{today}</p>
              </div>
            </div>

            {/* Student info */}
            <div className="mb-6 p-4 rounded-xl bg-[#f8fafc] border-2 border-[#e2e8f0]">
              <h2 className="text-xl font-black text-[#0F172A] mb-1" style={{ fontFamily: "Fredoka, sans-serif" }}>
                {user?.name || "Student"}
              </h2>
              <div className="flex flex-wrap gap-3 text-sm text-[#374151]">
                <span>📚 {user?.grade_level?.replace("class_", "Class ") || "—"}</span>
                <span>♿ {(user?.disability_type || "Standard").replace(/_/g, " ")}</span>
                <span>🧠 {profile.learning_style || "Visual"} Learner</span>
                <span>⚡ Level {user?.level || 1}</span>
              </div>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { label: "Total XP", value: user?.xp || 0, color: "#4F46E5", emoji: "⚡" },
                { label: "Avg Score", value: `${avgScore}%`, color: "#0D9488", emoji: "🎯" },
                { label: "Sessions", value: analytics?.total_sessions || 0, color: "#FCD34D", emoji: "📖" },
                { label: "Study Time", value: `${totalMinutes}m`, color: "#DDD6FE", emoji: "⏱️" },
              ].map(s => (
                <div key={s.label} className="p-3 rounded-xl border-2 border-[#e2e8f0] text-center">
                  <p className="text-lg">{s.emoji}</p>
                  <p className="text-xl font-black" style={{ color: s.color, fontFamily: "Fredoka, sans-serif" }}>{s.value}</p>
                  <p className="text-xs text-[#64748B] font-semibold">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Learning DNA */}
            <div className="mb-6">
              <h3 className="font-bold text-[#0F172A] mb-3" style={{ fontFamily: "Fredoka, sans-serif" }}>🧬 Learning Twin DNA</h3>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Accuracy", value: `${Math.round(profile.avg_quiz_accuracy || 0)}%` },
                  { label: "Complexity", value: profile.content_complexity || "Medium" },
                  { label: "Confidence", value: profile.confidence_level || "Medium" },
                  { label: "Streak", value: `${user?.streak || 0} days` },
                ].map(item => (
                  <div key={item.label} className="flex justify-between px-3 py-2 rounded-lg bg-[#f1f5f9] border border-[#e2e8f0]">
                    <span className="text-sm text-[#64748B] font-semibold">{item.label}</span>
                    <span className="text-sm font-bold text-[#0F172A] capitalize">{item.value}</span>
                  </div>
                ))}
              </div>
              {profile.strong_subjects?.length > 0 && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-[#0D9488]/10 border border-[#0D9488]">
                  <span className="text-xs font-bold text-[#0F766E]">💪 Strong in: </span>
                  <span className="text-xs text-[#0F766E]">{profile.strong_subjects.map(s => s.replace(/_/g, " ")).join(", ")}</span>
                </div>
              )}
              {profile.weak_subjects?.length > 0 && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]">
                  <span className="text-xs font-bold text-[#991b1b]">📌 Needs practice: </span>
                  <span className="text-xs text-[#991b1b]">{profile.weak_subjects.map(s => s.replace(/_/g, " ")).join(", ")}</span>
                </div>
              )}
            </div>

            {/* Achievements */}
            {earned.length > 0 && (
              <div className="mb-6">
                <h3 className="font-bold text-[#0F172A] mb-3" style={{ fontFamily: "Fredoka, sans-serif" }}>🏅 Achievements Earned</h3>
                <div className="flex flex-wrap gap-2">
                  {earned.map(id => {
                    const m = ACHIEVEMENT_META[id] || { emoji: "🏅", label: id.replace(/_/g, " ") };
                    return (
                      <span key={id} className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#FCD34D]/20 border border-[#FCD34D] text-[#b8860b]">
                        {m.emoji} {m.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="pt-4 border-t border-[#e2e8f0] text-center">
              <p className="text-xs text-[#94a3b8]">
                This report was auto-generated by NeuraLearn's AI Learning Twin system.
                CBSE/ICSE aligned · Class 1–12 · Adaptive for all abilities.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
