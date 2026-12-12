import { useEffect, useLayoutEffect, useRef } from "react";
import { useGradeTheme } from "@/lib/useGradeTheme";

/**
 * FocusTree — animated growing tree (junior) or pulsing crystal (senior)
 *
 * Junior tree:
 *   - Branches grow outward frame-by-frame using recursive animation
 *   - Leaves flutter with a sine-wave sway
 *   - Fruits pop in with a scale bounce
 *   - Floating sparkle particles drift upward
 *   - Crown star spins at 100%
 *
 * Senior crystal:
 *   - Continuously rotates and scales with breathing pulse
 *   - Inner facets orbit the core
 *   - Shimmer particles burst outward
 *   - Hue shifts across indigo → cyan spectrum
 */
export default function FocusTree({ minutes = 0, size = 120 }) {
  const canvasRef = useRef(null);
  const rafRef    = useRef(null);
  const { isJunior } = useGradeTheme();

  // Set canvas size synchronously before browser paint to avoid blank frame
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width  = size;
    canvas.height = size;
  }, [size]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Use IntersectionObserver — only start RAF when canvas is actually visible
    // This fixes blank canvas when component mounts inside a floating panel
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const ctx = canvas.getContext("2d");
      // Force correct dimensions
      canvas.width  = size;
      canvas.height = size;

    const progress = Math.max(0.1, Math.min(minutes / 25, 1)); // min 10% so seed is always visible

    // ── Shared animation clock ──────────────────────────────────────────────
    let frame = 0;

    // ── Particle pool ──────────────────────────────────────────────────────
    const particles = [];
    const spawnParticle = (x, y, color, vx = 0, vy = -1) => {
      particles.push({ x, y, vx: vx + (Math.random() - 0.5) * 0.8, vy: vy - Math.random() * 0.5, life: 1, color, r: 1.5 + Math.random() * 2 });
    };

    // ── Fruit pop state ────────────────────────────────────────────────────
    const fruitScale = [];

    // ── Crystal rotation state ─────────────────────────────────────────────
    let crystalAngle  = 0;

    // ── Main draw loop ─────────────────────────────────────────────────────
    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      frame++;

      if (isJunior) {
        drawJuniorTree(ctx, size, progress, frame, particles, fruitScale, spawnParticle);
      } else {
        crystalAngle += 0.008;
        drawCrystalAnimated(ctx, size, progress, frame, crystalAngle, particles, spawnParticle);
      }

      // Draw & age particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        ctx.globalAlpha = p.life;
        ctx.fillStyle   = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.x    += p.vx;
        p.y    += p.vy;
        p.life -= 0.018;
        if (p.life <= 0) particles.splice(i, 1);
      }
      ctx.globalAlpha = 1;

      rafRef.current = requestAnimationFrame(draw);
    };

      rafRef.current = requestAnimationFrame(draw);
    }, { threshold: 0.1 });

    observer.observe(canvas);

    return () => {
      observer.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [minutes, size, isJunior]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={`Focus tree: ${minutes} minutes of focus time`}
      title={`${minutes} min focused — ${Math.round(Math.min(minutes / 25, 1) * 100)}% grown`}
      style={{ display: "block" }}
    />
  );
}

// ─── JUNIOR TREE ─────────────────────────────────────────────────────────────
function drawJuniorTree(ctx, s, p, frame, particles, fruitScale, spawnParticle) {
  const cx    = s / 2;
  const baseY = s - 8;
  const sway  = Math.sin(frame * 0.03) * 2.5; // gentle whole-tree sway

  // Ground
  ctx.fillStyle = "#86efac";
  ctx.beginPath();
  ctx.ellipse(cx, baseY, 28 * Math.min(p + 0.2, 1), 6, 0, Math.PI * 2);
  ctx.fill();

  if (p <= 0.02) {
    // Seed — pulse
    const seedScale = 1 + Math.sin(frame * 0.08) * 0.15;
    ctx.save();
    ctx.translate(cx, baseY - 7);
    ctx.scale(seedScale, seedScale);
    ctx.fillStyle = "#8B5E3C";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Trunk grows upward over first frames
  const trunkH = 10 + p * 32;
  const trunkW = 5 + p * 4;
  ctx.save();
  ctx.translate(cx + sway * 0.3, 0);
  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.roundRect(- trunkW / 2, baseY - trunkH, trunkW, trunkH, [4, 4, 2, 2]);
  ctx.fill();
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  if (p < 0.1) return;

  // ── Animated branches ──────────────────────────────────────────────────
  const branchDepth = p < 0.3 ? 2 : p < 0.6 ? 3 : 4;
  const branchLen   = 10 + p * 22;
  const branchStartY = baseY - trunkH;

  const leafColors = ["#059669", "#10b981", "#0d9488", "#34d399"];

  ctx.save();
  ctx.translate(cx + sway, 0);
  // Animate branch growth: use frame-dependent angle wobble
  const wobble = Math.sin(frame * 0.025) * 0.06;
  drawBranchAnimated(ctx, 0, branchStartY, Math.PI / 2 + wobble + 0.3,  branchLen, branchDepth, leafColors[0], p, frame, particles, spawnParticle);
  drawBranchAnimated(ctx, 0, branchStartY, Math.PI / 2 + wobble - 0.3,  branchLen, branchDepth, leafColors[1], p, frame, particles, spawnParticle);
  drawBranchAnimated(ctx, 0, branchStartY, Math.PI / 2 + wobble + 0.65, branchLen * 0.8, branchDepth - 1, leafColors[2], p, frame, particles, spawnParticle);
  drawBranchAnimated(ctx, 0, branchStartY, Math.PI / 2 + wobble - 0.65, branchLen * 0.8, branchDepth - 1, leafColors[3], p, frame, particles, spawnParticle);
  ctx.restore();

  // ── Canopy glow ────────────────────────────────────────────────────────
  if (p > 0.25) {
    const canopyR = 14 + p * 26;
    const glowAlpha = 0.18 + 0.08 * Math.sin(frame * 0.04);
    const canopyY = branchStartY - canopyR * 0.35;
    const grad = ctx.createRadialGradient(cx + sway, canopyY, 0, cx + sway, canopyY, canopyR);
    grad.addColorStop(0, `rgba(16,185,129,${glowAlpha})`);
    grad.addColorStop(1, "rgba(16,185,129,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + sway, canopyY, canopyR, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── Fruits with pop-in bounce ──────────────────────────────────────────
  if (p > 0.5) {
    const fruitCount = Math.floor((p - 0.5) * 16);
    const fruitColors = ["#fcd34d", "#e11d48", "#ddd6fe", "#f97316"];
    for (let i = 0; i < fruitCount; i++) {
      // Pop-in scale: each fruit grows from 0 to 1 staggered by index
      if (fruitScale[i] === undefined) fruitScale[i] = 0;
      fruitScale[i] = Math.min(1, fruitScale[i] + 0.04);

      const angle = (i / Math.max(fruitCount, 1)) * Math.PI * 2 + frame * 0.012;
      const r     = 12 + p * 20;
      const fx    = cx + sway + Math.cos(angle) * r;
      const fy    = baseY - trunkH - 10 + Math.sin(angle) * r * 0.55;
      const sc    = fruitScale[i];

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(sc, sc);
      ctx.fillStyle = fruitColors[i % fruitColors.length];
      ctx.beginPath();
      ctx.arc(0, 0, 4 + p * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();

      // Randomly spawn sparkle from fruit
      if (Math.random() < 0.004 * p) {
        spawnParticle(fx, fy, fruitColors[i % fruitColors.length], 0, -1.2);
      }
    }
  }

  // ── Crown star spinning at 100% ────────────────────────────────────────
  if (p >= 1) {
    const starAngle = frame * 0.04;
    ctx.save();
    ctx.translate(cx + sway, 14);
    ctx.rotate(starAngle);
    const starScale = 1 + 0.15 * Math.sin(frame * 0.08);
    ctx.scale(starScale, starScale);
    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold ${s * 0.18}px serif`;
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⭐", 0, 0);
    ctx.restore();

    // Sparkle ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + frame * 0.03;
      if (Math.random() < 0.08) {
        spawnParticle(cx + sway + Math.cos(a) * 20, 14 + Math.sin(a) * 12, "#fcd34d");
      }
    }
  }
}

function drawBranchAnimated(ctx, x, y, angle, length, depth, color, p, frame, particles, spawnParticle) {
  if (depth === 0 || length < 3) return;

  const endX = x + Math.cos(angle) * length;
  const endY = y - Math.sin(angle) * length;

  ctx.strokeStyle = depth > 2 ? "#92400e" : "#78350f";
  ctx.lineWidth   = Math.max(0.8, depth * 1.1);
  ctx.lineCap     = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  if (depth === 1) {
    // Animated leaf sway
    const leafSway = Math.sin(frame * 0.04 + x * 0.1) * 1.5;
    const leafR    = 4 + p * 2 + leafSway * 0.3;
    ctx.fillStyle  = color;
    ctx.beginPath();
    ctx.arc(endX + leafSway, endY, leafR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth   = 0.5;
    ctx.stroke();

    // Leaf sparkle
    if (Math.random() < 0.002 * p) {
      spawnParticle(endX, endY, color, 0, -0.8);
    }
    return;
  }

  const spread = Math.PI / 5;
  drawBranchAnimated(ctx, endX, endY, angle + spread, length * 0.68, depth - 1, color, p, frame, particles, spawnParticle);
  drawBranchAnimated(ctx, endX, endY, angle - spread, length * 0.68, depth - 1, color, p, frame, particles, spawnParticle);
}

// ─── SENIOR CRYSTAL ───────────────────────────────────────────────────────────
function drawCrystalAnimated(ctx, s, p, frame, angle, particles, spawnParticle) {
  const cx = s / 2, cy = s / 2;

  if (p <= 0) {
    ctx.strokeStyle = "rgba(99,102,241,0.3)";
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + Math.sin(frame * 0.06) * 2, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // Breathing scale pulse
  const breathe   = 1 + Math.sin(frame * 0.05) * 0.04 * p;
  const outerR    = (12 + p * (s * 0.38)) * breathe;
  const innerR    = outerR * 0.38;
  const facets    = Math.max(3, Math.floor(3 + p * 5));

  // Hue shift across the frame
  const hueShift  = (frame * 0.4) % 60; // 0–60 → indigo to cyan range

  // Background radial glow
  const glowAlpha = (0.25 + 0.12 * Math.sin(frame * 0.04)) * p;
  const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.5 * p * breathe);
  grd.addColorStop(0, `hsla(${245 + hueShift},80%,65%,${glowAlpha})`);
  grd.addColorStop(1, "hsla(245,80%,65%,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, s, s);

  // Outer crystal body
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.beginPath();
  for (let i = 0; i < facets * 2; i++) {
    const a = (i / (facets * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();

  const crystalGrd = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  crystalGrd.addColorStop(0, `hsla(${260 + hueShift}, 70%, 60%, ${0.55 + p * 0.4})`);
  crystalGrd.addColorStop(0.5, `hsla(${245 + hueShift}, 80%, 55%, 0.85)`);
  crystalGrd.addColorStop(1, `hsla(${195 + hueShift}, 85%, 55%, ${0.55 + p * 0.4})`);
  ctx.fillStyle   = crystalGrd;
  ctx.fill();
  ctx.strokeStyle = `hsla(${270 + hueShift},80%,80%,${0.4 + p * 0.5})`;
  ctx.lineWidth   = 1.5;
  ctx.stroke();

  // Orbiting inner facets
  if (p > 0.4) {
    const orbitCount = Math.floor(p * 5);
    for (let i = 0; i < orbitCount; i++) {
      const oa = (i / orbitCount) * Math.PI * 2 + frame * 0.03 * (i % 2 === 0 ? 1 : -1);
      const ox = Math.cos(oa) * outerR * 0.38;
      const oy = Math.sin(oa) * outerR * 0.38;
      ctx.beginPath();
      ctx.arc(ox, oy, outerR * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${200 + hueShift},90%,80%,${p * 0.45})`;
      ctx.fill();
    }
  }

  // Primary shine
  if (p > 0.2) {
    ctx.beginPath();
    ctx.arc(-outerR * 0.25, -outerR * 0.25, outerR * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${p * 0.5})`;
    ctx.fill();
  }

  ctx.restore();

  // Shimmer particles burst outward from tips
  if (p > 0.3 && Math.random() < 0.12 * p) {
    const tipIdx = Math.floor(Math.random() * facets);
    const tipA   = (tipIdx * 2 / (facets * 2)) * Math.PI * 2 - Math.PI / 2 + angle;
    const tx     = cx + Math.cos(tipA) * outerR;
    const ty     = cy + Math.sin(tipA) * outerR;
    spawnParticle(tx, ty, `hsla(${245 + hueShift},80%,75%,0.9)`, Math.cos(tipA) * 0.6, Math.sin(tipA) * 0.6 - 0.5);
  }

  if (p >= 1) {
    ctx.fillStyle = `hsla(${245 + hueShift},80%,65%,0.9)`;
    ctx.font = `bold ${s * 0.14}px Inter, sans-serif`;
    ctx.textAlign    = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("MAX", cx, s - 3);
  }
}
