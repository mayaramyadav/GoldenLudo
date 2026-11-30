'use client';

import React, { useEffect, useRef } from 'react';

interface TrophyTierCelebrationProps {
  accentColor: string;
  tierIndex: number;
}

interface GoldSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  twinkleOffset: number;
}

interface GoldLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  rotationSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  color: string;
  alpha: number;
}

interface RisingMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  color: string;
}

interface GoldHaloRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

const GOLD_PALETTE = ['#FFF8DC', '#FDE68A', '#F5D782', '#E5B44A', '#C89B3C', '#DFB04F'];

/**
 * Full-viewport gilded gold particle overlay triggered when crossing a Trophy Tier threshold.
 * Runs cleanly over the VictoryModal backdrop without blocking clicks and honors reduced motion.
 */
export const TrophyTierCelebration: React.FC<TrophyTierCelebrationProps> = ({
  accentColor,
  tierIndex,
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

    const sparks: GoldSpark[] = [];
    const leaves: GoldLeaf[] = [];
    const motes: RisingMote[] = [];
    const rings: GoldHaloRing[] = [];

    const palette = [accentColor, ...GOLD_PALETTE];
    const intensity = Math.min(Math.max(tierIndex, 1), 5);

    const spawnMote = (randomY: boolean): RisingMote => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 10 + Math.random() * 60,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(0.45 + Math.random() * 1.05),
      radius: 1.2 + Math.random() * 2.4,
      alpha: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      color: palette[Math.floor(Math.random() * palette.length)],
    });

    const spawnLeaf = (fromTop: boolean): GoldLeaf => ({
      x: Math.random() * width,
      y: fromTop ? -18 - Math.random() * 90 : -Math.random() * height * 0.25,
      vx: (Math.random() - 0.5) * 1.15,
      vy: 1.25 + Math.random() * 1.65,
      w: 5 + Math.random() * 5,
      h: 3.5 + Math.random() * 4.5,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.09,
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 0.06 + Math.random() * 0.06,
      color: palette[Math.floor(Math.random() * palette.length)],
      alpha: 0.85,
    });

    const moteCount = 34 + intensity * 4;
    for (let i = 0; i < moteCount; i++) {
      motes.push(spawnMote(true));
    }

    const leafCount = 26 + intensity * 4;
    for (let i = 0; i < leafCount; i++) {
      leaves.push(spawnLeaf(false));
    }

    const triggerGoldBurst = (cx: number, cy: number, count: number, maxRadius: number) => {
      rings.push({
        x: cx,
        y: cy,
        radius: 14,
        maxRadius,
        life: 0,
        maxLife: 38,
        color: '#FDE68A',
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = 2.2 + Math.random() * 5.4;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          life: 0,
          maxLife: 48 + Math.random() * 30,
          size: 1.6 + Math.random() * 2.4,
          color: palette[i % palette.length],
          twinkleOffset: Math.random() * Math.PI * 2,
        });
      }
    };

    // Choreographed gold bursts aligned with VictoryModal's tier reveal sequence
    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(() => {
        triggerGoldBurst(width * 0.5, height * 0.36, 46 + intensity * 4, Math.min(width, height) * 0.34);
      }, 340),
      setTimeout(() => {
        triggerGoldBurst(width * 0.28, height * 0.3, 24, 120);
        triggerGoldBurst(width * 0.72, height * 0.3, 24, 120);
      }, 680),
      setTimeout(() => {
        triggerGoldBurst(width * 0.5, height * 0.34, 30, Math.min(width, height) * 0.26);
      }, 1160),
    ];

    let frame = 0;
    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Expanding golden filigree halo rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life += 1;
        const progress = r.life / r.maxLife;
        const eased = 1 - Math.pow(1 - progress, 3);
        r.radius = 14 + (r.maxRadius - 14) * eased;

        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.52);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(0.6, 2.4 * (1 - progress));
        ctx.stroke();
        ctx.restore();

        if (r.life >= r.maxLife) {
          rings.splice(i, 1);
        }
      }

      // 2. Buoyant rising gold dust motes
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.phase += 0.04;
        m.x += m.vx + Math.sin(m.phase) * 0.35;
        m.y += m.vy;

        if (m.y < -12) {
          motes[i] = spawnMote(false);
          continue;
        }

        const shimmer = 0.55 + 0.45 * Math.sin(m.phase * 1.8);
        ctx.globalAlpha = m.alpha * shimmer;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();
      }
      ctx.restore();

      // 3. Radial sovereign gold burst sparks (4-point diamond stars)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.956;
        s.vy = s.vy * 0.956 + 0.045;
        s.life += 1;

        const t = s.life / s.maxLife;
        const twinkle = 0.65 + 0.35 * Math.sin(frame * 0.35 + s.twinkleOffset);
        const alpha = Math.max(0, (1 - t * t) * twinkle);
        const r = s.size * (1 - t * 0.4);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(s.x, s.y);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.6);
        ctx.lineTo(r * 0.55, -r * 0.55);
        ctx.lineTo(r * 1.6, 0);
        ctx.lineTo(r * 0.55, r * 0.55);
        ctx.lineTo(0, r * 1.6);
        ctx.lineTo(-r * 0.55, r * 0.55);
        ctx.lineTo(-r * 1.6, 0);
        ctx.lineTo(-r * 0.55, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
        }
      }
      ctx.restore();

      // 4. Gently cascading gold-leaf diamond shards
      for (let i = 0; i < leaves.length; i++) {
        const lf = leaves[i];
        lf.flipPhase += lf.flipSpeed;
        lf.rotation += lf.rotationSpeed;
        lf.x += lf.vx + Math.sin(lf.flipPhase) * 0.55;
        lf.y += lf.vy;

        if (lf.y > height + 24) {
          leaves[i] = spawnLeaf(true);
          continue;
        }

        const scaleX = Math.cos(lf.flipPhase);
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rotation);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = lf.alpha * (0.65 + 0.35 * Math.abs(scaleX));
        ctx.fillStyle = lf.color;
        ctx.beginPath();
        ctx.moveTo(0, -lf.h * 0.85);
        ctx.lineTo(lf.w * 0.65, 0);
        ctx.lineTo(0, lf.h * 0.85);
        ctx.lineTo(-lf.w * 0.65, 0);
        ctx.closePath();
        ctx.fill();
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
  }, [accentColor, tierIndex]);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(245, 215, 130, 0.22) 0%, rgba(200, 155, 60, 0.08) 38%, transparent 72%)',
        }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      />
    </>
  );
};
