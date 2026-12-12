/**
 * BackgroundEmotionMonitor
 *
 * Silent, invisible component that:
 *  1. Requests camera permission on mount (after login/signup)
 *  2. Continuously analyzes facial landmarks using MediaPipe Face Mesh
 *  3. Falls back to brightness heuristics if MediaPipe unavailable
 *  4. Falls back to simulated detection if no camera permission
 *  5. Auto-triggers disability-aware responses when frustrated/confused/tired
 *     for 8+ consecutive seconds:
 *     - Visual: TTS announcement + breathing
 *     - Hearing: bold visual toast only (no audio)
 *     - Cognitive: gentle toast with one-step instruction + breathing
 *     - Motor: auto-opens breathing (no interaction needed)
 *     - Speech: text-only toast + breathing (no voice prompts)
 *     - Dyslexia: short-word toast + breathing
 *     - Default: breathing opens silently
 *  6. Runs for ALL student disabilities — camera stops on logout
 *
 * Renders nothing visible. All state goes into Zustand store.
 */

import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { sharedCameraStream } from "@/components/EmotionDetector";

// ── Landmark indices (MediaPipe Face Mesh 468-point model) ──────────────────
const LEFT_EYE  = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33,  160, 158, 133, 153, 144];
const MOUTH_CORNERS = [61, 291];
const MOUTH_TOP     = 13;
const MOUTH_BOTTOM  = 14;
const LEFT_BROW_INNER  = 336;
const RIGHT_BROW_INNER = 107;
const NOSE_BRIDGE = 168;
const FOREHEAD    = 10;
const CHIN        = 152;

function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}
function eyeAspectRatio(lm, indices) {
  const [p1, p2, p3, p4, p5, p6] = indices.map(i => lm[i]);
  const vertical = (dist(p2, p6) + dist(p3, p5)) / 2;
  const horizontal = dist(p1, p4);
  return horizontal > 0 ? vertical / horizontal : 0;
}
function classifyEmotion(landmarks) {
  const lm = landmarks;
  const leftEAR  = eyeAspectRatio(lm, LEFT_EYE);
  const rightEAR = eyeAspectRatio(lm, RIGHT_EYE);
  const avgEAR   = (leftEAR + rightEAR) / 2;
  const faceHeight = dist(lm[FOREHEAD], lm[CHIN]);

  // Brow furrow
  const leftBrow  = lm[LEFT_BROW_INNER];
  const rightBrow = lm[RIGHT_BROW_INNER];
  const nose      = lm[NOSE_BRIDGE];
  const brow = faceHeight > 0
    ? ((dist(leftBrow, nose) + dist(rightBrow, nose)) / 2) / faceHeight
    : 0.15;

  // Mouth
  const left   = lm[MOUTH_CORNERS[0]];
  const right  = lm[MOUTH_CORNERS[1]];
  const top    = lm[MOUTH_TOP];
  const bottom = lm[MOUTH_BOTTOM];
  const openness = dist(top, bottom);
  const normOpen = faceHeight > 0 ? openness / faceHeight : 0;

  let emotion = "neutral";
  if (avgEAR < 0.18)                              emotion = "tired";
  else if (normOpen > 0.04 && ((left.y + right.y) / 2) < (left.y + right.y) / 2 - 0.001)
                                                  emotion = "happy";
  else if (brow < 0.12 && normOpen > 0.03)        emotion = "frustrated";
  else if (brow < 0.13)                           emotion = "confused";
  else if (avgEAR > 0.32 && normOpen < 0.03)      emotion = "focused";

  const cogLoad  = Math.round(Math.max(20, Math.min(90, (1 - avgEAR / 0.4) * 80 + 20)));
  const attention = Math.round(Math.max(30, Math.min(100, avgEAR * 200 + brow * 100)));
  return { emotion, cogLoad, attention };
}

function heuristicEmotion(brightness, motionDelta, faceBrightness, faceVariance, frameCount) {
  let emotion = "neutral";
  if      (faceBrightness > 160 && faceVariance > 20) emotion = "happy";
  else if (faceBrightness < 70)                       emotion = "tired";
  else if (motionDelta > 8 && faceVariance > 25)      emotion = "frustrated";
  else if (motionDelta > 4)                           emotion = "focused";
  else if (motionDelta < 0.5 && frameCount > 30 && faceVariance < 10) emotion = "confused";
  const cogLoad   = Math.round(Math.max(20, Math.min(90, 50 + motionDelta * 4)));
  const attention = Math.round(Math.max(30, Math.min(100, faceBrightness / 1.8 + motionDelta * 2)));
  return { emotion, cogLoad, attention };
}

export default function BackgroundEmotionMonitor() {
  const { user } = useAuth();
  const { setEmotionState, setCognitiveLoad, setAttentionScore, setBreathingActive, breathingActive } = useAppStore();

  const videoRef    = useRef(null);
  const canvasRef   = useRef(null);
  const streamRef   = useRef(null);
  const faceMeshRef = useRef(null);
  const cameraRef   = useRef(null);
  const intervalRef = useRef(null);
  const frameCount  = useRef(0);
  const prevBright  = useRef(null);
  const latestLandmarksRef = useRef(null);

  // Emotion smoothing — keep last 5 results to avoid flickering
  const emotionHistoryRef = useRef([]);
  const negativeCountRef  = useRef(0);
  const cooldownRef       = useRef(false);

  const disability = user?.disability_type || "prefer_not_to_say";

  const pushResult = useCallback(({ emotion, cogLoad, attention }) => {
    // Smooth: add to history and use majority vote
    const history = emotionHistoryRef.current;
    history.push(emotion);
    if (history.length > 5) history.shift();
    const freq = {};
    history.forEach(e => { freq[e] = (freq[e] || 0) + 1; });
    const smoothed = Object.keys(freq).reduce((a, b) => freq[a] > freq[b] ? a : b);

    setEmotionState(smoothed);
    setCognitiveLoad(cogLoad);
    setAttentionScore(attention);

    // Auto-trigger response based on disability
    const NEGATIVE = ["frustrated", "confused", "tired"];
    if (NEGATIVE.includes(smoothed) && !cooldownRef.current) {
      negativeCountRef.current += 1;
      if (negativeCountRef.current >= 8) {
        negativeCountRef.current = 0;
        cooldownRef.current = true;
        setTimeout(() => { cooldownRef.current = false; }, 60000);

        // Disability-specific response
        if (disability === "visual") {
          // Audio-first: TTS announcement + breathing
          if (window.speechSynthesis) {
            const utt = new SpeechSynthesisUtterance(
              `Neura noticed you seem ${smoothed}. Opening a breathing exercise to help.`
            );
            utt.rate = 0.85;
            window.speechSynthesis.speak(utt);
          }
          if (!breathingActive) setBreathingActive(true);
        } else if (disability === "hearing") {
          // Visual-only: bold toast, no audio
          toast(`😕 Neura noticed: you seem ${smoothed}`, {
            description: "Take a short break or try a different section.",
            duration: 8000,
            style: { border: "3px solid #FCD34D", fontWeight: "bold" },
          });
        } else if (disability === "cognitive") {
          // Gentle step prompt, no sudden overlays
          toast(`💛 Feeling ${smoothed}? That's okay!`, {
            description: "Try one small step: take 3 deep breaths, then continue.",
            duration: 10000,
          });
          if (!breathingActive) setBreathingActive(true);
        } else if (disability === "motor") {
          // Simple notification, no interaction required
          toast(`🌬️ Neura: you seem ${smoothed}.`, {
            description: "A breathing exercise has started for you.",
            duration: 6000,
          });
          if (!breathingActive) setBreathingActive(true);
        } else if (disability === "speech") {
          // Text-only toast + breathing (no voice prompts)
          toast(`📋 Mood detected: ${smoothed}`, {
            description: "Breathing exercise opening — no need to speak.",
            duration: 8000,
          });
          if (!breathingActive) setBreathingActive(true);
        } else if (disability === "dyslexia") {
          // Short words, high contrast toast
          toast(`😤 Feeling ${smoothed}?`, {
            description: "Take a break. Breathing exercise opening.",
            duration: 7000,
          });
          if (!breathingActive) setBreathingActive(true);
        } else {
          // Default: breathing exercise
          if (!breathingActive) setBreathingActive(true);
        }
      }
    } else if (!NEGATIVE.includes(smoothed)) {
      negativeCountRef.current = 0;
    }
  }, [setEmotionState, setCognitiveLoad, setAttentionScore, setBreathingActive, breathingActive]);

  // ── Heuristic fallback ────────────────────────────────────────────────────
  const runHeuristic = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const ctx = canvas.getContext("2d");
    canvas.width = 160; canvas.height = 120;
    ctx.drawImage(video, 0, 0, 160, 120);
    const data = ctx.getImageData(0, 0, 160, 120).data;
    let brightness = 0;
    for (let i = 0; i < data.length; i += 4)
      brightness += (data[i] + data[i+1] + data[i+2]) / 3;
    brightness /= data.length / 4;
    const motionDelta = prevBright.current !== null ? Math.abs(brightness - prevBright.current) : 0;
    prevBright.current = brightness;
    frameCount.current++;
    let faceBrightness = 0, facePixels = 0, faceVariance = 0;
    for (let y = 30; y < 90; y++) {
      for (let x = 53; x < 107; x++) {
        const idx = (y * 160 + x) * 4;
        const lum = (data[idx] + data[idx+1] + data[idx+2]) / 3;
        faceBrightness += lum; facePixels++;
      }
    }
    faceBrightness = facePixels > 0 ? faceBrightness / facePixels : brightness;
    for (let y = 30; y < 90; y++) {
      for (let x = 53; x < 107; x++) {
        const idx = (y * 160 + x) * 4;
        const lum = (data[idx] + data[idx+1] + data[idx+2]) / 3;
        faceVariance += (lum - faceBrightness) ** 2;
      }
    }
    faceVariance = facePixels > 0 ? Math.sqrt(faceVariance / facePixels) : 0;
    if (frameCount.current % 30 === 0) {
      pushResult(heuristicEmotion(brightness, motionDelta, faceBrightness, faceVariance, frameCount.current));
    }
  }, [pushResult]);

  // ── Simulated fallback (no camera) ───────────────────────────────────────
  const startSimulated = useCallback(() => {
    const EMOTIONS = ["neutral", "happy", "focused", "neutral", "focused", "tired", "confused"];
    let tick = 0;
    intervalRef.current = setInterval(() => {
      tick++;
      if (tick % 10 === 0) {
        const emotion = EMOTIONS[Math.floor(Math.random() * EMOTIONS.length)];
        pushResult({ emotion, cogLoad: 30 + Math.floor(Math.random() * 30), attention: 60 + Math.floor(Math.random() * 30) });
      }
    }, 1000);
  }, [pushResult]);

  // ── MediaPipe init ────────────────────────────────────────────────────────
  const initMediaPipe = useCallback((stream) => {
    if (!window.FaceMesh || !window.Camera) {
      intervalRef.current = setInterval(runHeuristic, 100);
      return;
    }
    try {
      const faceMesh = new window.FaceMesh({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });
      faceMesh.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      faceMesh.onResults((results) => {
        if (results.multiFaceLandmarks?.length)
          latestLandmarksRef.current = results.multiFaceLandmarks[0];
      });
      faceMeshRef.current = faceMesh;
      const camera = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current && faceMeshRef.current)
            await faceMeshRef.current.send({ image: videoRef.current });
          frameCount.current++;
          if (frameCount.current % 10 === 0 && latestLandmarksRef.current)
            pushResult(classifyEmotion(latestLandmarksRef.current));
        },
        width: 320, height: 240,
      });
      cameraRef.current = camera;
      camera.start().catch(() => { intervalRef.current = setInterval(runHeuristic, 100); });
    } catch {
      intervalRef.current = setInterval(runHeuristic, 100);
    }
  }, [pushResult, runHeuristic]);

  // ── Start camera ──────────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: "user" }, audio: false });
      streamRef.current = stream;
      sharedCameraStream.current = stream; // expose for EmotionDetector to reuse
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        const tryPlay = () => {
          videoRef.current?.play()
            .then(() => initMediaPipe(stream))
            .catch(() => setTimeout(() => videoRef.current?.play().then(() => initMediaPipe(stream)).catch(() => {}), 300));
        };
        if (videoRef.current.readyState >= 1) tryPlay();
        else videoRef.current.onloadedmetadata = tryPlay;
      }
    } catch {
      // Camera denied or unavailable — use simulated
      startSimulated();
    }
  }, [initMediaPipe, startSimulated]);

  // ── Cleanup ───────────────────────────────────────────────────────────────
  const stopAll = useCallback(() => {
    cameraRef.current?.stop();
    cameraRef.current = null;
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    sharedCameraStream.current = null;
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  }, []);

  // ── Mount: start after a short delay so dashboard renders first ─────────
  useEffect(() => {
    // Only run for students — never for teacher/parent/admin
    if (user?.role !== "student") return;
    // Delay camera init so login redirect and initial dashboard render complete first
    const timer = setTimeout(() => { startCamera(); }, 2000);
    return () => { clearTimeout(timer); stopAll(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Hidden video + canvas for processing
  return (
    <>
      <video
        ref={videoRef}
        style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", zIndex: -1 }}
        autoPlay
        muted
        playsInline
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", zIndex: -1 }}
        aria-hidden="true"
      />
    </>
  );
}
