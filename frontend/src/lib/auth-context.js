import { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import api, { formatApiError } from "./api";
import { useAppStore } from "./store";
import { applyDisabilityBodyClass } from "./disabilityProfiles";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null=loading, false=not-auth, object=auth
  const [loading, setLoading] = useState(true);

  const applyUserSettings = useCallback((userData) => {
    if (!userData?.settings) return;
    const s = userData.settings;
    const store = useAppStore.getState();
    store.updateSettings({
      highContrast:     s.high_contrast    || false,
      fontSize:         s.font_size        || "medium",
      reduceMotion:     s.reduce_motion    || false,
      hapticIntensity:  s.haptic_intensity || "medium",
      soundscapeVolume: s.soundscape_volume ?? 50,
      federatedSharing: s.federated_sharing ?? true,
    });
    if (userData.grade_level) {
      store.setGradeGroup(userData.grade_level);
    }
    if (userData.disability_type) {
      applyDisabilityBodyClass(userData.disability_type);
    }
    // Apply font size class
    const fontSize = s.font_size || "medium";
    ["font-small", "font-medium", "font-large", "font-extra-large"].forEach(c => document.body.classList.remove(c));
    document.body.classList.add(`font-${fontSize}`);
    // Apply reduce-motion
    if (s.reduce_motion) document.body.classList.add("reduce-motion");
    else document.body.classList.remove("reduce-motion");
    // Re-apply empowerment classes from learning profile
    const profile = userData.learning_profile || {};
    const empowerment = {
      'dyslexia-font': profile.dyslexia_font_active,
      'step-mode': profile.step_mode_active,
      'large-targets': profile.large_targets_active,
      'high-contrast': s.high_contrast,
      'captions-active': profile.captions_active,
      'visual-feedback': profile.visual_feedback_active,
    };
    Object.entries(empowerment).forEach(([cls, active]) => {
      if (active) document.body.classList.add(cls);
      else document.body.classList.remove(cls);
    });
  }, []);

  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setUser(false);
      setLoading(false);
      return;
    }
    try {
      // Try existing token
      const { data } = await api.get("/auth/me");
      setUser(data.user);
      applyUserSettings(data.user);
    } catch (err) {
      if (err.response?.status === 401) {
        // Token expired — try one silent refresh, then give up
        try {
          const { data: refreshData } = await axios.post(
            `${process.env.REACT_APP_BACKEND_URL || "https://neuralearn-backend.onrender.com"}/api/auth/refresh`,
            {},
            { withCredentials: true }
          );
          if (refreshData.access_token) {
            localStorage.setItem("access_token", refreshData.access_token);
            const { data } = await api.get("/auth/me");
            setUser(data.user);
            applyUserSettings(data.user);
            return;
          }
        } catch {
          // Refresh also failed — token is dead, clear it
        }
      }
      localStorage.removeItem("access_token");
      setUser(false);
    } finally {
      setLoading(false);
    }
  }, [applyUserSettings]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    localStorage.removeItem("access_token");
    const { data } = await api.post("/auth/login", { email, password });
    if (data.access_token) {
      localStorage.setItem("access_token", data.access_token);
    }
    setUser(data.user);
    // Apply settings asynchronously so navigate() fires without delay
    setTimeout(() => applyUserSettings(data.user), 0);
    return data.user;
  };

  const register = async (formData) => {
    const { data } = await api.post("/auth/register", formData);
    if (data.access_token) {
      localStorage.setItem("access_token", data.access_token);
    }
    if (formData.disability_type && formData.disability_type !== "prefer_not_to_say") {
      localStorage.setItem("neuralearn_disability", formData.disability_type);
    }
    setUser(data.user);
    // Apply settings asynchronously so navigate() fires without delay
    setTimeout(() => applyUserSettings(data.user), 0);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Even if the server call fails, clear everything locally
    }
    // Clear all local auth state
    localStorage.removeItem("access_token");
    // Reset user state — this triggers re-render and redirects to login
    setUser(false);
  };

  const updateUser = (userData) => {
    setUser(userData);
    applyUserSettings(userData);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}

export { formatApiError };
