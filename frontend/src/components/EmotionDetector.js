import { useEffect, useRef, useState, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { Camera, CameraOff, X, RefreshCw, Cpu } from "lucide-react";

// ── Shared camera stream registry ───────────────────────────────────────────
// BackgroundEmotionMonitor stores its stream here so EmotionDetector can reuse it
// without requesting a second getUserMedia (which causes flicker/conflict)
export const sharedCameraStream = { current: null };

// ── Landmark indices (MediaPipe Face Mesh 468-point model) ──────────────────
// Eye aspect ratio: 6 points per eye
const LEFT_EYE  = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33,  160, 158, 133, 153, 144];
// Mouth corners + top/bottom lip
const MOUTH_CORNERS = [61, 291];   // left, right corner
const MOUTH_TOP     = 13;
const MOUTH_BOTTOM  = 14;
// Brow inner corners
const LEFT_BROW_INNER  = 336;
const RIGHT_BROW_INNER = 107;
// Nose bridge (reference for brow distance normalisation)
const NOSE_BRIDGE = 168;
// Forehead top (for face height normalisation)
const FOREHEAD    = 10;
const CHIN        = 152;

const EMOTION_COLORS = {
  neutral:    "#4F46E5",
  happy:      "#0D9488",
  focused:    "#DDD6FE",
  tired:      "#FCD34D",
  confused:   "#E11D48",
  frustrated: "#FF6B35",
};

const EMOTION_EMOJIS = {
  neutral:    "😐",
  happy:      "😊",
  focused:    "🎯",
  tired:      "😴",
  confused:   "🤔",
  frustrated: "😤",
};

// ── Geometry helpers ────────────────────────────────────────────────────────
function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

// Eye Aspect Ratio — < 0.20 = closed/tired, > 0.30 = wide/alert
function eyeAspectRatio(lm, indices) {
  const [p1, p2, p3, p4, p5, p6] = indices.map(i => lm[i]);
  const vertical = (dist(p2, p6) + dist(p3, p5)) / 2;
  const horizontal = dist(p1, p4);
  return horizontal > 0 ? vertical / horizontal : 0;
}

// Mouth curve ratio — positive = smile, negative = frown
function mouthCurve(lm) {
  const left   = lm[MOUTH_CORNERS[0]];
  const right  = lm[MOUTH_CORNERS[1]];
  const top    = lm[MOUTH_TOP];
  const bottom = lm[MOUTH_BOTTOM];
  const midY   = (left.y + right.y) / 2;
  const openness = dist(top, bottom);
  // Corner lift: positive means corners are above midpoint (smile)
  const cornerLift = midY - (left.y + right.y) / 2;
  return { cornerLift, openness };
}

// Brow furrow — smaller distance = furrowed (confused/frustrated)
function browFurrow(lm, faceHeight) {
  const leftBrow  = lm[LEFT_BROW_INNER];
  const rightBrow = lm[RIGHT_BROW_INNER];
  const nose      = lm[NOSE_BRIDGE];
  const leftDist  = dist(leftBrow, nose);
  const rightDist = dist(rightBrow, nose);
  // Normalise by face height so it's scale-independent
  return faceHeight > 0 ? (leftDist + rightDist) / 2 / faceHeight : 0;
}

// ── Classify emotion from landmarks ────────────────────────────────────────
function classifyEmotion(landmarks) {
  const lm = landmarks;

  const leftEAR  = eyeAspectRatio(lm, LEFT_EYE);
  const rightEAR = eyeAspectRatio(lm, RIGHT_EYE);
  const avgEAR   = (leftEAR + rightEAR) / 2;

  const faceHeight = dist(lm[FOREHEAD], lm[CHIN]);
  const brow       = browFurrow(lm, faceHeight);
  const { cornerLift, openness } = mouthCurve(lm);

  // Mouth openness normalised by face height
  const normOpen = faceHeight > 0 ? openness / faceHeight : 0;

  let emotion = "neutral";
  let confidence = 0.60;

  // Tired / drowsy — eyes nearly closed
  if (avgEAR < 0.18) {
    emotion = "tired"; confidence = 0.82;
  }
  // Happy — smile (corners lifted, mouth slightly open)
  else if (normOpen > 0.04 && cornerLift < -0.002) {
    emotion = "happy"; confidence = 0.85;
  }
  // Frustrated — brow furrowed + mouth open (talking/tense)
  else if (brow < 0.12 && normOpen > 0.03) {
    emotion = "frustrated"; confidence = 0.75;
  }
  // Confused — brow furrowed, mouth closed
  else if (brow < 0.13) {
    emotion = "confused"; confidence = 0.70;
  }
  // Focused — wide eyes, neutral mouth
  else if (avgEAR > 0.32 && normOpen < 0.03) {
    emotion = "focused"; confidence = 0.72;
  }

  // Cognitive load: inverse of EAR (more closed = higher load)
  const cogLoad = Math.round(Math.max(20, Math.min(90, (1 - avgEAR / 0.4) * 80 + 20)));
  // Attention: wide eyes + low brow furrow = high attention
  const attention = Math.round(Math.max(30, Math.min(100, avgEAR * 200 + brow * 100)));

  return { emotion, confidence: Math.round(confidence * 100), cogLoad, attention };
}

// ── Fallback heuristic (brightness/motion) used when MediaPipe unavailable ─
function heuristicEmotion(brightness, motionDelta, faceBrightness, faceVariance, frameCount) {
  let emotion = "neutral", conf = 0.55;
  if (faceBrightness > 165 && faceVariance > 20)       { emotion = "happy";      conf = 0.65; }
  else if (faceBrightness > 150)                        { emotion = "happy";      conf = 0.58; }
  else if (faceBrightness < 70)                         { emotion = "tired";      conf = 0.60; }
  else if (faceBrightness < 90 && motionDelta < 1)      { emotion = "tired";      conf = 0.55; }
  else if (motionDelta > 8 && faceVariance > 25)        { emotion = "frustrated"; conf = 0.58; }
  else if (motionDelta > 4)                             { emotion = "focused";    conf = 0.62; }
  else if (motionDelta < 0.5 && frameCount > 30
           && faceVariance < 10)                        { emotion = "confused";   conf = 0.50; }
  const cogLoad  = Math.round(Math.max(20, Math.min(90, 50 + motionDelta * 4 + faceVariance * 0.3)));
  const attention = Math.round(Math.max(30, Math.min(100, faceBrightness / 1.8 + motionDelta * 2)));
  return { emotion, confidence: Math.round(conf * 100), cogLoad, attention };
}

export default function EmotionDetector({ onClose }) {
  const videoRef    = useRef(null);
  const canvasRef   = useRef(null);
  const streamRef   = useRef(null);
  const faceMeshRef = useRef(null);
  const cameraRef   = useRef(null);
  const intervalRef = useRef(null);   // fallback heuristic interval
  const frameCount  = useRef(0);
  const prevBright  = useRef(null);
  const latestLandmarksRef = useRef(null);

  const { setEmotionState, setCognitiveLoad, setAttentionScore, setBreathingActive } = useAppStore();

  const [cameraActive,     setCameraActive]     = useState(() => {
    // Start as true if background stream is already running — no flash
    const s = sharedCameraStream.current;
    return !!(s && s.active);
  });
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMsg,         setErrorMsg]         = useState(null);
  const [detectedEmotion,  setDetectedEmotion]  = useState("neutral");
  const [confidence,       setConfidence]       = useState(55); // start at 55 not 0
  const [cogLoad,          setCogLoad]          = useState(30);
  const [attention,        setAttention]        = useState(75);
  const [mode,             setMode]             = useState("loading"); // "mediapipe" | "heuristic" | "simulated"
  const [breathingTriggered, setBreathingTriggered] = useState(false);

  // ── Auto-trigger breathing when frustrated/tired for 8+ seconds ──────────
  const negativeCountRef = useRef(0);
  useEffect(() => {
    const NEGATIVE = ["frustrated", "confused", "tired"];
    if (NEGATIVE.includes(detectedEmotion)) {
      negativeCountRef.current += 1;
      // 8 consecutive negative readings (~8 seconds at 1 reading/sec) → open breathing
      if (negativeCountRef.current >= 8 && !breathingTriggered) {
        setBreathingTriggered(true);
        setBreathingActive(true);
        // Reset so it can trigger again after 60s
        setTimeout(() => setBreathingTriggered(false), 60000);
      }
    } else {
      // Reset counter when emotion returns to positive
      negativeCountRef.current = 0;
    }
  }, [detectedEmotion, breathingTriggered, setBreathingActive]);

  // ── Push result to UI + store ─────────────────────────────────────────────
  const pushResult = useCallback((emotion, conf, cog, att) => {
    setDetectedEmotion(emotion);
    setConfidence(conf);
    setCogLoad(cog);
    setAttention(att);
    setEmotionState(emotion);
    setCognitiveLoad(cog);
    setAttentionScore(att);
  }, [setEmotionState, setCognitiveLoad, setAttentionScore]);

  // ── Stop everything ───────────────────────────────────────────────────────
  const stopAll = useCallback(() => {
    cameraRef.current?.stop();
    cameraRef.current = null;
    // Only stop tracks if this is our own stream, not the shared one
    if (streamRef.current && streamRef.current !== sharedCameraStream.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }
    streamRef.current = null;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setCameraActive(false);
  }, []);

  // ── Simulated fallback ────────────────────────────────────────────────────
  const startSimulated = useCallback(() => {
    setMode("simulated");
    const EMOTIONS = ["neutral", "happy", "focused", "tired", "confused"];
    let tick = 0;
    intervalRef.current = setInterval(() => {
      tick++;
      if (tick % 8 === 0) {
        const emotion = EMOTIONS[Math.floor(Math.random() * EMOTIONS.length)];
        pushResult(emotion, 55 + Math.floor(Math.random() * 30),
          30 + Math.floor(Math.random() * 40), 50 + Math.floor(Math.random() * 40));
      }
    }, 1000);
  }, [pushResult]);

  // ── Heuristic fallback (canvas brightness/motion) ────────────────────────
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

    // Face region (centre third)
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

    if (frameCount.current % 10 === 0) {
      const r = heuristicEmotion(brightness, motionDelta, faceBrightness, faceVariance, frameCount.current);
      pushResult(r.emotion, r.confidence, r.cogLoad, r.attention);
    }
  }, [pushResult]);

  // ── Init MediaPipe Face Mesh ──────────────────────────────────────────────
  const initMediaPipe = useCallback((stream) => {
    if (!window.FaceMesh || !window.Camera) {
      // MediaPipe CDN not loaded yet — use heuristic
      setMode("heuristic");
      intervalRef.current = setInterval(runHeuristic, 100);
      return;
    }

    try {
      const faceMesh = new window.FaceMesh({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });

      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMesh.onResults((results) => {
        if (!results.multiFaceLandmarks?.length) return;
        latestLandmarksRef.current = results.multiFaceLandmarks[0];
      });

      faceMeshRef.current = faceMesh;

      const camera = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current && faceMeshRef.current) {
            await faceMeshRef.current.send({ image: videoRef.current });
          }
          // Process latest landmarks every ~10 frames (~300ms at 30fps)
          frameCount.current++;
          if (frameCount.current % 10 === 0 && latestLandmarksRef.current) {
            const r = classifyEmotion(latestLandmarksRef.current);
            pushResult(r.emotion, r.confidence, r.cogLoad, r.attention);
          }
        },
        width: 320,
        height: 240,
      });

      cameraRef.current = camera;
      camera.start().then(() => {
        setCameraActive(true);
        setMode("mediapipe");
      }).catch(() => {
        setMode("heuristic");
        intervalRef.current = setInterval(runHeuristic, 100);
      });

    } catch {
      setMode("heuristic");
      intervalRef.current = setInterval(runHeuristic, 100);
    }
  }, [pushResult, runHeuristic]);

  // ── Start camera — reuse shared stream from BackgroundEmotionMonitor ────────
  const startCamera = useCallback(async () => {
    setErrorMsg(null);

    // ── FAST PATH: reuse already-running background stream ─────────────────
    // Don't call stopAll — that clears srcObject and causes the black flash
    const existing = sharedCameraStream.current;
    if (existing && existing.active) {
      streamRef.current = existing;
      if (videoRef.current) {
        videoRef.current.srcObject = existing;
        // Video is likely already playing — just mark active
        if (videoRef.current.readyState >= 2) {
          setCameraActive(true);
          setMode("heuristic"); // show as live
        } else {
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(() => {});
            setCameraActive(true);
            setMode("heuristic");
          };
        }
      }
      return;
    }

    // ── SLOW PATH: no background stream yet, request fresh ─────────────────
    stopAll();
    if (videoRef.current) videoRef.current.srcObject = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: "user" },
        audio: false,
      });
      sharedCameraStream.current = stream;
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        const tryPlay = () => {
          videoRef.current?.play()
            .then(() => { setCameraActive(true); initMediaPipe(stream); })
            .catch(() => setTimeout(() => {
              videoRef.current?.play()
                .then(() => { setCameraActive(true); initMediaPipe(stream); })
                .catch(() => {});
            }, 300));
        };
        if (videoRef.current.readyState >= 1) tryPlay();
        else videoRef.current.onloadedmetadata = tryPlay;
      }
    } catch (err) {
      if (err.name === "NotAllowedError") {
        setPermissionDenied(true);
        setErrorMsg("Camera blocked — using simulated detection.");
      } else {
        setErrorMsg("Camera unavailable — using simulated detection.");
      }
      startSimulated();
    }
  }, [stopAll, initMediaPipe, startSimulated]);

  useEffect(() => {
    startCamera();
    return () => stopAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const color = EMOTION_COLORS[detectedEmotion] || "#4F46E5";

  const modeLabel = mode === "mediapipe"  ? "LIVE · AI"
                  : mode === "heuristic"  ? "LIVE · Heuristic"
                  : mode === "simulated"  ? "SIM"
                  : "…";

  const modeColor = mode === "mediapipe"  ? "bg-[#0D9488]/20 text-[#0D9488]"
                  : mode === "heuristic"  ? "bg-[#FCD34D]/20 text-[#b8860b]"
                  : "bg-[#64748B]/20 text-[#94A3B8]";

  const dotColor  = mode === "mediapipe"  ? "bg-[#0D9488] animate-pulse"
                  : mode === "heuristic"  ? "bg-[#FCD34D] animate-pulse"
                  : "bg-[#64748B]";

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
    <div
      className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl border-2 border-[#E2E8F0] bg-white"
      data-testid="emotion-detector"
      aria-label="Emotion detection panel"
      onClick={e => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A]">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
          <span className="text-sm font-bold text-white" style={{ fontFamily: "Fredoka, sans-serif" }}>
            Emotion Detector
          </span>
          <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${modeColor}`} aria-label={`Detection mode: ${modeLabel}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
            {modeLabel}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {mode !== "mediapipe" && (
            <button onClick={startCamera} className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] hover:text-white" title="Retry" aria-label="Retry camera">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] hover:text-white" aria-label="Close emotion detector" data-testid="emotion-close-btn">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Camera feed */}
      <div className="relative w-full bg-[#0F172A]" style={{ height: "220px" }}>
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          autoPlay muted playsInline
          style={{ transform: "scaleX(-1)" }}
          aria-label="Camera feed for emotion detection"
        />
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        {cameraActive && (
          <div className="absolute bottom-2 left-2 px-2 py-1 rounded-lg text-xs font-bold text-white" style={{ background: "rgba(0,0,0,0.5)" }}>
            {EMOTION_EMOJIS[detectedEmotion]} {detectedEmotion}
          </div>
        )}
        {/* Face positioning hint when camera active but no face detected */}
        {cameraActive && confidence < 10 && mode === "heuristic" && (
          <div className="absolute top-2 left-0 right-0 flex justify-center">
            <div className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-black/60 flex items-center gap-1.5">
              📷 Point camera at your face
            </div>
          </div>
        )}

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <CameraOff className="w-10 h-10 text-white/30" />
            <p className="text-white/40 text-xs text-center px-6 leading-relaxed">
              {permissionDenied
                ? "Camera access blocked.\nAllow camera in browser settings."
                : "No camera detected.\nSimulated detection active."}
            </p>
            <button onClick={startCamera} className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-[#4F46E5]/20 text-[#4F46E5] hover:bg-[#4F46E5]/30 border border-[#4F46E5]/40">
              <RefreshCw className="w-3 h-3" /> Try Again
            </button>
          </div>
        )}
      </div>

      {/* Error message */}
      {errorMsg && (
        <div className="px-4 py-2 bg-[#FCD34D]/10 border-b border-[#FCD34D]/30" role="alert">
          <p className="text-xs text-[#b8860b] font-semibold">{errorMsg}</p>
        </div>
      )}

      {/* Detected emotion */}
      <div className="px-4 pt-3 pb-2">
        <div
          className="flex items-center gap-3 p-3 rounded-xl border-2 mb-3"
          style={{ borderColor: color, backgroundColor: color + "15" }}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          aria-label={`Detected emotion: ${detectedEmotion}, confidence ${confidence}%`}
        >
          <span className="text-3xl" aria-hidden="true">{EMOTION_EMOJIS[detectedEmotion] || "😐"}</span>
          <div className="flex-1">
            <p className="font-bold text-[#0F172A] capitalize text-sm" style={{ fontFamily: "Fredoka, sans-serif" }}>
              {detectedEmotion}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${confidence}%`, backgroundColor: color }} />
              </div>
              <span className="text-xs font-bold text-[#64748B]">{confidence}%</span>
            </div>
          </div>
        </div>

        {/* Auto-breathing countdown indicator */}
        {["frustrated", "confused", "tired"].includes(detectedEmotion) && negativeCountRef.current > 0 && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#FEF3C7] border border-[#D97706] flex items-center gap-2" role="status" aria-live="polite">
            <span className="text-base" aria-hidden="true">🌬️</span>
            <div className="flex-1">
              <p className="text-xs font-bold text-[#92400E]">
                {negativeCountRef.current >= 8
                  ? "Opening breathing exercise…"
                  : `Breathing exercise in ${8 - negativeCountRef.current}s`}
              </p>
              <div className="mt-1 h-1 bg-[#FDE68A] rounded-full overflow-hidden">
                <div className="h-full bg-[#D97706] rounded-full transition-all duration-1000"
                  style={{ width: `${Math.min(100, (negativeCountRef.current / 8) * 100)}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="p-2.5 rounded-xl bg-[#4F46E5]/10 text-center">
            <p className="text-[10px] font-bold text-[#64748B] mb-0.5">Cognitive Load</p>
            <p className="text-xl font-bold text-[#4F46E5]" style={{ fontFamily: "Fredoka, sans-serif" }}>{cogLoad}%</p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#0D9488]/10 text-center">
            <p className="text-[10px] font-bold text-[#64748B] mb-0.5">Attention</p>
            <p className="text-xl font-bold text-[#0D9488]" style={{ fontFamily: "Fredoka, sans-serif" }}>{attention}%</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 justify-center pb-2">
          <Cpu className="w-3 h-3 text-[#94A3B8]" />
          <p className="text-[10px] text-[#94A3B8] text-center">
            {mode === "mediapipe"
              ? "MediaPipe Face Mesh · 468 landmarks · EAR + brow + mouth"
              : mode === "heuristic"
              ? "Brightness & motion heuristics (MediaPipe loading…)"
              : "Simulated — allow camera for real detection"}
          </p>
        </div>
      </div>
    </div>
    </div>
  );
}
