import { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { useGradeTheme } from "@/lib/useGradeTheme";
import api from "@/lib/api";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import AICompanion from "@/components/AICompanion";
import EmotionDetector from "@/components/EmotionDetector";
import BackgroundEmotionMonitor from "@/components/BackgroundEmotionMonitor";
import SoundscapePanel from "@/components/SoundscapePanel";
import AITutor from "@/components/AITutor";
import AccessibilityBot from "@/components/AccessibilityBot";
import VirtualTour from "@/components/VirtualTour";
import MoodPicker from "@/components/MoodPicker";
import StudyRoadmap from "@/components/StudyRoadmap";
import VoiceNav from "@/components/VoiceNav";
import VisualAssistant from "@/components/VisualAssistant";
import Leaderboard from "@/components/Leaderboard";
import AchievementsPanel from "@/components/AchievementsPanel";
import { FocusModeToggle, FocusModeOverlay } from "@/components/FocusMode";
import { setHapticIntensity, vibrate } from "@/lib/haptics";
import { toast } from "sonner";
import { speak } from "@/lib/tts";
import ClassInfoBanner from "@/components/ClassInfoBanner";
import AssignmentsList from "@/components/AssignmentsList";
import JoinClassModal from "@/components/JoinClassModal";
import NotificationsDropdown from "@/components/NotificationsDropdown";
import MessageChat from "@/components/MessageChat";
import ClassmatesModal from "@/components/ClassmatesModal";
import { useClassStore } from "@/lib/classStore";
import { useAssignmentStore } from "@/lib/assignmentStore";
import { cacheLessons, getCachedLessons } from "@/lib/offlineDB";
import OfflineIndicator from "@/components/OfflineIndicator";
import {
  Brain, BookOpen, BarChart3, Settings, LogOut, Trophy,
  Zap, ArrowRight, Wind, Bot, Camera, Music,
  Clock, RefreshCw, Sparkles, Map,
  Award, Target, Flame, ChevronDown, Lightbulb
} from "lucide-react";

const AVATARS = {
  owl: "🦉", fox: "🦊", bunny: "🐰", bear: "🐻", cat: "🐱", dog: "🐶",
  panda: "🐼", unicorn: "🦄", dragon: "🐉", dolphin: "🐬", star: "⭐", rocket: "🚀",
};

const SUBJECT_COLORS_JR = {
  mathematics: { bg: "bg-[#FEF3C7]", border: "border-[#D97706]", text: "text-[#92400E]", label: "Math" },
  science:     { bg: "bg-[#CCFBF1]", border: "border-[#0D9488]", text: "text-[#0F766E]", label: "Science" },
  english:     { bg: "bg-[#EDE9FE]", border: "border-[#7C3AED]", text: "text-[#7C3AED]", label: "English 📖" },
  social_studies: { bg: "bg-[#FFF7ED]", border: "border-[#EA580C]", text: "text-[#7C2D12]", label: "Social 🌍" },
  evs:         { bg: "bg-[#CCFBF1]", border: "border-[#0D9488]", text: "text-[#0F766E]", label: "EVS 🌱" },
  computer_science: { bg: "bg-[#EEF2FF]", border: "border-[#4F46E5]", text: "text-[#4F46E5]", label: "CS 💻" },
  information_tech: { bg: "bg-[#EEF2FF]", border: "border-[#4F46E5]", text: "text-[#4F46E5]", label: "IT 🖥️" },
};
const SUBJECT_COLORS_SR = {
  mathematics: { bg: "bg-amber-50", border: "border-amber-300", text: "text-amber-800", label: "Mathematics" },
  science:     { bg: "bg-emerald-50", border: "border-emerald-300", text: "text-emerald-800", label: "Science" },
  english:     { bg: "bg-violet-50", border: "border-violet-300", text: "text-violet-800", label: "English" },
  social_studies: { bg: "bg-orange-50", border: "border-orange-300", text: "text-orange-800", label: "Social Studies" },
  physics:     { bg: "bg-blue-50", border: "border-blue-300", text: "text-blue-800", label: "Physics" },
  chemistry:   { bg: "bg-rose-50", border: "border-rose-300", text: "text-rose-800", label: "Chemistry" },
  biology:     { bg: "bg-green-50", border: "border-green-300", text: "text-green-800", label: "Biology" },
  computer_science: { bg: "bg-cyan-50", border: "border-cyan-300", text: "text-cyan-800", label: "Computer Science" },
  information_tech: { bg: "bg-sky-50", border: "border-sky-300", text: "text-sky-800", label: "Info Tech" },
};

// ─── Junior NavBar ──────────────────────────────────────────────────────────
function JuniorNav({ user, onLogout }) {
  return (
    <nav className="sticky top-0 z-50 bg-white/97 backdrop-blur-md border-b-[2.5px] border-[#1E293B]" data-testid="dashboard-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2" data-testid="dashboard-logo">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center border-2 border-[#1E293B]"
            style={{ background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)" }}>
            <Brain className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-lg font-bold text-[#0F172A]" style={{ fontFamily: "Fredoka, sans-serif" }}>NeuraLearn</span>
          <span className="hidden sm:block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border-2 border-[#1E293B]">
            {user?.grade_level?.replace("class_", "Class ")}
          </span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link to="/knowledge-graph" className="p-1.5 rounded-xl hover:bg-[#EEF2FF] text-[#334155] hover:text-[#4F46E5] transition-colors" data-testid="nav-knowledge-graph" aria-label="Knowledge Graph" title="Knowledge Graph">
            <Map className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link to="/analytics" className="p-1.5 rounded-xl hover:bg-[#EEF2FF] text-[#334155] hover:text-[#4F46E5] transition-colors" data-testid="nav-analytics" aria-label="Analytics" title="Analytics">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </Link>
          <NotificationsDropdown />
          <Link to="/settings" className="p-1.5 rounded-xl hover:bg-[#EEF2FF] text-[#334155] hover:text-[#4F46E5] transition-colors" data-testid="nav-settings" aria-label="Settings" title="Settings">
            <Settings className="w-4 h-4" aria-hidden="true" />
          </Link>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-[#1E293B] bg-white ml-1" aria-label={`Signed in as ${user?.name?.split(" ")[0]}`}>
            <span className="text-base" aria-hidden="true">{AVATARS[user?.avatar] || "🦉"}</span>
            <span className="font-bold text-xs text-[#0F172A] hidden sm:block" aria-hidden="true">{user?.name?.split(" ")[0]}</span>
          </div>
          <button onClick={onLogout} className="p-1.5 rounded-xl hover:bg-[#FFE4E6] text-[#64748B] hover:text-[#E11D48] transition-colors" data-testid="nav-logout" aria-label="Sign out">
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

// ─── Senior NavBar ──────────────────────────────────────────────────────────
function SeniorNav({ user, onLogout }) {
  return (
    <nav className="sticky top-0 z-50 border-b border-[#E2E8F0]" style={{ background: "rgba(248,249,251,0.94)", backdropFilter: "blur(16px)" }} data-testid="dashboard-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-3" data-testid="dashboard-logo">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)" }}>
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-semibold text-[#0F172A]" style={{ fontFamily: "Space Grotesk, sans-serif", letterSpacing: "-0.02em" }}>NeuraLearn</span>
          <span className="hidden sm:block text-xs font-semibold px-2 py-0.5 rounded border border-[#C7D2FE] text-[#4F46E5] bg-[#EEF2FF]">
            {user?.grade_level?.replace("class_", "Class ")}
          </span>
        </Link>
        <div className="flex items-center gap-1">
          {[
            { to: "/knowledge-graph", icon: Map, label: "Knowledge Graph", testid: "nav-knowledge-graph" },
            { to: "/analytics", icon: BarChart3, label: "Analytics", testid: "nav-analytics" },
            { to: "/settings", icon: Settings, label: "Settings", testid: "nav-settings" },
          ].map(({ to, icon: Icon, label, testid }) => (
            <Link key={to} to={to} className="p-2 rounded-lg hover:bg-[#EEF2FF] text-[#64748B] hover:text-[#4F46E5] transition-colors" data-testid={testid} aria-label={label} title={label}>
              <Icon className="w-4 h-4" aria-hidden="true" />
            </Link>
          ))}
          <NotificationsDropdown />
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8F9FB] ml-2" aria-label={`Signed in as ${user?.name?.split(" ")[0]}`}>
            <span className="text-base" aria-hidden="true">{AVATARS[user?.avatar] || "🦉"}</span>
            <span className="text-sm font-medium text-[#0F172A] hidden sm:block" aria-hidden="true">{user?.name?.split(" ")[0]}</span>
          </div>
          <button onClick={onLogout} className="p-2 rounded-lg hover:bg-[#FFE4E6] text-[#64748B] hover:text-[#E11D48] transition-colors ml-1" data-testid="nav-logout" aria-label="Sign out">
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

const ACHIEVEMENT_META = {
  first_lesson:     { emoji: "🎉", label: "First Lesson!" },
  perfect_score:    { emoji: "💯", label: "Perfect Score!" },
  streak_3:         { emoji: "🔥", label: "3-Day Streak" },
  streak_7:         { emoji: "🏆", label: "7-Day Streak" },
  streak_30:        { emoji: "👑", label: "30-Day Streak" },
  speed_learner:    { emoji: "⚡", label: "Speed Learner" },
  knowledge_seeker: { emoji: "📚", label: "Knowledge Seeker" },
  master_mind:      { emoji: "🧠", label: "Master Mind" },
  no_hints:         { emoji: "💡", label: "Independent Thinker" },
  comeback_kid:     { emoji: "💪", label: "Comeback Kid" },
};

function AchievementsCard({ achievements, isJunior, headingFont }) {
  const earned = achievements || [];
  if (earned.length === 0) return (
    <div className="neura-card p-4" data-testid="achievements-empty">
      <div className="flex items-center gap-2 mb-3">
        <Award className="w-5 h-5 text-[#D97706]" />
        <h3 className="font-bold text-[#0F172A]" style={headingFont}>Achievements</h3>
      </div>
      <p className="text-xs text-[#64748B] text-center py-3">
        {isJunior ? "Complete quizzes to earn badges! 🏅" : "Complete lessons to unlock achievements."}
      </p>
    </div>
  );
  return (
    <div className="neura-card p-4" data-testid="achievements-card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#D97706]" />
          <h3 className="font-bold text-[#0F172A]" style={headingFont}>Achievements</h3>
        </div>
        <span className="text-xs font-bold text-[#64748B]">{earned.length} earned</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {earned.map((id) => {
          const meta = ACHIEVEMENT_META[id] || { emoji: "🏅", label: id.replace(/_/g, " ") };
          return (
            <div key={id} title={meta.label}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3C7] border border-[#D97706] text-xs font-bold text-[#92400E]"
            >
              {meta.emoji} {meta.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SubjectGroupCard({ subject, lessons, colors, headingFont, isExpanded, onToggle, isSenior, dueIds }) {
  return (
    <div className={`overflow-hidden ${ isSenior ? "rounded-xl border border-[#E2E8F0] bg-white" : "rounded-2xl border-2 border-[#E2E8F0] bg-white"}`} data-testid={`subject-group-${subject}`}>
      <button
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#F8F9FB] transition-colors"
        onClick={() => onToggle(subject)}
        aria-expanded={isExpanded}
        aria-controls={`subject-panel-${subject}`}
        aria-label={`${colors.label} — ${lessons.length} lesson${lessons.length !== 1 ? 's' : ''}, ${isExpanded ? 'collapse' : 'expand'}`}
        data-testid={`expand-${subject}`}
      >
        <div className="flex items-center gap-3">
          <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
            isSenior
              ? `${colors.bg} ${colors.text} border ${colors.border}`
              : `font-black border-2 border-[#1E293B] ${colors.bg} ${colors.text}`
          }`}>
            {colors.label}
          </span>
          <span className="text-sm text-[#64748B]">
            {lessons.length} lesson{lessons.length !== 1 ? "s" : ""}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
      </button>
      {isExpanded && (
        <div
          id={`subject-panel-${subject}`}
          className="px-4 pb-4 border-t border-[#EEF2FF] pt-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {lessons.map((lesson) => (
              <Link key={lesson.id} to={`/lesson/${lesson.id}`} data-testid={`lesson-card-${lesson.id}`}>
                <div className={`p-3 h-full flex flex-col gap-1 transition-all cursor-pointer relative ${
                  isSenior
                    ? "rounded-lg border border-[#E2E8F0] hover:border-[#4F46E5] hover:shadow-sm bg-[#F8F9FB] hover:bg-white"
                    : "rounded-xl border-2 border-[#E2E8F0] hover:border-[#4F46E5] bg-[#FDFAF5] hover:bg-white"
                }`}>
                  {dueIds?.has(lesson.id) && (
                    <span className="absolute top-2 right-2 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#D97706]">DUE</span>
                  )}
                  <p className={`text-[#0F172A] leading-snug ${ isSenior ? "text-sm font-medium" : "font-bold text-sm"}`} style={headingFont}>
                    {lesson.title}
                  </p>
                  <p className="text-xs text-[#64748B] line-clamp-1 mt-auto">{lesson.quiz?.length || 0} questions</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const {
    lessons, setLessons, setBreathingActive, settings, focusMode,
    tourCompleted, setTourActive, quizCountSinceReport, teacherMessages,
  } = useAppStore();
  const { isJunior, isSenior, headingFont, bodyFont } = useGradeTheme();
  const { enrolledClass, teacher, fetchEnrolledClass, leaveClass } = useClassStore();
  const { assignments, fetchStudentAssignments } = useAssignmentStore();

  // Declare early so hooks below can safely reference them
  const disability = user?.disability_type || "prefer_not_to_say";
  const xp = user?.xp || 0;
  const level = user?.level || 1;
  const streak = user?.streak || 0;
  // Progressive level formula — must match backend xp_to_level()
  // Level n needs: 100 + (n-1)*50 XP. Cumulative XP for level n start = sum(100..100+(n-2)*50)
  const xpForLevel = (lvl) => 100 + (lvl - 1) * 50;
  const xpAtLevelStart = (lvl) => {
    let total = 0;
    for (let i = 1; i < lvl; i++) total += xpForLevel(i);
    return total;
  };
  const currentLevelXp = xp - xpAtLevelStart(level);
  const neededXp = xpForLevel(level);
  const xpProgress = Math.min(Math.round((currentLevelXp / neededXp) * 100), 100);

  const [loading, setLoading] = useState(true);
  const [showCompanion, setShowCompanion] = useState(false);
  const [showEmotion, setShowEmotion] = useState(false);
  const [showSoundscape, setShowSoundscape] = useState(false);
  const [showTutor, setShowTutor] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [dueReviews, setDueReviews] = useState([]);
  const [expandedSubjects, setExpandedSubjects] = useState(new Set());
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatUserId, setChatUserId] = useState(null);
  const [chatUserName, setChatUserName] = useState("");
  const [showClassmates, setShowClassmates] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [recoReason, setRecoReason] = useState([]);
  const [notificationLog, setNotificationLog] = useState([]);

  // Show MoodPicker after every 3 quiz completions
  useEffect(() => {
    if (quizCountSinceReport >= 3 && !showMoodPicker) {
      setShowMoodPicker(true);
    }
  }, [quizCountSinceReport]); // eslint-disable-line react-hooks/exhaustive-deps

  // Listen for XP updates from Focus Mode
  useEffect(() => {
    const handler = (e) => { if (e.detail) updateUser(e.detail); };
    window.addEventListener("neura-xp-update", handler);
    return () => window.removeEventListener("neura-xp-update", handler);
  }, [updateUser]);

  useEffect(() => {
    setHapticIntensity(settings.hapticIntensity || "medium");
  }, [settings.hapticIntensity]);

  useEffect(() => {
    const fetchData = async () => {
      // Try cached lessons first so dashboard shows instantly
      try {
        const cached = await getCachedLessons();
        if (cached.length > 0) setLessons(cached);
      } catch {}
      // Show dashboard immediately (no full-screen spinner)
      setLoading(false);
      // Then fetch fresh data in background
      try {
        const [lessonsRes, reviewsRes] = await Promise.all([
          api.get("/lessons"),
          api.get("/spaced-repetition/due").catch(() => ({ data: { due_reviews: [] } })),
        ]);
        const fetchedLessons = lessonsRes.data.lessons || [];
        setLessons(fetchedLessons);
        setDueReviews(reviewsRes.data.due_reviews || []);
        if (fetchedLessons.length > 0) cacheLessons(fetchedLessons).catch(() => {});
        fetchEnrolledClass().catch(() => {});
        fetchStudentAssignments().catch(() => {});
        api.get("/recommendations").then(r => {
          setRecommendations(r.data.recommendations || []);
          setRecoReason(r.data.based_on_weak || []);
        }).catch(() => {});
      } catch {
        // Network failed — already showing cached, just notify
        const cached = await getCachedLessons().catch(() => []);
        if (cached.length > 0) {
          setLessons(cached);
          toast("📶 Offline — showing cached lessons", { duration: 3000 });
        }
      }
    };
    fetchData();
  }, [setLessons, fetchEnrolledClass, fetchStudentAssignments]);

  // Auto-launch tour after onboarding OR for first-time users
  useEffect(() => {
    if (loading) return;
    const launchNow = sessionStorage.getItem("neuralearn_launch_tour");
    if (launchNow) {
      sessionStorage.removeItem("neuralearn_launch_tour");
      setTimeout(() => setTourActive(true), 1200);
    } else if (!tourCompleted && !localStorage.getItem("neuralearn_tour_done")) {
      setTimeout(() => setTourActive(true), 1500);
    }
  }, [loading, tourCompleted, setTourActive]);

  // Student heartbeat for live classroom — sends emotion state
  useEffect(() => {
    if (!user || user.role !== "student") return;
    const sendHeartbeat = () => {
      const emotionState = useAppStore.getState().emotionState || "neutral";
      api.post("/student/heartbeat", { emotion_state: emotionState }).catch(() => {});
    };
    const interval = setInterval(sendHeartbeat, 60000);
    sendHeartbeat();
    return () => clearInterval(interval);
  }, [user]);

  // Audio-first greeting for visual disability
  useEffect(() => {
    if (loading || disability !== "visual") return;
    const hasGreeted = sessionStorage.getItem("neuralearn_greeted");
    if (!hasGreeted) {
      const greeting = `Welcome back, ${user?.name?.split(" ")[0]}. I've activated your audio-first experience. What would you like to do? You can say: Continue lesson, Explain topic, Start quiz, or Ask a question.`;
      speak(greeting);
      sessionStorage.setItem("neuralearn_greeted", "1");
    }
  }, [loading, disability, user?.name]);

  // L3: replay greeting on demand for visual users
  const replayGreeting = useCallback(() => {
    const greeting = `Welcome back, ${user?.name?.split(" ")[0]}. You are on the dashboard. Your XP is ${xp}. Your streak is ${streak} days. Say a voice command or press Tab to navigate.`;
    speak(greeting);
  }, [user?.name, xp, streak]);

  // Refresh recommendations when user profile changes (after quiz)
  useEffect(() => {
    if (!user?.learning_profile) return;
    api.get("/recommendations").then(r => {
      setRecommendations(r.data.recommendations || []);
      setRecoReason(r.data.based_on_weak || []);
    }).catch(() => {});
  }, [user?.learning_profile?.weak_subjects?.join(","), user?.learning_profile?.content_complexity]); // eslint-disable-line

  // Teacher message toasts — show each message only once
  // Also persist to notificationLog for hearing users (M4)
  const shownMsgIds = useRef(new Set());
  useEffect(() => {
    if (!teacherMessages.length) return;
    teacherMessages.forEach((msg) => {
      const id = msg.id || msg.text;
      if (!shownMsgIds.current.has(id)) {
        shownMsgIds.current.add(id);
        toast(msg.text || "New message from your teacher", {
          description: msg.from ? `From: ${msg.from}` : undefined,
          duration: 6000,
        });
        // Persist to log so hearing users can review missed notifications
        setNotificationLog(prev => [
          { id, text: msg.text || "New message from your teacher", from: msg.from, time: new Date().toLocaleTimeString() },
          ...prev.slice(0, 19), // keep last 20
        ]);
      }
    });
  }, [teacherMessages]);

  const handleLogout = async () => {
    // Clear all local state before navigating
    sessionStorage.clear();
    localStorage.removeItem("access_token");
    await logout();
    toast.success("You've been signed out. See you soon! 👋", { duration: 3000 });
    navigate("/", { replace: true });
  };
  const handleMoodClose = useCallback((mood, mismatch) => {
    setShowMoodPicker(false);
    useAppStore.getState().resetQuizCount();
    if (mismatch && mood) {
      toast(
        isJunior
          ? `Neura noticed a mood mismatch! Taking a break might help 💙`
          : `Mood mismatch detected. Self-report: ${mood?.label}. Adjusting pacing.`,
        { duration: 5000 }
      );
    }
  }, [isJunior]);

  const subjectColors = isJunior ? SUBJECT_COLORS_JR : SUBJECT_COLORS_SR;
  
  // Safety check for lessons being an array
  const safeLessons = Array.isArray(lessons) ? lessons : [];

  const dashboardContainerClass = [
    "min-h-screen",
    disability === "visual" ? "disability-visual" : "",
    disability === "dyslexia" ? "disability-dyslexia" : "",
    isJunior ? "bg-[#FDFAF5]" : "bg-[#F8F9FB]"
  ].filter(Boolean).join(" ");

  if (loading) {
    return (
      <div className={`min-h-screen flex flex-col ${isJunior ? "bg-[#FDFAF5]" : "bg-[#F8F9FB]"}`}>
        {isJunior ? <JuniorNav user={user} onLogout={handleLogout} /> : <SeniorNav user={user} onLogout={handleLogout} />}
        <div className="flex-1 flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-t-transparent rounded-full animate-spin border-[#4F46E5]" />
        </div>
      </div>
    );
  }  return (
    <div className={dashboardContainerClass} data-testid="dashboard-page">
      {isJunior ? <JuniorNav user={user} onLogout={handleLogout} /> : <SeniorNav user={user} onLogout={handleLogout} />}

      <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-10">

        {/* ── Disability Mode Banner ─────────────────────────────────── */}
        {disability && disability !== "prefer_not_to_say" && (
          <div className="mb-4 rounded-2xl px-4 py-3 border-2 flex items-center gap-3"
            role="status"
            aria-label={`${disability.replace(/_/g, " ")} accessibility mode active`}
            style={{
              background: disability === "visual"    ? "#EEF2FF" :
                          disability === "hearing"   ? "#CCFBF1" :
                          disability === "motor"     ? "#FEF3C7" :
                          disability === "cognitive" ? "#EDE9FE" :
                          disability === "speech"    ? "#FFE4E6" :
                          disability === "multiple"  ? "#EEF2FF" : "#F8F9FB",
              borderColor: disability === "visual"    ? "#4F46E5" :
                           disability === "hearing"   ? "#0D9488" :
                           disability === "motor"     ? "#D97706" :
                           disability === "cognitive" ? "#7C3AED" :
                           disability === "speech"    ? "#E11D48" :
                           disability === "multiple"  ? "#4F46E5" : "#E2E8F0",
            }}>
            <span className="text-xl" aria-hidden="true">
              {disability === "visual" ? "👁️" : disability === "hearing" ? "👂" : disability === "motor" ? "🖐️" : disability === "cognitive" ? "🧠" : disability === "speech" ? "💬" : disability === "multiple" ? "♿" : "♿"}
            </span>
            <div className="flex-1">
              <p className="font-bold text-sm capitalize text-[#0F172A]">
                {disability.replace(/_/g, " ")} Mode Active
              </p>
              <p className="text-xs text-[#334155]">
                {disability === "visual"    ? "Auto read-aloud on. Use R to read, voice commands enabled." :
                 disability === "hearing"   ? "Visual-only mode. No audio required. Icons guide each step." :
                 disability === "motor"     ? "Large tap targets active. Press 1-4 to answer quiz questions." :
                 disability === "cognitive" ? "Bite-sized steps mode. One concept at a time with hints." :
                 disability === "speech"    ? "Text-only mode. No speaking required." :
                 disability === "multiple"  ? "Combined mode: dyslexia font + large targets + visual captions + step-by-step." :
                 disability === "dyslexia"  ? "OpenDyslexic font active. Keywords highlighted. Read-aloud available." :
                 "Adaptive mode active."}
              </p>
            </div>
          </div>
        )}

        {/* Persistent Notification Log for hearing users (M4)
            Auto-dismiss toasts are inaccessible for hearing-impaired students.
            This panel shows the last 20 notifications persistently. */}
        {disability === "hearing" && notificationLog.length > 0 && (
          <div className="mb-4 rounded-2xl border-2 border-[#0D9488] bg-[#CCFBF1] p-4" role="log" aria-label="Notification history" aria-live="polite">
            <p className="font-bold text-sm text-[#0F766E] mb-2">📋 Notifications</p>
            <ul className="space-y-1.5 max-h-32 overflow-y-auto">
              {notificationLog.map(n => (
                <li key={n.id} className="text-xs text-[#0F172A] flex items-start gap-2">
                  <span className="text-[#0D9488] shrink-0">●</span>
                  <span><span className="font-semibold">{n.from ? `${n.from}: ` : ""}</span>{n.text} <span className="text-[#64748B]">({n.time})</span></span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Class Info Banner */}
        <ClassInfoBanner
          enrolledClass={enrolledClass} teacher={teacher}
          onJoinClick={() => setShowJoinModal(true)}
          onLeave={async () => {
            if (!window.confirm("Leave this class? You can re-join with the class code.")) return;
            await leaveClass();
            toast.success("Left class successfully.");
          }}
          onMessageTeacher={(id, name) => { setChatUserId(id); setChatUserName(name); setShowChat(true); }}
          onViewClassmates={() => setShowClassmates(true)}
        />

        {/* ── Welcome Card ──────────────────────────────────────────── */}
        <div data-testid="welcome-card" className={`mb-5 overflow-hidden ${
          isSenior ? "rounded-xl border border-[#E2E8F0]" : "rounded-2xl border-2 border-[#1E293B]"
        }`} style={{
          boxShadow: isSenior ? "0 2px 10px rgba(15,23,42,0.06)" : "4px 4px 0px #1E293B",
          background: isSenior
            ? "linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 55%, #CCFBF1 100%)"
            : "linear-gradient(135deg, #FEF3C7 0%, #FFFFFF 55%, #EEF2FF 100%)"
        }}>
          <div className="p-6 flex flex-col sm:flex-row items-center gap-5">
            <div className="relative shrink-0">
              <div className={`flex items-center justify-center text-4xl border-2 ${
                isSenior ? "w-14 h-14 rounded-xl border-[#E2E8F0]" : "w-20 h-20 rounded-2xl border-[#1E293B]"
              }`} style={{ background: "linear-gradient(135deg, #4F46E5 0%, #0D9488 100%)", boxShadow: "0 4px 12px rgba(79,70,229,0.25)" }}>
                {AVATARS[user?.avatar] || "🦉"}
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#0D9488] text-white border-2 border-white flex items-center justify-center text-[10px]">✓</span>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h1 className={`text-[#0F172A] mb-1 ${ isSenior ? "text-lg font-semibold" : "text-xl font-black"}`} style={headingFont}>
                {isSenior ? `Welcome back, ${user?.name?.split(" ")[0] || "there"}` : `Hey ${user?.name?.split(" ")[0] || "Superstar"}! 🌟`}
              </h1>
              <p className="text-sm text-[#64748B] mb-3">
                {isJunior ? "Ready for today's learning adventure? 🚀" : "Your personalised learning session awaits."}
              </p>
              <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                {isSenior ? (
                  <>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded border border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]">{user?.learning_profile?.learning_style || "Visual"} learner</span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-slate-700">{user?.disability_type?.replace(/_/g, " ") || "Standard"} mode</span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded border border-teal-200 bg-teal-50 text-teal-800">{user?.learning_profile?.content_complexity || "Medium"} complexity</span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full border-2 border-[#1E293B] bg-[#4F46E5] text-white uppercase tracking-wide">{user?.learning_profile?.learning_style || "Visual"} Learner</span>
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full border-2 border-[#1E293B] bg-[#E11D48] text-white uppercase tracking-wide">{user?.disability_type?.replace(/_/g, " ") || "Standard"} Mode</span>
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full border-2 border-[#1E293B] bg-[#0D9488] text-white uppercase tracking-wide">{user?.learning_profile?.content_complexity || "Medium"} Level</span>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {disability === "visual" && (
                <button onClick={replayGreeting}
                  className={`inline-flex flex-col items-center gap-1 font-bold text-[#0F172A] transition-all ${
                    isSenior ? "px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#EEF2FF] text-sm" : "px-5 py-3 rounded-2xl border-2 border-[#1E293B] bg-white hover:bg-[#EEF2FF]"
                  }`}
                  style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}
                  aria-label="Replay welcome greeting"
                  data-testid="replay-greeting-btn"
                >
                  <span className="text-lg" aria-hidden="true">🔊</span>
                  <span className="text-xs">Replay</span>
                </button>
              )}
              <button onClick={() => setBreathingActive(true)}
                className={`shrink-0 inline-flex flex-col items-center gap-1 font-bold text-[#0F172A] transition-all ${
                  isSenior ? "px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#EEF2FF] text-sm" : "px-5 py-3 rounded-2xl border-2 border-[#1E293B] bg-white hover:bg-[#EEF2FF]"
                }`} style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }} data-testid="breathing-btn">
                <Wind className="w-5 h-5 text-[#4F46E5]" aria-hidden="true" />
                <span className="text-xs">Breathe</span>
              </button>
            </div>
          </div>
          <div className="h-1 w-full" style={{ background: "linear-gradient(90deg, #4F46E5, #0D9488, #D97706, #E11D48)" }} />
        </div>

        {/* ── Stats Grid ───────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5" data-testid="stats-grid" role="region" aria-label="Learning statistics">
          {[
            { icon: Zap,    label: "XP",      value: xp,                color: "text-[#4F46E5]", bg: "bg-[#EEF2FF]", border: "border-[#C7D2FE]" },
            { icon: Flame,  label: "Streak",  value: `${streak}d`,      color: "text-[#E11D48]", bg: "bg-[#FFE4E6]", border: "border-[#FECDD3]" },
            { icon: Trophy, label: "Level",   value: level,             color: "text-[#D97706]", bg: "bg-[#FEF3C7]", border: "border-[#FDE68A]" },
            { icon: Target, label: "Reviews", value: dueReviews.length, color: "text-[#0D9488]", bg: "bg-[#CCFBF1]", border: "border-[#99F6E4]" },
          ].map((stat) => (
            <div key={stat.label} className={`p-4 flex flex-col gap-1.5 ${
              isSenior
                ? `rounded-xl border ${stat.border} ${stat.bg}`
                : `neura-card bg-white`
            }`} aria-label={`${stat.label}: ${stat.value}`}>
              <stat.icon className={`w-5 h-5 ${stat.color}`} aria-hidden="true" />
              <p className={`text-2xl font-bold ${stat.color}`} style={headingFont} aria-hidden="true">{stat.value}</p>
              <p className={`text-xs uppercase tracking-wider ${ isSenior ? "text-[#64748B] font-semibold" : "text-[#64748B] font-bold"}`} aria-hidden="true">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* ── XP Progress ───────────────────────────────────────────── */}
        <div className={`mb-5 p-5 ${
          isSenior ? "rounded-xl border border-[#E2E8F0] bg-white" : "rounded-2xl border-2 border-[#1E293B] bg-white"
        }`} style={{ boxShadow: isSenior ? "0 1px 4px rgba(0,0,0,0.04)" : "3px 3px 0px #1E293B" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`flex items-center justify-center ${ isSenior ? "w-7 h-7 rounded-md bg-[#FEF3C7] border border-[#FDE68A]" : "w-8 h-8 rounded-lg bg-[#FEF3C7] border-2 border-[#1E293B]"}`}>
                <Zap className="w-4 h-4 text-[#D97706]" />
              </div>
              <span className={`${ isSenior ? "text-sm font-semibold text-[#334155]" : "text-base font-black text-[#0F172A]"}`}>Level {level} Progress</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-base text-[#4F46E5]">{currentLevelXp}</span>
              <span className="text-sm text-[#64748B]">/ {neededXp} XP</span>
              {xpProgress >= 80 && <span aria-hidden="true">🔥</span>}
            </div>
          </div>
          <div
            className={`w-full rounded-full overflow-hidden bg-[#F1F5F9] ${ isSenior ? "h-2.5" : "h-4 border border-[#E2E8F0]"}`}
            role="progressbar"
            aria-valuenow={xpProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Level ${level} progress: ${currentLevelXp} of ${neededXp} XP`}
          >
            <div className="h-full rounded-full transition-all duration-700" style={{
              width: `${xpProgress}%`,
              background: xpProgress >= 80
                ? "linear-gradient(90deg, #D97706, #E11D48)"
                : xpProgress >= 50
                ? "linear-gradient(90deg, #4F46E5, #0D9488)"
                : "linear-gradient(90deg, #4F46E5, #7C3AED)",
              minWidth: xpProgress > 0 ? "0.5rem" : "0",
            }} />
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-xs text-[#64748B]">Lvl {level}</span>
            <span className="text-xs text-[#64748B]">Lvl {level + 1}</span>
          </div>
        </div>

        {/* ── AI Tools Row ───────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-2 mb-5">
          {[
            { label: "Neura",      icon: Sparkles, active: false, onClick: () => setShowCompanion(true),  testid: "companion-toggle-btn", hide: false },
            { label: "AI Tutor",   icon: Bot,      active: false, onClick: () => setShowTutor(true),     testid: "tutor-toggle-btn",     hide: false },
            { label: "Mood Cam",   icon: Camera,   active: false, onClick: () => setShowEmotion(true),   testid: "emotion-toggle-btn",   hide: user?.role !== "student" },
            { label: "Sounds",     icon: Music,    active: false, onClick: () => setShowSoundscape(true), testid: "soundscape-toggle-btn", hide: disability === "hearing" || disability === "cognitive" },
            { label: "Roadmap",    icon: Map,      active: false, onClick: () => setShowRoadmap(true),   testid: "roadmap-toggle-btn",   hide: false },
            { label: isJunior ? "Ranks" : "Leaderboard",   icon: Trophy, active: false, onClick: () => setShowLeaderboard(true),  testid: "leaderboard-btn",  hide: disability === "cognitive" },
            { label: isJunior ? "Badges" : "Achievements", icon: Award,  active: false, onClick: () => setShowAchievements(true), testid: "achievements-btn", hide: false },
          ].filter(t => !t.hide).map(({ label, icon: Icon, active, onClick, testid }) => (
            <button key={label} onClick={onClick} data-testid={testid}
              aria-pressed={active}
              aria-label={`${label}${active ? ' (active, click to close)' : ''}`}
              className={`inline-flex items-center gap-2 text-sm font-medium h-10 px-4 transition-all ${
                isSenior
                  ? active
                    ? "rounded-lg border border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm"
                    : "rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#4F46E5] hover:text-[#4F46E5]"
                  : active
                    ? "rounded-full border-2 border-[#1E293B] bg-[#4F46E5] text-white font-semibold shadow-[2px_2px_0px_#1E293B]"
                    : "rounded-full border-2 border-[#1E293B] bg-white text-[#334155] hover:bg-[#EEF2FF] hover:text-[#4F46E5] font-semibold"
              }`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
          <FocusModeToggle />
        </div>

        {/* ── Two-column layout: main left, sidebar right ──────────────── */}
        <div className="flex flex-col lg:flex-row gap-6 lg:items-start">

          {/* ── LEFT ──────────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            {/* Spaced Review Alert */}
            {dueReviews.length > 0 && (
              <div className={`p-4 ${
                isSenior
                  ? "rounded-xl border border-amber-200 bg-[#FEF3C7]"
                  : "rounded-2xl border-2 border-[#1E293B] bg-[#FEF3C7] shadow-[3px_3px_0px_#1E293B]"
              }`}>
                <div className="flex items-center gap-3 mb-2">
                  <RefreshCw className="w-5 h-5 text-[#92400E] shrink-0" />
                  <p className="font-bold text-base text-[#92400E] flex-1">
                    {isSenior ? `${dueReviews.length} lesson${dueReviews.length > 1 ? "s" : ""} due for review` : `🔁 ${dueReviews.length} ready for review!`}
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  {dueReviews.slice(0, 3).map((r, i) => (
                    <div key={r.lesson_id || i} className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#92400E] truncate">{r.lesson?.title || r.lesson_id}</p>
                        <p className="text-[11px] text-[#b45309]">
                          Last score: {r.last_score ?? "—"}% · Interval: {r.interval ?? 1}d · Rep #{r.repetitions ?? 0}
                        </p>
                      </div>
                      {r.lesson_id && (
                        <Link to={`/lesson/${r.lesson_id}`}>
                          <button className={`text-xs font-bold h-8 px-3 shrink-0 ${
                            isSenior
                              ? "rounded-lg border border-[#D97706] bg-white text-[#92400E] hover:bg-amber-50 transition-colors"
                              : "rounded-full bg-[#D97706] text-white border-2 border-[#1E293B] font-bold"
                          }`}>Review →</button>
                        </Link>
                      )}
                    </div>
                  ))}
                  {dueReviews.length > 3 && (
                    <p className="text-[11px] text-[#b45309] font-semibold">+{dueReviews.length - 3} more due</p>
                  )}
                </div>
              </div>
            )}

            {/* Assignments */}
            <AssignmentsList />

            {/* Lessons Section */}
            <div data-testid="lessons-section" className={`rounded-2xl p-4 ${
              isSenior ? "bg-white border border-[#E2E8F0]" : "bg-white border border-[#E2E8F0] neura-card"
            }`}>
              <h2 className={`mb-4 ${isSenior ? "text-base font-semibold text-[#0F172A] tracking-tight" : "font-bold text-lg text-[#0F172A]"}`} style={headingFont}>
                {isSenior ? "Your Subjects" : "📚 Your Subjects"}
              </h2>
              {safeLessons.length === 0 ? (
                <div className="p-10 text-center">
                  {loading ? (
                    /* Skeleton loader — shows while lessons fetch in background */
                    <div className="space-y-3 animate-pulse">
                      {[1,2,3].map(i => (
                        <div key={i} className="h-14 rounded-xl bg-[#F1F5F9]" />
                      ))}
                      <p className="text-xs text-[#94A3B8] pt-2">Loading your lessons…</p>
                    </div>
                  ) : (
                    <>
                      <BookOpen className="w-10 h-10 text-[#64748B] mx-auto mb-2" />
                      <p className="text-base text-[#64748B]">No lessons yet! Check back soon 🌟</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {Object.entries(
                    safeLessons.reduce((acc, lesson) => {
                      const subject = lesson.subject || "Other";
                      if (!acc[subject]) acc[subject] = [];
                      acc[subject].push(lesson);
                      return acc;
                    }, {})
                  ).map(([subject, subjectLessons]) => {
                    const sc = subjectColors[subject] || { bg: "bg-[#EEF2FF]", border: "border-[#E2E8F0]", text: "text-[#334155]", label: subject };
                    const dueIds = new Set(dueReviews.map(r => r.lesson_id));
                    return (
                      <SubjectGroupCard
                        key={subject}
                        subject={subject}
                        lessons={subjectLessons}
                        colors={sc}
                        headingFont={headingFont}
                        isExpanded={expandedSubjects.has(subject)}
                        onToggle={(s) => setExpandedSubjects(prev => {
                          const next = new Set(prev);
                          next.has(s) ? next.delete(s) : next.add(s);
                          return next;
                        })}
                        isSenior={isSenior}
                        dueIds={dueIds}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT SIDEBAR ──────────────────────────────────────────── */}
          <div className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-4 lg:self-start lg:sticky lg:top-20">

            {/* Recommendations */}
            {recommendations.length > 0 && (
              <div className={`p-4 ${
                isSenior
                  ? "rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70"
                  : "neura-card bg-[#EDE9FE]/60 border-2 border-[#7C3AED]"
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  <Lightbulb className={`w-4 h-4 ${isSenior ? "text-[#4F46E5]" : "text-[#7C3AED]"}`} />
                  <p className={`font-semibold text-sm ${isSenior ? "text-[#4F46E5]" : "font-bold text-base text-[#7C3AED]"}`}>
                    {isJunior ? "✨ Neura suggests!" : "Recommended for you"}
                  </p>
                </div>
                {recoReason.length > 0 && (
                  <p className="text-[11px] text-[#64748B] mb-3 leading-relaxed">
                    🧬 Based on your Learning Twin: weak in{" "}
                    <span className="font-semibold text-[#E11D48]">
                      {recoReason.map(s => s.replace(/_/g, " ")).join(", ")}
                    </span>
                  </p>
                )}
                {recoReason.length === 0 && (
                  <p className="text-[11px] text-[#64748B] mb-3">
                    {isJunior ? "🌟 Lessons you haven't tried yet!" : "Unattempted lessons for your grade"}
                  </p>
                )}
                <div className="flex flex-col gap-2">
                  {recommendations.slice(0, 3).map(r => (
                    <Link key={r.id} to={`/lesson/${r.id}`}
                      className={`text-sm px-3 py-2 block transition-all ${
                        isSenior
                          ? "rounded-lg border border-[#C7D2FE] bg-white text-[#4F46E5] font-medium hover:border-[#4F46E5] hover:shadow-sm"
                          : "font-bold rounded-xl border-2 bg-white border-[#7C3AED]/40 text-[#7C3AED] hover:shadow-sm"
                      }`}>
                      <span className="block">{isSenior ? r.title : `📚 ${r.title}`}</span>
                      {r.subject && (
                        <span className="text-[11px] font-normal mt-0.5 block text-[#64748B]">
                          {r.subject.replace(/_/g, " ")}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* DNA Card */}
            {user?.learning_profile && (
              <div data-testid="dna-card" className={`p-4 ${
                isSenior
                  ? "rounded-xl border border-[#E2E8F0] bg-white"
                  : "neura-card border-2 border-[#7C3AED]/40"
              }`}
                style={isSenior ? {} : { background: "linear-gradient(135deg, #EDE9FE 0%, #CCFBF1 100%)" }}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-base" aria-hidden="true">🧬</span>
                  <p className={`font-semibold text-sm ${ isSenior ? "text-[#0F172A]" : "font-bold text-[#7C3AED]"}`} style={headingFont}>Learning Twin DNA</p>
                  <span className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full animate-pulse" style={{ background: "#CCFBF1", color: "#0F766E", border: "1px solid #0D9488" }}>● LIVE</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Style",      value: user.learning_profile.learning_style || "visual",               bg: isSenior ? "bg-slate-50"     : "bg-violet-50",  border: isSenior ? "border-slate-200"     : "border-violet-200",  text: isSenior ? "text-slate-800"     : "text-violet-900" },
                    { label: "Accuracy",   value: `${Math.round(user.learning_profile.avg_quiz_accuracy || 0)}%`, bg: "bg-teal-50",    border: "border-teal-200",    text: "text-teal-900" },
                    { label: "Complexity", value: user.learning_profile.content_complexity || "medium",           bg: "bg-amber-50",   border: "border-amber-200",   text: "text-amber-900" },
                    { label: "Confidence", value: user.learning_profile.confidence_level || "medium",             bg: "bg-sky-50",     border: "border-sky-200",     text: "text-sky-900" },
                  ].map(stat => (
                    <div key={stat.label} className={`rounded-lg p-3 text-center border ${stat.bg} ${stat.border}`}>
                      <p className={`font-bold text-sm capitalize ${stat.text}`}>{stat.value}</p>
                      <p className="text-[10px] uppercase tracking-wider mt-0.5 text-[#64748B]">{stat.label}</p>
                    </div>
                  ))}
                </div>
                <div className={`mt-3 px-3 py-2 rounded-lg text-xs ${
                  isSenior
                    ? "bg-[#F8F9FB] border border-[#E2E8F0] text-[#334155]"
                    : "border border-[#7C3AED]/25 text-[#334155]"
                }`} style={isSenior ? {} : { background: "rgba(255,255,255,0.7)" }}>
                  🤖 <span className={`font-semibold ${ isSenior ? "text-[#4F46E5]" : "text-[#7C3AED]"}`}>Adapting:</span>{" "}
                  {(() => {
                    const lp = user.learning_profile;
                    const complexity = lp.content_complexity || "medium";
                    const style = lp.learning_style || "visual";
                    const acc = Math.round(lp.avg_quiz_accuracy || 0);
                    if (acc === 0) return "Complete your first quiz to start personalising.";
                    if (complexity === "high") return `Excelling at ${acc}% — advanced content unlocked.`;
                    if (complexity === "low") return `Step-by-step mode active to build confidence.`;
                    if (style === "audio") return `Audio-first layout active.`;
                    if (style === "interactive") return `Interactive challenges enabled.`;
                    return `${style} layout at ${complexity} complexity — from ${acc}% accuracy.`;
                  })()}
                </div>
              </div>
            )}

            {/* Achievements mini */}
            <AchievementsCard achievements={user?.achievements} isJunior={isJunior} headingFont={headingFont} />

            {/* Offline Indicator */}
            <OfflineIndicator />
          </div>
        </div>
      </main>

      {/* ── Focus Mode Overlay ─────────────────────────────────────────────── */}
      <FocusModeOverlay />

      {/* ── Floating Panels — all open as centered modal overlays ──────────── */}
      {showCompanion && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" onClick={() => setShowCompanion(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-sm">
            <AICompanion onClose={() => setShowCompanion(false)} />
          </div>
        </div>
      )}
      {showTutor && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" onClick={() => setShowTutor(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-sm">
            <AITutor onClose={() => setShowTutor(false)} />
          </div>
        </div>
      )}
      {showRoadmap && <StudyRoadmap onClose={() => setShowRoadmap(false)} userGrade={user?.grade_level} />}
      {showEmotion && user?.role === "student" && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" onClick={() => setShowEmotion(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-sm">
            <EmotionDetector onClose={() => setShowEmotion(false)} />
          </div>
        </div>
      )}
      {showSoundscape && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" onClick={() => setShowSoundscape(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-sm">
            <SoundscapePanel onClose={() => setShowSoundscape(false)} />
          </div>
        </div>
      )}
      {showLeaderboard  && <Leaderboard onClose={() => setShowLeaderboard(false)} />}
      {showAchievements && <AchievementsPanel onClose={() => setShowAchievements(false)} />}

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showMoodPicker && <MoodPicker onClose={handleMoodClose} />}
      {showJoinModal  && <JoinClassModal onClose={() => setShowJoinModal(false)} onJoined={() => { setShowJoinModal(false); fetchEnrolledClass(); }} />}
      {showClassmates && enrolledClass && (
        <ClassmatesModal enrolledClass={enrolledClass} onClose={() => setShowClassmates(false)} />
      )}
      {showChat && chatUserId && (
        <MessageChat
          toUserId={chatUserId}
          toUserName={chatUserName}
          onClose={() => { setShowChat(false); setChatUserId(null); setChatUserName(""); }}
        />
      )}

      {/* ── Always-on utilities ────────────────────────────────────────────── */}
      {/* Visual impairment: full conversational assistant (replaces VoiceNav) */}
      {disability === "visual" ? (
        <VisualAssistant onCommand={(action) => {
          if (action === "open_tutor") setShowTutor(true);
          else if (action === "open_companion") setShowCompanion(true);
          else if (action === "open_roadmap") setShowRoadmap(true);
        }} />
      ) : (
        /* Other disabilities that benefit from VoiceNav */
        disability !== "hearing" && disability !== "speech" && (
          <VoiceNav disability={disability} onCommand={(action) => {
            if (action === "open_tutor") setShowTutor(true);
            else if (action === "open_companion") setShowCompanion(true);
          }} />
        )
      )}
      <VirtualTour disability={disability} />
      <AccessibilityBot disability={disability} />

      {/* ── Background emotion monitor — all students, invisible ───────────── */}
      {user?.role === "student" && (
        <BackgroundEmotionMonitor />
      )}
    </div>
  );
}
