'use client';

import React, { useEffect, useRef } from 'react';

interface RoyalStreakCelebrationProps {
  winStreak: number;
  accentColor: string;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface FireworkSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  glitter: boolean;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FoilConfetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  rotationSpeed: number;
  tiltPhase: number;
  tiltSpeed: number;
  color: string;
  shape: 'rect' | 'diamond';
  alpha: number;
}

const ROYAL_PALETTE = [
  '#F5D782', // Champagne Gold
  '#C89B3C', // Antique Brass
  '#F7F0E3', // Warm Ivory
  '#C83232', // Royal Crimson
  '#1E7A50', // Emerald Velvet
  '#2359A8', // Sapphire Crown
];

const GOLD_SPARK_COLORS = ['#FFF2C2', '#F5D782', '#DFB04F', '#C89B3C'];

export const RoyalStreakCelebration: React.FC<RoyalStreakCelebrationProps> = ({
  winStreak,
  accentColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const rockets: FireworkRocket[] = [];
    const sparks: FireworkSpark[] = [];
    const rings: ShockRing[] = [];
    const confetti: FoilConfetti[] = [];

    const intensityBoost = Math.min(winStreak - 2, 4);
    const confettiTargetCount = 46 + intensityBoost * 8;

    const spawnConfettiPiece = (fromTop: boolean): FoilConfetti => {
      const palette = [accentColor, ...ROYAL_PALETTE];
      const color = palette[Math.floor(Math.random() * palette.length)];
      return {
        x: Math.random() * width,
        y: fromTop ? -20 - Math.random() * 120 : -Math.random() * height * 0.4,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.5 + Math.random() * 2.1,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.12,
        tiltPhase: Math.random() * Math.PI * 2,
        tiltSpeed: 0.05 + Math.random() * 0.07,
        color,
        shape: Math.random() > 0.35 ? 'rect' : 'diamond',
        alpha: 0.92,
      };
    };

    for (let i = 0; i < confettiTargetCount; i++) {
      confetti.push(spawnConfettiPiece(false));
    }

    const detonate = (x: number, y: number, primaryColor: string) => {
      // Soft antique brass shockwave ring
      rings.push({
        x,
        y,
        radius: 6,
        maxRadius: 72 + Math.random() * 34,
        life: 0,
        maxLife: 28,
        color: '#F5D782',
      });

      const sparkCount = 34 + intensityBoost * 4;
      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.14;
        const speed = 2.1 + Math.random() * 4.4;
        const isGoldCore = i % 3 !== 0;
        const color = isGoldCore
          ? GOLD_SPARK_COLORS[i % GOLD_SPARK_COLORS.length]
          : primaryColor;
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 44 + Math.random() * 26,
          color,
          size: isGoldCore ? 2.1 : 2.5,
          glitter: Math.random() > 0.45,
        });
      }

      // Inner crown rosette burst
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12;
        const speed = 1.1 + Math.random() * 1.3;
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 34 + Math.random() * 14,
          color: '#FFF7DE',
          size: 1.8,
          glitter: true,
        });
      }
    };

    const launchRocket = (xRatio: number, targetYRatio: number, color: string) => {
      const startX = width * xRatio;
      const startY = height * 0.96;
      const targetY = height * targetYRatio;
      rockets.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 1.1,
        vy: -(7.8 + Math.random() * 2.4),
        targetY,
        color,
        trail: [],
      });
    };

    // Choreographed Royal Salute opening salvo around the VictoryModal
    const openingSalvo = [
      { delayMs: 80, x: 0.2, y: 0.24, color: '#F5D782' },
      { delayMs: 260, x: 0.8, y: 0.22, color: '#C83232' },
      { delayMs: 480, x: 0.5, y: 0.16, color: accentColor },
      { delayMs: 820, x: 0.16, y: 0.42, color: '#1E7A50' },
      { delayMs: 1020, x: 0.84, y: 0.4, color: '#2359A8' },
    ];

    const timers: ReturnType<typeof setTimeout>[] = openingSalvo.map((s) =>
      setTimeout(() => {
        launchRocket(s.x, s.y, s.color);
      }, s.delayMs)
    );

    // Gentle recurring royal salute shells while modal remains open
    let frameCount = 0;
    const salvoColors = [accentColor, '#F5D782', '#C83232', '#1E7A50', '#2359A8'];
    let colorCursor = 0;

    const tick = () => {
      frameCount += 1;
      ctx.clearRect(0, 0, width, height);

      // Periodic follow-up firework launches along upper flanks
      if (frameCount > 110 && frameCount % 92 === 0 && rockets.length < 4) {
        const leftSide = Math.random() > 0.5;
        const xRatio = leftSide ? 0.14 + Math.random() * 0.22 : 0.64 + Math.random() * 0.22;
        const yRatio = 0.16 + Math.random() * 0.28;
        launchRocket(xRatio, yRatio, salvoColors[colorCursor % salvoColors.length]);
        colorCursor += 1;
      }

      // 1. Draw & update rising firework rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.085;

        if (r.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let t = 1; t < r.trail.length; t++) {
            ctx.lineTo(r.trail[t].x, r.trail[t].y);
          }
          ctx.strokeStyle = 'rgba(245, 215, 130, 0.72)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF6D6';
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -1.2) {
          detonate(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // 2. Draw & update expanding brass shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.life += 1;
        const t = ring.life / ring.maxLife;
        const eased = 1 - Math.pow(1 - t, 3);
        ring.radius = ring.maxRadius * eased;

        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.45);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1.6 * (1 - t) + 0.4;
        ctx.stroke();
        ctx.restore();

        if (ring.life >= ring.maxLife) {
          rings.splice(i, 1);
        }
      }

      // 3. Draw & update radial firework sparks with warm trails
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.prevX = s.x;
        s.prevY = s.y;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.962;
        s.vy = s.vy * 0.962 + 0.055;
        s.life += 1;

        const progress = s.life / s.maxLife;
        let alpha = Math.max(0, 1 - progress * progress);
        if (s.glitter && progress > 0.35 && frameCount % 3 === 0) {
          alpha *= 0.45;
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(s.prevX, s.prevY);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
        }
      }
      ctx.restore();

      // 4. Draw & update gilded Royal Heritage foil confetti ribbons
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        c.tiltPhase += c.tiltSpeed;
        c.rotation += c.rotationSpeed;
        c.x += c.vx + Math.sin(c.tiltPhase) * 0.65;
        c.y += c.vy;

        if (c.y > height + 24) {
          confetti[i] = spawnConfettiPiece(true);
          continue;
        }

        const scaleX = Math.cos(c.tiltPhase);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = c.color;

        if (c.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -c.h * 0.8);
          ctx.lineTo(c.w * 0.65, 0);
          ctx.lineTo(0, c.h * 0.8);
          ctx.lineTo(-c.w * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      timers.forEach((t) => clearTimeout(t));
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [accentColor, winStreak]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
};
