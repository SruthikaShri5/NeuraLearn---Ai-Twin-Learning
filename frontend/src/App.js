import "@/App.css";
import "@/disability-transforms.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { useAppStore, getGradeGroup } from "@/lib/store";
import { updateFavicon } from "@/lib/dynamicFavicon";
import { getAdaptiveRate } from "@/lib/tts";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import SignupPage from "@/pages/SignupPage";
import OnboardingPage from "@/pages/OnboardingPage";
import DashboardPage from "@/pages/DashboardPage";
import TeacherDashboardPage from "@/pages/TeacherDashboardPage";
import ParentDashboardPage from "@/pages/ParentDashboardPage";
import LessonPage from "@/pages/LessonPage";
import KnowledgeGraphPage from "@/pages/KnowledgeGraphPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import SettingsPage from "@/pages/SettingsPage";
import NotFoundPage from "@/pages/NotFoundPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import BreathingInterface from "@/components/BreathingInterface";
import OfflineIndicator from "@/components/OfflineIndicator";
import KeyboardShortcuts from "@/components/KeyboardShortcuts";
import { Toaster } from "@/components/ui/sonner";

// Announce a message to the global aria-live status region (must be after all imports)
export function announceStatus(msg) {
  const el = document.getElementById("neura-status");
  if (!el) return;
  el.textContent = "";
  requestAnimationFrame(() => { el.textContent = msg; });
}
export function announceAlert(msg) {
  const el = document.getElementById("neura-alert");
  if (!el) return;
  el.textContent = "";
  requestAnimationFrame(() => { el.textContent = msg; });
}

function LoadingScreen() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 3000); return () => clearTimeout(t); }, []);
  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: "linear-gradient(135deg, #FDFAF5 0%, #F8F9FB 55%, #F0FDF4 100%)" }}
      role="status"
      aria-label="Loading NeuraLearn"
      aria-live="polite"
    >
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg"
          style={{ background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)" }}
          aria-hidden="true">
          <span className="text-3xl" aria-hidden="true">🧠</span>
        </div>
        <p className="text-xl font-bold mb-1" style={{ fontFamily: "Fredoka, sans-serif", color: "#0F172A" }}>NeuraLearn</p>
        <p className="text-sm mb-1" style={{ color: "#64748B" }}>An app that learns how you learn</p>
        {slow && (
          <p className="text-xs mb-4 max-w-xs mx-auto" style={{ color: "#94A3B8" }}>
            Waking up the server — this takes ~15s on first visit ☕
          </p>
        )}
        <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#4F46E5", animationDelay: "0ms" }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#0D9488", animationDelay: "150ms" }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#D97706", animationDelay: "300ms" }} />
        </div>
      </div>
    </div>
  );
}

function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/" replace />;
  if (user.role === "teacher") return <Navigate to="/teacher-dashboard" replace />;
  if (user.role === "parent") return <Navigate to="/parent-dashboard" replace />;
  if (user.onboarding_complete === false) return <Navigate to="/onboarding" replace />;
  return <Navigate to="/dashboard" replace />;
}

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === "teacher") return <Navigate to="/teacher-dashboard" replace />;
    if (user.role === "parent") return <Navigate to="/parent-dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

// Page titles for each route — satisfies WCAG 2.4.2
const PAGE_TITLES = {
  "/":                  "NeuraLearn — AI Learning Twin",
  "/login":             "Sign In — NeuraLearn",
  "/signup":            "Create Account — NeuraLearn",
  "/forgot-password":   "Forgot Password — NeuraLearn",
  "/reset-password":    "Reset Password — NeuraLearn",
  "/dashboard":         "Dashboard — NeuraLearn",
  "/knowledge-graph":   "Knowledge Graph — NeuraLearn",
  "/analytics":         "Analytics — NeuraLearn",
  "/settings":          "Settings — NeuraLearn",
  "/onboarding":        "Onboarding — NeuraLearn",
  "/teacher-dashboard": "Teacher Dashboard — NeuraLearn",
  "/parent-dashboard":  "Parent Dashboard — NeuraLearn",
};

// Announces route changes to screen readers and updates document.title
function RouteAnnouncer() {
  const location = useLocation();
  useEffect(() => {
    const title = PAGE_TITLES[location.pathname]
      || (location.pathname.startsWith("/lesson/") ? "Lesson — NeuraLearn" : "NeuraLearn");
    document.title = title;
    // Announce page change via the global polite live region
    const el = document.getElementById("neura-status");
    if (el) {
      el.textContent = "";
      requestAnimationFrame(() => { el.textContent = `Navigated to: ${title.split(" — ")[0]}`; });
    }
  }, [location.pathname]);
  return null;
}

function AppContent() {
  const { settings, breathingActive, gradeGroup, emotionState, setGradeGroup } = useAppStore();
  const { user } = useAuth();

  // Wake up backend on app start (Render free tier cold start)
  // Hit /ping first (no DB, instant) then /health to fully warm up
  useEffect(() => {
    const backendUrl = process.env.REACT_APP_BACKEND_URL || "https://neuralearn-backend.onrender.com";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    // /ping wakes the dyno immediately with no DB overhead
    fetch(`${backendUrl}/api/ping`, { method: "GET", cache: "no-cache", signal: controller.signal })
      .then(() => fetch(`${backendUrl}/api/health`, { method: "GET", cache: "no-cache" }))
      .catch(() => {})
      .finally(() => clearTimeout(timer));
  }, []);

  // Apply grade group and disability from user
  useEffect(() => {
    if (user) {
      // Grade class
      setGradeGroup(user.grade_level || "class_1");
      document.body.classList.remove("grade-junior", "grade-senior");
      document.body.classList.add(`grade-${getGradeGroup(user.grade_level || "class_1")}`);

      // Disability & Empowerment Classes
      const disabilities = ["dyslexia", "visual", "hearing", "motor", "cognitive", "speech", "multiple"];
      disabilities.forEach(d => document.body.classList.remove(`disability-${d}`));
      if (user.disability_type && user.disability_type !== "prefer_not_to_say") {
        document.body.classList.add(`disability-${user.disability_type}`);
        // Announce mode activation to screen readers (WCAG 4.1.3)
        const modeLabels = {
          visual: "Visual impairment mode activated — audio-first experience enabled",
          dyslexia: "Dyslexia mode activated — OpenDyslexic font and keyword highlighting enabled",
          hearing: "Hearing mode activated — visual-only experience enabled",
          motor: "Motor mode activated — large touch targets and keyboard navigation enabled",
          cognitive: "Cognitive mode activated — step-by-step simplified experience enabled",
          speech: "Speech mode activated — text-only experience enabled",
          multiple: "Multiple needs mode activated — combined accessibility features enabled",
        };
        const label = modeLabels[user.disability_type];
        if (label) {
          setTimeout(() => {
            const el = document.getElementById("neura-status");
            if (el) { el.textContent = ""; requestAnimationFrame(() => { el.textContent = label; }); }
          }, 800);
        }
      }

      // Auto-Empowerment Classes
      const profile = user.learning_profile || {};
      const empowermentClasses = {
        'dyslexia-font': profile.dyslexia_font_active,
        'step-mode': profile.step_mode_active,
        'large-targets': profile.large_targets_active,
        'high-contrast': user.settings?.high_contrast,
        'captions-active': profile.captions_active,
        'visual-feedback': profile.visual_feedback_active
      };

      Object.entries(empowermentClasses).forEach(([cls, active]) => {
        if (active) document.body.classList.add(cls);
        else document.body.classList.remove(cls);
      });
    } else {
      document.body.classList.remove("grade-junior", "grade-senior");
      // Cleanup all classes on logout
      document.body.className = "";
    }
  }, [user, setGradeGroup]);

  // Apply font size via body class (matches disability-transforms.css body.font-* rules)
  useEffect(() => {
    ["font-small", "font-medium", "font-large", "font-extra-large"].forEach(c =>
      document.body.classList.remove(c)
    );
    document.body.classList.add(`font-${settings.fontSize || "medium"}`);
  }, [settings.fontSize]);

  // Dynamic favicon
  useEffect(() => {
    updateFavicon(emotionState);
  }, [emotionState]);

  // Keyboard shortcuts for global actions
  useEffect(() => {
     const handler = (e) => {
       if (!e.key) return;
       const tag = String(document.activeElement?.tagName || "").toLowerCase();
       if (tag === "input" || tag === "textarea") return;
       if (e.ctrlKey || e.metaKey || e.altKey) return;

       const { setBreathingActive, setFocusMode, focusMode, setTourActive, tourCompleted } = useAppStore.getState();

       switch (String(e.key || "").toLowerCase()) {
        case "b": setBreathingActive(true); break;
        case "f": setFocusMode(!focusMode); break;
        case "t":
          // Replay tour
          setTourActive(true);
          break;
        case "r": {
          // Read aloud current main content with adaptive speed
          const main = document.getElementById("main-content");
          const text = main?.innerText?.slice(0, 2000) || "";
          if (window.speechSynthesis && text) {
            window.speechSynthesis.cancel();
            const utt = new SpeechSynthesisUtterance(text);
            utt.rate = getAdaptiveRate();
            window.speechSynthesis.speak(utt);
          }
          break;
        }
        case "n":
          // Next question — click the quiz next button if present
          document.querySelector("[data-testid='quiz-next-btn']")?.click();
          break;
        case "h":
          // Show hint — click hint button if present
          document.querySelector("[data-testid='hint-btn']")?.click();
          break;
        default: break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const containerClass = [
    "min-h-screen",
    settings.highContrast ? "high-contrast" : "",
    settings.reduceMotion ? "reduce-motion" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={containerClass}>
      <a href="#main-content" className="skip-link" data-testid="skip-link">
        Skip to main content
      </a>
      {/* Global aria-live status region for screen reader announcements */}
      <div
        id="neura-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-live-region
        style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
      />
      {/* Global aria-live alert region for errors */}
      <div
        id="neura-alert"
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        data-live-region
        style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
      />
      <BrowserRouter>
        <RouteAnnouncer />
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auto" element={<RoleRedirect />} />

          {/* Student routes */}
          <Route path="/onboarding" element={
            <ProtectedRoute allowedRoles={["student", "learner"]}>
              <OnboardingPage />
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute allowedRoles={["student", "learner", "admin"]}>
              <DashboardPage />
            </ProtectedRoute>
          } />
          <Route path="/lesson/:lessonId" element={
            <ProtectedRoute allowedRoles={["student", "learner", "admin"]}>
              <LessonPage />
            </ProtectedRoute>
          } />
          <Route path="/knowledge-graph" element={
            <ProtectedRoute allowedRoles={["student", "learner", "admin"]}>
              <KnowledgeGraphPage />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute allowedRoles={["student", "learner", "admin"]}>
              <AnalyticsPage />
            </ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          } />

          {/* Teacher routes */}
          <Route path="/teacher-dashboard" element={
            <ProtectedRoute allowedRoles={["teacher", "admin"]}>
              <TeacherDashboardPage />
            </ProtectedRoute>
          } />

          {/* Parent routes */}
          <Route path="/parent-dashboard" element={
            <ProtectedRoute allowedRoles={["parent", "admin"]}>
              <ParentDashboardPage />
            </ProtectedRoute>
          } />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>

      {breathingActive && <BreathingInterface />}
      <KeyboardShortcuts />
      <OfflineIndicator />
      <Toaster position="top-right" />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
