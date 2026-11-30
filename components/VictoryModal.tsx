'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Coins,
  Crown,
  Flame,
  Home,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BoardTheme } from '@/lib/themes';
import {
  GAME_MODE_META,
  LudoGameState,
  PlayerSeat,
  computeStandings,
  getTeamForColor,
} from '@/lib/ludo-engine';
import { ACHIEVEMENTS, AchievementId } from '@/lib/cosmetics';
import { detectTrophyTierPromotion, getTierProgress } from '@/lib/trophy-tiers';
import { RoyalStreakCelebration } from './RoyalStreakCelebration';
import { TrophyTierCelebration } from './TrophyTierCelebration';
import { PlayerAvatar } from './PlayerAvatar';

interface VictoryModalProps {
  open: boolean;
  gameState: LudoGameState;
  seats: PlayerSeat[];
  mySeatUid: string;
  isPassAndPlay?: boolean;
  coinsAwarded: number;
  trophiesDelta: number;
  previousTrophies?: number;
  newTrophies?: number;
  winStreak?: number;
  newlyUnlockedAchievements?: AchievementId[];
  theme: BoardTheme;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 53) % 88)}%`,
  delay: (i % 6) * 0.12,
  color: ['#C89B3C', '#C83232', '#1E7A50', '#2359A8', '#F7F0E3'][i % 5],
}));

const TIER_PROMOTION_HAPTIC_CRESCENDO: number[] = [22, 42, 34, 48, 52, 55, 115];

function triggerTierHaptic(pattern: number | number[]): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors in restricted frames/browsers
  }
}

function getRoyalStreakTitle(streak: number): string {
  if (streak >= 7) return 'Imperial Legend';
  if (streak >= 5) return 'Unstoppable Sovereign';
  return 'Royal Ascendant';
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  open,
  gameState,
  seats,
  mySeatUid,
  isPassAndPlay = false,
  coinsAwarded,
  trophiesDelta,
  previousTrophies,
  newTrophies,
  winStreak = 0,
  newlyUnlockedAchievements = [],
  theme,
  onPlayAgain,
  onReturnTitle,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const tierPromotion = detectTrophyTierPromotion(previousTrophies, newTrophies);
  const isTierPromotion = Boolean(tierPromotion);

  const [animatedTrophyValue, setAnimatedTrophyValue] = useState<number>(
    newTrophies ?? previousTrophies ?? 0
  );
  const [tierRevealPhase, setTierRevealPhase] = useState<'building' | 'promoted'>('promoted');

  // Choreographed Trophy Tier Promotion sequence: count-up + synchronized haptic crescendo
  useEffect(() => {
    if (!open || !isTierPromotion || previousTrophies === undefined || newTrophies === undefined) {
      return;
    }

    if (prefersReducedMotion) {
      const raf = window.requestAnimationFrame(() => {
        setAnimatedTrophyValue(newTrophies);
        setTierRevealPhase('promoted');
      });
      return () => window.cancelAnimationFrame(raf);
    }

    let rafId = 0;
    const startTs = performance.now();
    const durationMs = 680;
    const fromVal = previousTrophies;
    const toVal = newTrophies;

    // Initial tactile lead-in tap when the counter begins rising
    triggerTierHaptic(18);

    const step = (now: number) => {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(fromVal + (toVal - fromVal) * eased);
      setAnimatedTrophyValue(nextVal);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const startRaf = window.requestAnimationFrame(() => {
      setTierRevealPhase('building');
      setAnimatedTrophyValue(fromVal);
      rafId = window.requestAnimationFrame(step);
    });

    // Crescendo beat: ignite new Tier crest + ascending haptic celebration pulse
    const promoteTimer = window.setTimeout(() => {
      setTierRevealPhase('promoted');
      triggerTierHaptic(TIER_PROMOTION_HAPTIC_CRESCENDO);
    }, 360);

    return () => {
      window.cancelAnimationFrame(startRaf);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(promoteTimer);
    };
  }, [open, isTierPromotion, previousTrophies, newTrophies, prefersReducedMotion]);

  if (!open) return null;

  const standings = computeStandings(gameState, seats);
  const winner = standings[0];
  const modeMeta = GAME_MODE_META[gameState.mode] || GAME_MODE_META.classic;
  const isTeamMode = gameState.mode === 'team';
  const winningTeamId = isTeamMode && winner ? getTeamForColor(winner.seat.color) : null;
  const didIWin = isPassAndPlay
    ? !winner?.seat.isBot
    : standings.some((st) => st.rank === 1 && st.seat.uid === mySeatUid);
  const isGrandStreak = didIWin && winStreak >= 3;
  const isGildedHighlight = isGrandStreak || isTierPromotion;

  const unlockedBadgeDefs = ACHIEVEMENTS.filter((a) =>
    newlyUnlockedAchievements.includes(a.id)
  );

  const tierProgressInfo =
    newTrophies !== undefined ? getTierProgress(newTrophies) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-hidden">
      {isGrandStreak ? (
        <RoyalStreakCelebration winStreak={winStreak} accentColor={theme.accentPrimary} />
      ) : (
        didIWin &&
        !isTierPromotion && (
          <div className="pointer-events-none fixed inset-0 overflow-hidden">
            {CONFETTI_PIECES.map((c) => (
              <motion.span
                key={c.id}
                initial={{ y: -20, opacity: 1, rotate: 0 }}
                animate={{ y: '105vh', opacity: [1, 1, 0], rotate: 360 }}
                transition={{ duration: 2.4, delay: c.delay, ease: 'easeIn' }}
                className="absolute top-0 w-2.5 h-4 rounded-sm"
                style={{ left: c.left, backgroundColor: c.color }}
              />
            ))}
          </div>
        )
      )}

      {/* Gold Particle Overlay on Trophy Tier Threshold Crossing */}
      {tierPromotion && (
        <TrophyTierCelebration
          accentColor={theme.accentPrimary}
          tierIndex={tierPromotion.newTier.index}
        />
      )}

      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-30 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl border p-6 space-y-5 shadow-2xl"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: isGildedHighlight ? '#F5D782' : `${theme.accentPrimary}66`,
          color: theme.textPrimary,
          boxShadow: isGildedHighlight
            ? `0 0 0 1px ${theme.accentPrimary}88, 0 24px 64px rgba(0,0,0,0.75), 0 0 48px rgba(245, 215, 130, 0.34)`
            : undefined,
        }}
      >
        {isGildedHighlight && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-52 rounded-full blur-3xl opacity-32"
              style={{
                background: `radial-gradient(circle, #FDE68A 0%, ${theme.accentPrimary} 45%, transparent 75%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 rounded-tl-lg opacity-80"
              style={{ borderColor: '#F5D782' }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 rounded-tr-lg opacity-80"
              style={{ borderColor: '#F5D782' }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 rounded-bl-lg opacity-80"
              style={{ borderColor: '#F5D782' }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 rounded-br-lg opacity-80"
              style={{ borderColor: '#F5D782' }}
            />
          </>
        )}

        <div className="relative text-center space-y-2.5">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
            {isGildedHighlight && (
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.82, opacity: 0.7 }}
                animate={
                  prefersReducedMotion
                    ? { scale: 1.05, opacity: 0.45 }
                    : { scale: [0.95, 1.38, 0.95], opacity: [0.65, 0.14, 0.65] }
                }
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 rounded-2xl border-2"
                style={{ borderColor: '#F5D782' }}
              />
            )}
            <motion.div
              initial={isGildedHighlight ? { scale: 0.72, rotate: -10 } : false}
              animate={isGildedHighlight ? { scale: 1, rotate: 0 } : undefined}
              transition={{ type: 'spring', stiffness: 320, damping: 16 }}
              className="relative w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg"
              style={{
                background: isGildedHighlight
                  ? `linear-gradient(145deg, rgba(245,215,130,0.34) 0%, ${theme.accentPrimary}38 100%)`
                  : `${theme.accentPrimary}22`,
                border: `1.5px solid ${isGildedHighlight ? '#F5D782' : theme.accentPrimary}`,
                boxShadow: isGildedHighlight ? `0 0 24px ${theme.accentPrimary}58` : undefined,
              }}
            >
              <Crown
                className="w-7 h-7"
                style={{ color: isGildedHighlight ? '#F5D782' : theme.accentPrimary }}
              />
            </motion.div>
          </div>

          <h2 className="font-display text-2xl font-bold" style={{ textWrap: 'balance' }}>
            {isTeamMode && winningTeamId
              ? `Team ${winningTeamId} Triumphs!`
              : isPassAndPlay
                ? `${winner?.seat.name || 'Player 1'} Wins!`
                : isGrandStreak
                  ? 'Grand Royal Triumph'
                  : didIWin
                    ? 'Royal Victory'
                    : `${winner?.seat.name || 'Challenger'} Wins`}
          </h2>

          {/* Celebratory Trophy Tier Promotion Sequence */}
          {tierPromotion && (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden mx-auto rounded-2xl border p-3.5 text-left space-y-2.5"
              style={{
                background:
                  'linear-gradient(135deg, rgba(200,155,60,0.28) 0%, rgba(253,230,138,0.16) 52%, rgba(200,155,60,0.22) 100%)',
                borderColor: '#F5D782CC',
                boxShadow:
                  'inset 0 1px 0 rgba(255,250,232,0.5), 0 10px 28px rgba(200,155,60,0.24)',
              }}
            >
              {/* Luminous Gold Sheen Sweep */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-130%' }}
                  animate={{ x: '240%' }}
                  transition={{
                    delay: 0.36,
                    duration: 1.5,
                    repeat: Infinity,
                    repeatDelay: 2.2,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute inset-y-0 w-20 -skew-x-12"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,248,220,0.48) 50%, transparent 100%)',
                  }}
                />
              )}

              <div className="relative flex items-center gap-3">
                {/* Animated Roman Tier Seal Medallion */}
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  {tierRevealPhase === 'promoted' && !prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0.7, opacity: 0.9 }}
                      animate={{ scale: 1.65, opacity: 0 }}
                      transition={{ duration: 0.75, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-xl border-2"
                      style={{ borderColor: '#FDE68A' }}
                    />
                  )}
                  <motion.div
                    initial={prefersReducedMotion ? false : { scale: 0.65, rotate: -18 }}
                    animate={
                      tierRevealPhase === 'promoted'
                        ? { scale: [0.85, 1.14, 1], rotate: 0 }
                        : { scale: 0.9, rotate: -6 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0.1 : 0.45,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="relative w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg"
                    style={{
                      background:
                        'linear-gradient(155deg, rgba(253,230,138,0.42) 0%, rgba(200,155,60,0.45) 100%)',
                      borderColor: '#FDE68A',
                      color: '#FFFDF5',
                      boxShadow: '0 0 22px rgba(245, 215, 130, 0.5)',
                    }}
                  >
                    <Trophy className="w-3.5 h-3.5 text-[#FFF3CE]" aria-hidden="true" />
                    <span className="font-display text-sm font-extrabold leading-none mt-0.5">
                      {tierPromotion.newTier.roman}
                    </span>
                  </motion.div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#FDE68A]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>New Tier Unlocked</span>
                  </div>

                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0.6, y: 4 }}
                    animate={
                      tierRevealPhase === 'promoted'
                        ? { opacity: 1, y: 0 }
                        : { opacity: 0.75, y: 2 }
                    }
                    transition={{ duration: 0.28 }}
                    className="mt-0.5 font-display text-base font-bold text-[#FFFDF5] leading-tight truncate"
                  >
                    {tierPromotion.newTier.name}
                  </motion.div>

                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#E8D5B5] truncate">
                    <span className="opacity-75 truncate">
                      {tierPromotion.previousTier.name}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[#F5D782] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#FFF3CE] truncate">
                      {tierPromotion.newTier.name}
                    </span>
                  </div>
                </div>
              </div>

              {/* Animated Trophy Threshold Progress Bar */}
              {tierProgressInfo && (
                <div className="relative space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="font-bold text-[#FFF3CE]">
                      {animatedTrophyValue.toLocaleString()} trophies
                    </span>
                    <span className="text-[#E8D5B5]">
                      {tierProgressInfo.nextTier
                        ? `${tierProgressInfo.remaining} to ${tierProgressInfo.nextTier.name}`
                        : 'Pinnacle Tier Reached'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/35 overflow-hidden">
                    <motion.div
                      initial={{ width: '0%' }}
                      animate={{ width: `${Math.max(8, tierProgressInfo.progressPct)}%` }}
                      transition={{
                        delay: prefersReducedMotion ? 0 : 0.35,
                        duration: prefersReducedMotion ? 0.1 : 0.65,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="h-full rounded-full"
                      style={{
                        background:
                          'linear-gradient(90deg, #C89B3C 0%, #FDE68A 70%, #FFFBEB 100%)',
                      }}
                    />
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {isGrandStreak && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden mx-auto max-w-[300px] rounded-2xl border px-4 py-2"
              style={{
                background:
                  'linear-gradient(110deg, rgba(200,155,60,0.28) 0%, rgba(245,215,130,0.22) 50%, rgba(200,155,60,0.28) 100%)',
                borderColor: '#F5D782AA',
                boxShadow: 'inset 0 1px 0 rgba(255,247,222,0.45)',
              }}
            >
              <motion.div
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '220%' }}
                transition={{ duration: 2.1, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-16 -skew-x-12"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,246,214,0.42) 50%, transparent 100%)',
                }}
              />
              <div className="relative flex items-center justify-center gap-2 text-xs font-extrabold tracking-wider uppercase text-[#FFF3CE]">
                <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="font-mono tabular-nums">{winStreak}× Royal Win Streak</span>
                <Sparkles className="w-3.5 h-3.5 text-[#F5D782] shrink-0" />
              </div>
              <div className="relative mt-0.5 text-[11px] font-medium" style={{ color: '#E8D5B5' }}>
                {getRoyalStreakTitle(winStreak)} · Consecutive Reign
              </div>
            </motion.div>
          )}

          <p className="text-xs" style={{ color: theme.textMuted }}>
            {isPassAndPlay ? 'Pass N Play · ' : ''}
            {modeMeta.name} · {gameState.turnCount} turns
          </p>

          {didIWin && winStreak === 2 && (
            <p className="text-[11px] font-semibold" style={{ color: theme.accentPrimary }}>
              2 wins in a row — 1 more victory ignites the Royal Win Streak!
            </p>
          )}
        </div>

        {/* Newly Unlocked Achievement Callouts */}
        {unlockedBadgeDefs.length > 0 && (
          <div className="relative space-y-1.5">
            {unlockedBadgeDefs.map((ach) => (
              <div
                key={ach.id}
                className="px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'rgba(200,155,60,0.16)',
                  borderColor: `${theme.accentPrimary}88`,
                }}
              >
                <span className="flex items-center gap-2 font-bold">
                  <Award className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
                  <span>Badge Unlocked: {ach.title}</span>
                </span>
                <span
                  className="font-mono font-bold tabular-nums"
                  style={{ color: theme.accentPrimary }}
                >
                  +{ach.rewardCoins}c
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Reward Summary */}
        <div className="relative grid grid-cols-2 gap-3">
          <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10 text-center">
            <div className="text-xs" style={{ color: theme.textMuted }}>
              Coins Earned
            </div>
            <div
              className="mt-1 flex items-center justify-center gap-1.5 font-mono text-lg font-bold tabular-nums"
              style={{ color: theme.accentPrimary }}
            >
              <Coins className="w-4 h-4" />
              <span>+{coinsAwarded}</span>
            </div>
          </div>
          <div
            className="rounded-2xl p-3.5 border text-center"
            style={{
              backgroundColor: isTierPromotion
                ? 'rgba(200, 155, 60, 0.14)'
                : 'rgba(255, 255, 255, 0.05)',
              borderColor: isTierPromotion ? '#F5D78288' : 'rgba(255, 255, 255, 0.1)',
            }}
          >
            <div className="text-xs" style={{ color: theme.textMuted }}>
              Trophy Change
            </div>
            <div
              className="mt-1 flex items-center justify-center gap-1.5 font-mono text-lg font-bold tabular-nums"
              style={{
                color: isTierPromotion
                  ? '#FDE68A'
                  : trophiesDelta >= 0
                    ? '#34D399'
                    : '#F87171',
              }}
            >
              <Trophy className="w-4 h-4" />
              <span>{trophiesDelta >= 0 ? `+${trophiesDelta}` : trophiesDelta}</span>
            </div>
          </div>
        </div>

        {/* Standings Table */}
        <div className="relative space-y-2">
          {standings.map((entry) => {
            const house = theme.houses[entry.seat.color];
            const isMe = entry.seat.uid === mySeatUid;
            return (
              <div
                key={entry.seat.color}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border"
                style={{
                  backgroundColor: isMe ? 'rgba(200,155,60,0.12)' : 'rgba(255,255,255,0.03)',
                  borderColor: isMe ? `${theme.accentPrimary}55` : 'rgba(255,255,255,0.07)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="font-mono text-xs font-bold tabular-nums w-5"
                    style={{ color: theme.textMuted }}
                  >
                    #{entry.rank}
                  </span>
                  <PlayerAvatar
                    name={entry.seat.name}
                    avatarId={entry.seat.avatarId}
                    avatarUrl={entry.seat.avatarUrl}
                    size="sm"
                    ringColor={house.base}
                    accentColor={theme.accentPrimary}
                    cornerBadge={entry.teamId || house.symbol}
                    cornerBadgeBg={house.base}
                    cornerBadgeColor={house.text}
                  />
                  <span className="text-sm font-semibold truncate">
                    {entry.seat.name}
                    {isMe ? ' (You)' : ''}
                  </span>
                </div>
                <div
                  className="text-xs font-mono tabular-nums shrink-0"
                  style={{ color: theme.textMuted }}
                >
                  {gameState.mode === 'blitz'
                    ? `${entry.blitzPoints} pts · ${entry.captures} cap`
                    : `${entry.finishedCount}/${gameState.mode === 'rush' ? 2 : 4} home · ${entry.captures} cap`}
                </div>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="relative grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title</span>
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
            style={{
              backgroundColor: theme.accentPrimary,
              color: theme.accentText,
            }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
