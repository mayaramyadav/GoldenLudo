'use client';

import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Coins, Crown, Flame, Gift, X } from 'lucide-react';
import { BoardTheme } from '@/lib/themes';
import {
  DAILY_STREAK_REWARDS,
  DailyChallengeDef,
  canClaimDailyStreakReward,
  getDailyChallengesForDate,
  getDailyStreakBonusCoins,
  getNextStreakMilestoneBonus,
  getTodayDateKey,
} from '@/lib/challenges';
import { PlayerProfile } from '@/lib/storage-sync';

interface ChallengesSheetProps {
  open: boolean;
  profile: PlayerProfile;
  theme: BoardTheme;
  onClaimReward: (challenge: DailyChallengeDef) => void;
  onClaimDailyStreak: () => void;
  onClose: () => void;
}

export const ChallengesSheet: React.FC<ChallengesSheetProps> = ({
  open,
  profile,
  theme,
  onClaimReward,
  onClaimDailyStreak,
  onClose,
}) => {
  if (!open) return null;

  const today = getTodayDateKey();
  const challenges = getDailyChallengesForDate(today);
  const progressMap =
    profile.dailyProgress.dateKey === today ? profile.dailyProgress.progress : {};
  const claimedIds =
    profile.dailyProgress.dateKey === today ? profile.dailyProgress.claimedIds : [];

  const streakDay = Math.max(1, profile.streak || 1);
  const bestStreak = Math.max(streakDay, profile.longestStreak || 1);
  const dailyStreakClaimable = canClaimDailyStreakReward(profile.lastDailyRewardDate, today);
  const todayStreakCoins = getDailyStreakBonusCoins(streakDay);
  const activeTierDay = Math.min(DAILY_STREAK_REWARDS.length, streakDay);
  const { nextDay, nextCoins } = getNextStreakMilestoneBonus(streakDay, !dailyStreakClaimable);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5" style={{ color: theme.accentPrimary }} />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Daily Streak &amp; Quests
              </h2>
              <p className="text-xs font-mono tabular-nums" style={{ color: theme.textMuted }}>
                {today} · Best: {bestStreak}d
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold tabular-nums shrink-0"
              style={{ color: theme.accentPrimary }}
            >
              <Coins className="w-4 h-4" />
              <span>{profile.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close daily challenges"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content: Daily Login Streak Ladder + Daily Quests */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Escalating 7-Day Daily Streak Reward Ladder */}
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{
              backgroundColor: dailyStreakClaimable
                ? 'rgba(200, 155, 60, 0.12)'
                : 'rgba(0, 0, 0, 0.22)',
              borderColor: dailyStreakClaimable
                ? `${theme.accentPrimary}88`
                : 'rgba(255, 255, 255, 0.1)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.16)',
                    borderColor: 'rgba(245, 158, 11, 0.4)',
                  }}
                >
                  <Flame className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold leading-tight">
                    Day {streakDay} Login Streak
                  </div>
                  <div className="text-[11px] leading-snug" style={{ color: theme.textMuted }}>
                    {dailyStreakClaimable
                      ? `Claim today’s +${todayStreakCoins} coin streak bonus`
                      : `Claimed today · Day ${nextDay} grants +${nextCoins} coins`}
                  </div>
                </div>
              </div>

              {dailyStreakClaimable ? (
                <button
                  type="button"
                  onClick={onClaimDailyStreak}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
                  style={{
                    backgroundColor: theme.accentPrimary,
                    color: theme.accentText,
                  }}
                >
                  Claim +{todayStreakCoins}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0 whitespace-nowrap">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Claimed</span>
                </span>
              )}
            </div>

            {/* 7-Day Escalating Coin Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {DAILY_STREAK_REWARDS.map((tier) => {
                const isPast = tier.day < activeTierDay;
                const isToday = tier.day === activeTierDay;
                const isClaimedTile = isPast || (isToday && !dailyStreakClaimable);
                const isReadyTile = isToday && dailyStreakClaimable;

                return (
                  <div
                    key={tier.day}
                    className="min-w-0 rounded-xl px-0.5 py-1.5 sm:px-1 sm:py-2 border flex flex-col items-center justify-center text-center gap-0.5 transition-colors"
                    style={{
                      backgroundColor: isReadyTile
                        ? `${theme.accentPrimary}2E`
                        : isClaimedTile
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(255, 255, 255, 0.03)',
                      borderColor: isReadyTile
                        ? theme.accentPrimary
                        : isClaimedTile
                          ? 'rgba(52, 211, 153, 0.4)'
                          : 'rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <span
                      className="text-[9px] sm:text-[10px] font-medium leading-none"
                      style={{
                        color: isReadyTile
                          ? theme.textPrimary
                          : isClaimedTile
                            ? '#6EE7B7'
                            : theme.textMuted,
                      }}
                    >
                      D{tier.day}
                      {tier.isGrand ? '+' : ''}
                    </span>
                    {isClaimedTile ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 my-0.5" />
                    ) : tier.isGrand ? (
                      <Crown
                        className="w-3.5 h-3.5 my-0.5"
                        style={{ color: isReadyTile ? theme.accentPrimary : '#B9A690' }}
                      />
                    ) : (
                      <Coins
                        className="w-3 h-3 my-0.5"
                        style={{ color: isReadyTile ? theme.accentPrimary : '#B9A690' }}
                      />
                    )}
                    <span
                      className="font-mono text-[9px] sm:text-[10px] font-bold tabular-nums leading-none"
                      style={{
                        color: isReadyTile
                          ? theme.accentPrimary
                          : isClaimedTile
                            ? '#A7F3D0'
                            : theme.textMuted,
                      }}
                    >
                      +{tier.coins}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: theme.textMuted }}>
              <span>Today&apos;s Quests</span>
              <span>Offline &amp; online progress</span>
            </div>
          {challenges.map((quest) => {
            const currentVal = Math.min(quest.target, progressMap[quest.metric] || 0);
            const pct = Math.round((currentVal / quest.target) * 100);
            const completed = currentVal >= quest.target;
            const claimed = claimedIds.includes(quest.id);

            return (
              <div
                key={quest.id}
                className="rounded-2xl p-4 border space-y-3"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderColor:
                    completed && !claimed
                      ? `${theme.accentPrimary}88`
                      : 'rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">{quest.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                      {quest.description}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-1 font-mono text-xs font-bold tabular-nums shrink-0"
                    style={{ color: theme.accentPrimary }}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>+{quest.rewardCoins}</span>
                  </div>
                </div>

                {/* Progress Bar & Action */}
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums mb-1.5" style={{ color: theme.textMuted }}>
                      <span>Progress</span>
                      <span>
                        {currentVal} / {quest.target}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? '#22C55E' : theme.accentPrimary,
                        }}
                      />
                    </div>
                  </div>

                  {claimed ? (
                    <div className="flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Claimed</span>
                    </div>
                  ) : completed ? (
                    <button
                      type="button"
                      onClick={() => onClaimReward(quest)}
                      className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform"
                      style={{
                        backgroundColor: theme.accentPrimary,
                        color: theme.accentText,
                      }}
                    >
                      Claim +{quest.rewardCoins}
                    </button>
                  ) : (
                    <span
                      className="text-xs font-mono tabular-nums shrink-0"
                      style={{ color: theme.textMuted }}
                    >
                      {pct}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
