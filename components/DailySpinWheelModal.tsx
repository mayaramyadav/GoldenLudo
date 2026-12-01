'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Coins, Crown, Sparkles, Trophy, X } from 'lucide-react';
import { BoardTheme } from '@/lib/themes';
import {
  SPIN_WHEEL_SLICES,
  SpinWheelSlice,
  pickWeightedSpinSliceIndex,
} from '@/lib/cosmetics';
import { soundEngine } from '@/lib/sound';
import { getTodayDateKey } from '@/lib/challenges';

interface DailySpinWheelModalProps {
  open: boolean;
  lastSpinDate: string;
  theme: BoardTheme;
  onClaimSpin: (slice: SpinWheelSlice) => void;
  onClose: () => void;
}

const SLICE_COUNT = SPIN_WHEEL_SLICES.length;
const SLICE_ANGLE = 360 / SLICE_COUNT;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export const DailySpinWheelModal: React.FC<DailySpinWheelModalProps> = ({
  open,
  lastSpinDate,
  theme,
  onClaimSpin,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonSlice, setWonSlice] = useState<SpinWheelSlice | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const todayKey = getTodayDateKey();
  const alreadySpunToday = lastSpinDate === todayKey && !spinning;

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.length = 0;
    };
  }, []);

  const clearScheduled = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  };

  const handleSpin = () => {
    if (spinning || alreadySpunToday) return;
    clearScheduled();
    setWonSlice(null);
    setSpinning(true);
    soundEngine.playTap();

    const targetIndex = pickWeightedSpinSliceIndex();
    const targetSlice = SPIN_WHEEL_SLICES[targetIndex];
    const centerOfSlice = targetIndex * SLICE_ANGLE + SLICE_ANGLE / 2;
    const desiredFinalMod = (360 - centerOfSlice) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaToTarget = (desiredFinalMod - currentMod + 360) % 360;
    const extraTurns = prefersReducedMotion ? 1 : 5;
    const nextRotation = rotation + extraTurns * 360 + deltaToTarget;

    setRotation(nextRotation);

    const spinDurationMs = prefersReducedMotion ? 450 : 3800;

    if (!prefersReducedMotion) {
      // Decelerating brass-peg click cadence synced with cubic-out ease
      const tickCount = 26;
      for (let i = 0; i < tickCount; i++) {
        const progress = i / tickCount;
        // Invert ease-out curve so ticks start brisk and slow dramatically near rest
        const tMs = Math.round((1 - Math.pow(1 - progress, 2.35)) * (spinDurationMs - 140));
        const timer = setTimeout(() => {
          soundEngine.playWheelTick();
        }, tMs);
        timersRef.current.push(timer);
      }
    }

    const doneTimer = setTimeout(() => {
      setSpinning(false);
      setWonSlice(targetSlice);
      if (targetSlice.kind === 'jackpot') {
        soundEngine.playRoyalStreakFanfare();
      } else {
        soundEngine.playHomeCrown();
      }
      onClaimSpin(targetSlice);
    }, spinDurationMs + 80);
    timersRef.current.push(doneTimer);
  };

  const handleCloseModal = () => {
    if (spinning) return;
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="daily-spin-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 backdrop-blur-sm p-0 sm:p-4"
          onClick={handleCloseModal}
        >
          <motion.div
            key="daily-spin-card"
            initial={{ y: prefersReducedMotion ? 0 : 32, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: prefersReducedMotion ? 0 : 24, scale: 0.96, opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: `${theme.accentPrimary}66`,
              color: theme.textPrimary,
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="px-5 pt-3.5 pb-3 flex items-center justify-between gap-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 shrink-0" style={{ color: theme.accentPrimary }} />
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold leading-tight truncate">
                    Daily Royal Wheel
                  </h2>
                  <p className="text-xs truncate" style={{ color: theme.textMuted }}>
                    One complimentary treasury spin every day
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={spinning}
                onClick={handleCloseModal}
                aria-label="Close daily royal wheel"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Wheel Stage */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:py-5 flex flex-col items-center gap-3.5 sm:gap-4">
              <div className="relative w-[min(70vw,248px)] h-[min(70vw,248px)] sm:w-[300px] sm:h-[300px] flex items-center justify-center select-none">
                {/* Brass Pointer Triangle at 12 o'clock */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
                >
                  <svg width="32" height="36" viewBox="0 0 32 36">
                    <path
                      d="M16 34 L4 8 Q16 0 28 8 Z"
                      fill="#F5D782"
                      stroke="#2B1C14"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <circle cx="16" cy="11" r="4" fill="#7F1D1D" />
                  </svg>
                </div>

                {/* Outer Brass Bezel Ring */}
                <div
                  className="relative w-full h-full rounded-full p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
                  style={{
                    background: 'linear-gradient(145deg, #E8C56E 0%, #9E7223 55%, #5A3D11 100%)',
                  }}
                >
                  <motion.div
                    animate={{ rotate: rotation }}
                    transition={{
                      duration: prefersReducedMotion ? 0.45 : 3.8,
                      ease: [0.16, 0.92, 0.24, 1],
                    }}
                    className="w-full h-full rounded-full overflow-hidden"
                  >
                    <svg viewBox="0 0 300 300" className="w-full h-full block" role="img" aria-label="8-slice royal prize wheel">
                      <circle cx="150" cy="150" r="148" fill="#1E130D" />
                      {SPIN_WHEEL_SLICES.map((slice, idx) => {
                        const startAngle = idx * SLICE_ANGLE;
                        const endAngle = startAngle + SLICE_ANGLE;
                        const midAngle = startAngle + SLICE_ANGLE / 2;
                        const labelPos = polarToCartesian(150, 150, 96, midAngle);
                        const pegPos = polarToCartesian(150, 150, 140, startAngle);
                        return (
                          <g key={slice.id}>
                            <path
                              d={describeWedge(150, 150, 145, startAngle, endAngle)}
                              fill={slice.color}
                              stroke="#C89B3C"
                              strokeWidth="2"
                            />
                            <text
                              x={labelPos.x}
                              y={labelPos.y}
                              fill={slice.textColor}
                              fontSize="14"
                              fontWeight="800"
                              fontFamily="var(--font-mono), monospace"
                              textAnchor="middle"
                              dominantBaseline="central"
                              transform={`rotate(${midAngle} ${labelPos.x} ${labelPos.y})`}
                            >
                              {slice.shortLabel}
                            </text>
                            <circle
                              cx={pegPos.x}
                              cy={pegPos.y}
                              r="4"
                              fill="#FFF3CE"
                              stroke="#5A3D11"
                              strokeWidth="1.5"
                            />
                          </g>
                        );
                      })}
                    </svg>
                  </motion.div>

                  {/* Center Walnut & Gold Medallion Hub */}
                  <div
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 flex items-center justify-center shadow-xl"
                    style={{
                      background: 'radial-gradient(circle at 35% 30%, #4A2E1E 0%, #1C110B 100%)',
                      borderColor: '#F5D782',
                    }}
                  >
                    <Crown className="w-7 h-7 text-[#F5D782]" />
                  </div>
                </div>
              </div>

              {/* Result / Status Strip */}
              <AnimatePresence mode="wait">
                {wonSlice ? (
                  <motion.div
                    key="won-banner"
                    initial={{ opacity: 0, y: 8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full rounded-2xl border px-4 py-3 text-center"
                    style={{
                      backgroundColor: 'rgba(200, 155, 60, 0.18)',
                      borderColor: `${theme.accentPrimary}AA`,
                    }}
                  >
                    <div className="flex items-center justify-center gap-2 font-display text-base font-bold">
                      {wonSlice.kind === 'trophies' ? (
                        <Trophy className="w-4 h-4 text-[#F5D782]" />
                      ) : (
                        <Coins className="w-4 h-4 text-[#F5D782]" />
                      )}
                      <span>{wonSlice.label} Claimed!</span>
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: theme.textMuted }}>
                      Added straight to your Royal Treasury. Return tomorrow for another spin.
                    </p>
                  </motion.div>
                ) : alreadySpunToday ? (
                  <motion.div
                    key="cooldown-banner"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-center text-xs"
                    style={{ color: theme.textMuted }}
                  >
                    You&apos;ve already claimed today&apos;s Daily Royal Spin. Come back tomorrow!
                  </motion.div>
                ) : (
                  <motion.div
                    key="ready-banner"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center text-xs"
                    style={{ color: theme.textMuted }}
                  >
                    Spin for up to <span className="font-mono font-bold text-[#F5D782]">500 Coins</span> or bonus{' '}
                    <span className="font-mono font-bold text-[#F5D782]">Trophies</span>.
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Primary Action CTA */}
              <button
                type="button"
                disabled={spinning || alreadySpunToday}
                onClick={handleSpin}
                className="w-full min-h-[52px] px-5 py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform disabled:opacity-45 cursor-pointer"
                style={{
                  backgroundColor: theme.accentPrimary,
                  color: theme.accentText,
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {spinning
                    ? 'Spinning the Royal Wheel…'
                    : alreadySpunToday
                      ? 'Spun Today — See You Tomorrow'
                      : 'Spin Daily Wheel'}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
