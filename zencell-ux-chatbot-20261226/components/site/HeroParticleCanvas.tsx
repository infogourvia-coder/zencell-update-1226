"use client";

import { useEffect, useRef } from "react";

export type HeroMode = "manufacturing" | "franchise";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  phase: number;
  /** Target position in manufacturing (capsule) mode, normalized 0..1 */
  capX: number;
  capY: number;
  /** Target position in franchise (network) mode, normalized 0..1 */
  netX: number;
  netY: number;
  /** Whether particle is on the translucent left cap side of capsule */
  capHighlight: boolean;
};

const PALETTE_CAP_LEFT = ["#0D727D", "#12919E", "#19a8b7"];
const PALETTE_CAP_RIGHT = ["#3B7FC4", "#C9A968", "#e8eef5", "#12919E"];
const PALETTE_NET = ["#0D727D", "#12919E", "#3B7FC4", "#C9A968"];

/** Deterministic pseudo-random generator so layout stays crisp & balanced. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate capsule silhouette target coordinates inside [0..1] box (angled slightly). */
function buildParticles(count: number): Particle[] {
  const rand = mulberry32(2802026);
  const particles: Particle[] = [];

  for (let i = 0; i < count; i++) {
    // --- Capsule target (horizontal pill centered around 0.5, 0.5, rotated -14 deg) ---
    let lx = 0;
    let ly = 0;
    for (let attempt = 0; attempt < 20; attempt++) {
      const rx = (rand() - 0.5) * 0.78; // half-length ~0.39
      const ry = (rand() - 0.5) * 0.34; // half-height ~0.17
      const coreHalf = 0.22;
      const capR = 0.17;
      const dx = Math.max(0, Math.abs(rx) - coreHalf);
      if (dx * dx + ry * ry <= capR * capR) {
        lx = rx;
        ly = ry;
        break;
      }
    }
    const angle = -0.22;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const capX = 0.5 + lx * cos - ly * sin;
    const capY = 0.5 + lx * sin + ly * cos;
    const isLeft = lx < 0;

    // --- Franchise network target (organic spread across canvas) ---
    const netX = 0.1 + rand() * 0.8;
    const netY = 0.14 + rand() * 0.72;

    const color = isLeft
      ? PALETTE_CAP_LEFT[i % PALETTE_CAP_LEFT.length]
      : PALETTE_CAP_RIGHT[i % PALETTE_CAP_RIGHT.length];

    particles.push({
      x: capX,
      y: capY,
      vx: 0,
      vy: 0,
      r: isLeft ? 4.2 + rand() * 3.8 : 3.6 + rand() * 3.6,
      color,
      phase: rand() * Math.PI * 2,
      capX,
      capY,
      netX,
      netY,
      capHighlight: color === "#e8eef5",
    });
  }

  return particles;
}

/**
 * Single signature hero canvas animation:
 * - "manufacturing": pellets arranged into an angled pharmaceutical capsule shape
 * - "franchise": connected distribution network nodes & links
 * - Particles smoothly repel away from the pointer
 * - Respects prefers-reduced-motion, pauses off-screen & when tab is hidden
 */
export function HeroParticleCanvas({
  mode,
  containerRef,
  className = "",
}: {
  mode: HeroMode;
  containerRef: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<HeroMode>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = mediaQuery.matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: Particle[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    let rafId = 0;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let time = 0;

    const setupSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = window.innerWidth < 640;
      const targetCount = isMobile ? 38 : 68;
      if (particles.length !== targetCount) {
        particles = buildParticles(targetCount);
        for (const p of particles) {
          p.x = (modeRef.current === "manufacturing" ? p.capX : p.netX) * width;
          p.y = (modeRef.current === "manufacturing" ? p.capY : p.netY) * height;
        }
      }
    };

    const drawFrame = (staticOnly: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const currentMode = modeRef.current;
      const repelRadius = Math.min(130, Math.max(85, width * 0.16));
      const linkDist = Math.min(115, Math.max(78, width * 0.18));

      if (!staticOnly) time += 0.014;

      // Update positions
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const baseX = (currentMode === "manufacturing" ? p.capX : p.netX) * width;
        const baseY = (currentMode === "manufacturing" ? p.capY : p.netY) * height;

        if (staticOnly) {
          p.x = baseX;
          p.y = baseY;
          continue;
        }

        const driftAmp = currentMode === "manufacturing" ? 4.5 : 8.5;
        const tx = baseX + Math.sin(time + p.phase) * driftAmp;
        const ty = baseY + Math.cos(time * 0.85 + p.phase * 1.3) * driftAmp;

        // Smooth spring toward current target shape
        p.vx += (tx - p.x) * 0.048;
        p.vy += (ty - p.y) * 0.048;

        // Pointer repulsion
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.01 && dist < repelRadius) {
            const force = (1 - dist / repelRadius) * 2.4;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
      }

      // Faint capsule outline shell in manufacturing mode
      if (currentMode === "manufacturing") {
        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.rotate(-0.22);
        const capW = width * 0.82;
        const capH = height * 0.42;
        const r = capH * 0.5;
        ctx.beginPath();
        ctx.roundRect(-capW * 0.5, -capH * 0.5, capW, capH, r);
        ctx.strokeStyle = "rgba(18, 145, 158, 0.24)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Divider seam
        ctx.beginPath();
        ctx.moveTo(0, -capH * 0.5);
        ctx.lineTo(0, capH * 0.5);
        ctx.strokeStyle = "rgba(11, 31, 58, 0.14)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }

      // Connected edges in franchise mode
      if (currentMode === "franchise") {
        ctx.lineWidth = 1;
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i];
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < linkDist) {
              const alpha = (1 - dist / linkDist) * 0.34;
              ctx.strokeStyle = `rgba(13, 114, 125, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      // Draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const radius = currentMode === "franchise" ? Math.max(2.6, p.r * 0.72) : p.r;
        const fill =
          currentMode === "franchise" ? PALETTE_NET[i % PALETTE_NET.length] : p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.globalAlpha = currentMode === "franchise" ? 0.82 : 0.88;
        ctx.fill();

        if (currentMode === "manufacturing" && p.capHighlight) {
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = "rgba(18, 145, 158, 0.3)";
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      if (reducedMotion || !isVisible || !isTabVisible) {
        rafId = 0;
        return;
      }
      drawFrame(false);
      rafId = window.requestAnimationFrame(tick);
    };

    const startIfReady = () => {
      if (reducedMotion) {
        drawFrame(true);
        return;
      }
      if (!rafId && isVisible && isTabVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    setupSize();
    startIfReady();

    // Pointer listeners on parent hero section (mouse/stylus repulsion)
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onResize = () => {
      setupSize();
      if (reducedMotion) drawFrame(true);
    };

    const onVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startIfReady();
      else stopLoop();
    };

    const onReducedChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      stopLoop();
      startIfReady();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startIfReady();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    container.addEventListener("pointermove", onPointerMove, { passive: true });
    container.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    mediaQuery.addEventListener("change", onReducedChange);

    return () => {
      stopLoop();
      observer.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      mediaQuery.removeEventListener("change", onReducedChange);
    };
  }, [containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
