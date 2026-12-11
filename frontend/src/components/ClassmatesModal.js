import { useEffect, useState } from "react";
import { X, Users, GraduationCap } from "lucide-react";
import api from "@/lib/api";
import { useGradeTheme } from "@/lib/useGradeTheme";

const AVATARS = {
  owl:"🦉", fox:"🦊", bunny:"🐰", bear:"🐻", cat:"🐱", dog:"🐶",
  panda:"🐼", unicorn:"🦄", dragon:"🐉", dolphin:"🐬", star:"⭐", rocket:"🚀",
};

export default function ClassmatesModal({ enrolledClass, onClose }) {
  const { isJunior, headingFont } = useGradeTheme();
  const [students, setStudents] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    if (!enrolledClass?.id) { setLoading(false); return; }
    api.get(`/enroll/class/${enrolledClass.id}/students`)
      .then(r => setStudents(r.data.students || []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [enrolledClass?.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md bg-white rounded-2xl overflow-hidden ${
          isJunior ? "border-[3px] border-[#1E293B] shadow-[6px_6px_0px_#1E293B]" : "border border-[#E2E8F0] shadow-xl"
        }`}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Classmates"
      >
        {/* Header */}
        <div className={`px-5 py-4 flex items-center justify-between ${isJunior ? "bg-[#4F46E5]" : "bg-[#4F46E5]"}`}>
          <div className="flex items-center gap-2 text-white">
            <Users className="w-5 h-5" />
            <h2 className="font-bold text-base" style={isJunior ? { fontFamily: "Fredoka, sans-serif" } : {}}>
              {isJunior ? "Your Classmates 👥" : "Classmates"}
            </h2>
            {students.length > 0 && (
              <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-semibold">
                {students.length}
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Class info strip */}
        {enrolledClass && (
          <div className="px-5 py-2.5 bg-[#EEF2FF] border-b border-[#C7D2FE] flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#4F46E5]" />
            <span className="text-sm font-semibold text-[#4F46E5]">
              {enrolledClass.className || "My Class"}
            </span>
            {enrolledClass.grade && (
              <span className="text-xs text-[#64748B] ml-1">· Grade {enrolledClass.grade}</span>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-5 max-h-[60vh] overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="w-8 h-8 border-4 border-[#4F46E5] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-10">
              <Users className="w-10 h-10 text-[#94A3B8] mx-auto mb-2" />
              <p className="text-sm text-[#64748B]">
                {isJunior ? "No classmates yet! 🎓" : "No students in this class yet."}
              </p>
            </div>
          ) : (
            <ul className="space-y-2" role="list" aria-label="Classmate list">
              {students.map((s, i) => (
                <li
                  key={s.id || i}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${
                    isJunior
                      ? "border-2 border-[#E2E8F0] hover:border-[#4F46E5] bg-[#FDFAF5]"
                      : "border border-[#E2E8F0] hover:border-[#C7D2FE] bg-[#F8F9FB]"
                  }`}
                >
                  {/* Avatar */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                    isJunior ? "border-2 border-[#1E293B]" : "border border-[#E2E8F0]"
                  }`}
                    style={{ background: "linear-gradient(135deg, #EEF2FF, #DDD6FE)" }}
                  >
                    {AVATARS[s.avatar] || "🦉"}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#0F172A] truncate">{s.name || "Student"}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {s.grade_level && (
                        <span className="text-[10px] text-[#64748B]">
                          {s.grade_level.replace("class_", "Class ")}
                        </span>
                      )}
                      {s.xp > 0 && (
                        <span className="text-[10px] font-bold text-[#4F46E5]">
                          ⚡ {s.xp} XP
                        </span>
                      )}
                      {s.streak > 0 && (
                        <span className="text-[10px] font-bold text-[#E11D48]">
                          🔥 {s.streak}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Level badge */}
                  {s.level > 0 && (
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg shrink-0 ${
                      isJunior ? "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]" : "bg-[#F1F5F9] text-[#64748B]"
                    }`}>
                      Lvl {s.level}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#E2E8F0] flex justify-end">
          <button
            onClick={onClose}
            className={`px-5 py-2 rounded-xl font-bold text-sm ${
              isJunior
                ? "bg-[#4F46E5] text-white border-2 border-[#1E293B] shadow-[2px_2px_0px_#1E293B]"
                : "bg-[#4F46E5] text-white"
            }`}
          >
            {isJunior ? "Done! ✅" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
