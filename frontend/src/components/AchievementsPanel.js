import { useEffect, useState, useRef } from "react";
import api from "@/lib/api";
import { useGradeTheme } from "@/lib/useGradeTheme";
import { Award, X, Lock } from "lucide-react";
import { motion } from "framer-motion";
import { useFocusTrap } from "@/hooks/useFocusTrap";

export default function AchievementsPanel({ onClose }) {
  const { isJunior, headingFont } = useGradeTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);

  useEffect(() => {
    api.get("/achievements")
      .then(r => setData(r.data))
      .catch(() => setData({ achievements: [], earned_count: 0, total_count: 0 }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        ref={dialogRef}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="w-full max-w-md bg-white border-[3px] border-[#E2E8F0] rounded-2xl shadow-[8px_8px_0px_#0F172A] overflow-hidden max-h-[85vh] flex flex-col"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Achievements"
      >
        {/* Header */}
        <div className={`p-5 flex items-center justify-between ${isJunior ? "bg-[#FCD34D]/20" : "bg-amber-500/10"}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FCD34D] border-2 border-[#E2E8F0] flex items-center justify-center">
              <Award className="w-5 h-5 text-[#0F172A]" />
            </div>
            <div>
              <h2 className="font-bold text-[#0F172A]" style={headingFont}>
                {isJunior ? "🏅 My Achievements" : "Achievements"}
              </h2>
              <p className="text-xs text-[#64748B]">
                {data?.earned_count || 0} / {data?.total_count || 0} unlocked
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 rounded-lg hover:bg-black/10 text-[#64748B] min-h-[44px] min-w-[44px]" aria-label="Close achievements">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Progress bar */}
        {data && (
          <div className="px-5 py-2 bg-[#f8fafc] border-b border-[#e2e8f0]">
            <div className="flex justify-between text-xs font-bold text-[#64748B] mb-1">
              <span>Progress</span>
              <span>{Math.round((data.earned_count / Math.max(1, data.total_count)) * 100)}%</span>
            </div>
            <div
              className="h-2 bg-[#e2e8f0] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round((data.earned_count / Math.max(1, data.total_count)) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Achievements progress"
            >
              <div
                className="h-full bg-[#FCD34D] rounded-full transition-all"
                style={{ width: `${(data.earned_count / Math.max(1, data.total_count)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Achievements grid */}
        <div className="overflow-y-auto flex-1 p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-[#FCD34D] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {data?.achievements?.map((ach, i) => (
                <motion.div
                  key={ach.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className={`p-4 rounded-xl border-2 text-center transition-all ${
                    ach.earned
                      ? "border-[#FCD34D] bg-[#FCD34D]/10 shadow-[3px_3px_0px_#FCD34D]"
                      : "border-[#e2e8f0] bg-[#f8fafc] opacity-50"
                  }`}
                >
                  <div className="text-3xl mb-2">
                    {ach.earned ? ach.emoji : <Lock className="w-7 h-7 text-[#94A3B8] mx-auto" />}
                  </div>
                  <p className={`text-xs font-bold ${ach.earned ? "text-[#0F172A]" : "text-[#94A3B8]"}`}>
                    {ach.label}
                  </p>
                  <p className="text-[10px] text-[#64748B] mt-1 leading-tight">{ach.desc}</p>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
