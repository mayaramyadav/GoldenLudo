'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Coins,
  Cpu,
  Dices,
  Flame,
  Gift,
  Globe,
  HeartHandshake,
  HelpCircle,
  LogIn,
  LogOut,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import heroBackdrop from '@/src/assets/images/loodu_royal_hero_backdrop_1795867312487.jpg';
import { BoardTheme, PlayerColor } from '@/lib/themes';
import {
  BotDifficulty,
  GAME_MODE_META,
  GameMode,
  getSeatsForCount,
} from '@/lib/ludo-engine';
import { PlayerProfile, SavedOfflineMatch } from '@/lib/storage-sync';
import {
  DAILY_STREAK_REWARDS,
  canClaimDailyStreakReward,
  getDailyChallengesForDate,
  getDailyStreakBonusCoins,
  getNextStreakMilestoneBonus,
} from '@/lib/challenges';
import { RoyalCrestLogo } from './RoyalCrestLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { PlayerAvatar } from './PlayerAvatar';
import { NetworkLatencyIndicator } from './NetworkLatencyIndicator';
import { NetworkLatencyState } from '@/hooks/use-network-latency';

export interface PassAndPlaySeatConfig {
  color: PlayerColor;
  name: string;
  isBot: boolean;
}

interface TitleScreenProps {
  profile: PlayerProfile;
  todayKey?: string;
  theme: BoardTheme;
  isSignedIn: boolean;
  isOnline: boolean;
  latency: NetworkLatencyState;
  syncing: boolean;
  muted: boolean;
  savedOfflineMatch: SavedOfflineMatch | null;
  busyMessage: string | null;
  errorBanner: string | null;
  onToggleMute: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onStartOffline: (mode: GameMode, playerCount: 2 | 3 | 4, difficulty: BotDifficulty) => void;
  onStartPassAndPlay: (mode: GameMode, seatConfigs: PassAndPlaySeatConfig[]) => void;
  onResumeOffline: () => void;
  onStartQuickMatch: (mode: GameMode, playerCount: 2 | 4) => void;
  onCreatePrivateRoom: (mode: GameMode, playerCount: 2 | 4) => void;
  onJoinPrivateRoom: (code: string) => void;
  onOpenLeaderboard: () => void;
  onOpenChallenges: () => void;
  onOpenThemes: () => void;
  onOpenRules: () => void;
  onOpenProfile: () => void;
  onOpenSpinWheel: () => void;
  onClaimDailyStreak: () => void;
}

type LobbyModeCard = 'online' | 'friends' | 'computer' | 'passnplay';

const DEFAULT_PASS_NAMES: Record<PlayerColor, string> = {
  red: 'Player 1',
  green: 'Player 2',
  yellow: 'Player 3',
  blue: 'Player 4',
};

const FORMAT_LIST: GameMode[] = ['classic', 'rush', 'powerup', 'team', 'blitz'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  todayKey = '',
  theme,
  isSignedIn,
  isOnline,
  latency,
  syncing,
  muted,
  savedOfflineMatch,
  busyMessage,
  errorBanner,
  onToggleMute,
  onSignIn,
  onSignOut,
  onStartOffline,
  onStartPassAndPlay,
  onResumeOffline,
  onStartQuickMatch,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onOpenLeaderboard,
  onOpenChallenges,
  onOpenThemes,
  onOpenRules,
  onOpenProfile,
  onOpenSpinWheel,
  onClaimDailyStreak,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCard, setSelectedCard] = useState<LobbyModeCard>('online');
  const [mode, setMode] = useState<GameMode>('classic');
  const [onlineCount, setOnlineCount] = useState<2 | 4>(4);
  const [localCount, setLocalCount] = useState<2 | 3 | 4>(4);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('tactical');
  const [joinCode, setJoinCode] = useState('');
  const [passNames, setPassNames] = useState<Record<PlayerColor, string>>({
    red: profile.displayName || 'Player 1',
    green: 'Player 2',
    yellow: 'Player 3',
    blue: 'Player 4',
  });
  const [passBots, setPassBots] = useState<Record<PlayerColor, boolean>>({
    red: false,
    green: false,
    yellow: false,
    blue: false,
  });

  // Daily progress, login streak bonus & spin availability (uses client-hydrated todayKey to stay SSR-safe)
  const today = todayKey;
  const dailyList = today ? getDailyChallengesForDate(today) : [];
  const progressMap =
    today && profile.dailyProgress.dateKey === today ? profile.dailyProgress.progress : {};
  const claimedIds =
    today && profile.dailyProgress.dateKey === today ? profile.dailyProgress.claimedIds : [];
  const dailyStreakDay = Math.max(1, profile.streak || 1);
  const dailyStreakClaimable = canClaimDailyStreakReward(profile.lastDailyRewardDate, today);
  const todayStreakBonus = getDailyStreakBonusCoins(dailyStreakDay);
  const { nextDay: nextStreakDay, nextCoins: nextStreakCoins } = getNextStreakMilestoneBonus(
    dailyStreakDay,
    !dailyStreakClaimable
  );
  const activeStreakStep = Math.min(DAILY_STREAK_REWARDS.length, dailyStreakDay);
  const isMajorStreakMilestone =
    dailyStreakDay === 3 || dailyStreakDay === 5 || dailyStreakDay >= 7;
  const shouldPulseStreak = dailyStreakClaimable && !prefersReducedMotion;
  const questClaimableCount = dailyList.filter(
    (c) => (progressMap[c.metric] || 0) >= c.target && !claimedIds.includes(c.id)
  ).length;
  const claimableCount = questClaimableCount + (dailyStreakClaimable ? 1 : 0);
  const spinAvailable = Boolean(today) && profile.lastSpinDate !== today;

  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((Math.min(profile.wins, profile.gamesPlayed) / profile.gamesPlayed) * 100)
      : 0;

  const isTeamMode = mode === 'team';
  const effectiveLocalCount: 2 | 3 | 4 = isTeamMode ? 4 : localCount;
  const effectiveOnlineCount: 2 | 4 = isTeamMode ? 4 : onlineCount;
  const activePassColors = getSeatsForCount(effectiveLocalCount);
  const activeFormatMeta = GAME_MODE_META[mode];

  const handlePrimaryPlay = () => {
    if (selectedCard === 'computer') {
      onStartOffline(mode, effectiveLocalCount, difficulty);
    } else if (selectedCard === 'passnplay') {
      const seatConfigs: PassAndPlaySeatConfig[] = activePassColors.map((color, idx) => ({
        color,
        name:
          (passNames[color] || DEFAULT_PASS_NAMES[color]).trim() ||
          `Player ${idx + 1}`,
        isBot: idx === 0 ? false : !!passBots[color],
      }));
      onStartPassAndPlay(mode, seatConfigs);
    } else if (selectedCard === 'online') {
      onStartQuickMatch(mode, effectiveOnlineCount);
    } else {
      if (joinCode.trim().length >= 6) {
        onJoinPrivateRoom(joinCode);
      } else {
        onCreatePrivateRoom(mode, effectiveOnlineCount);
      }
    }
  };

  const isOnlineCard = selectedCard === 'online' || selectedCard === 'friends';

  const modeCards: {
    id: LobbyModeCard;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    jewel: string;
    jewelTint: string;
  }[] = [
    {
      id: 'online',
      title: 'Play Online',
      subtitle: 'Global live match',
      icon: Globe,
      jewel: '#2E6BC6',
      jewelTint: 'rgba(46, 107, 198, 0.22)',
    },
    {
      id: 'friends',
      title: 'Play With Friends',
      subtitle: 'Room code & invite',
      icon: HeartHandshake,
      jewel: '#C83A3A',
      jewelTint: 'rgba(200, 58, 58, 0.22)',
    },
    {
      id: 'computer',
      title: 'Computer',
      subtitle: 'VS offline AI bots',
      icon: Cpu,
      jewel: '#1E8A5B',
      jewelTint: 'rgba(30, 138, 91, 0.22)',
    },
    {
      id: 'passnplay',
      title: 'Pass N Play',
      subtitle: 'Local 2–4 players',
      icon: Users,
      jewel: '#C89B3C',
      jewelTint: 'rgba(200, 155, 60, 0.24)',
    },
  ];

  const renderFormatIcon = (fmt: GameMode) => {
    switch (fmt) {
      case 'rush':
        return <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentPrimary }} />;
      case 'powerup':
        return <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: '#34D399' }} />;
      case 'team':
        return <Users className="w-3.5 h-3.5 shrink-0" style={{ color: '#60A5FA' }} />;
      case 'blitz':
        return <Timer className="w-3.5 h-3.5 shrink-0" style={{ color: '#F59E0B' }} />;
      default:
        return <Dices className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentPrimary }} />;
    }
  };

  return (
    <div
      className="relative min-h-dvh w-full flex flex-col justify-between overflow-x-hidden"
      style={{ background: theme.arenaGradient, color: theme.textPrimary }}
    >
      {/* Atmospheric Key-Art Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <Image
          src={heroBackdrop}
          alt="Handcrafted walnut and brass Royal Heritage Ludo tabletop"
          fill
          priority
          sizes="100vw"
          referrerPolicy="no-referrer"
          className="object-cover object-right opacity-55 sm:opacity-65 scale-[1.02]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(20,13,10,0.96) 0%, rgba(20,13,10,0.86) 44%, rgba(20,13,10,0.52) 76%, rgba(20,13,10,0.82) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(20,13,10,0.72) 0%, transparent 25%, transparent 72%, rgba(16,10,8,0.96) 100%)',
          }}
        />
      </div>

      {/* Compact Top Perimeter Utility Bar */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-3 sm:px-8 pt-safe pb-2 flex items-center justify-between gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Open player profile, avatar, and statistics"
          title="View Player Profile, Avatar & Stats"
          className="min-h-[44px] -ml-1 px-1.5 sm:px-2 rounded-xl hover:bg-white/8 flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm font-mono tabular-nums min-w-0 transition-colors cursor-pointer"
        >
          <PlayerAvatar
            name={profile.displayName}
            avatarId={profile.avatarId}
            avatarUrl={profile.avatarUrl}
            size="sm"
            accentColor={theme.accentPrimary}
          />
          <span className="flex items-center gap-1 sm:gap-1.5 font-bold" style={{ color: theme.accentPrimary }}>
            <Coins className="w-4 h-4 shrink-0" />
            <span>{profile.coins.toLocaleString('en-US')}</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline opacity-35">·</span>
          <span className="hidden sm:flex items-center gap-1.5 text-[#F7F0E3]">
            <Trophy className="w-4 h-4 shrink-0 text-[#C89B3C]" />
            <span>{profile.trophies.toLocaleString('en-US')}</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline opacity-35">·</span>
          <motion.span
            animate={
              shouldPulseStreak
                ? { scale: [1, 1.08, 1], opacity: [0.88, 1, 0.88] }
                : { scale: 1, opacity: 1 }
            }
            transition={
              shouldPulseStreak
                ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
            }
            className="hidden sm:flex items-center gap-1 font-bold text-amber-300"
            title={`Day ${dailyStreakDay} Daily Login Streak${dailyStreakClaimable ? ` (+${todayStreakBonus} coins ready)` : ''}`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{dailyStreakDay}d</span>
          </motion.span>
          {profile.winStreak >= 2 && (
            <>
              <span aria-hidden="true" className="hidden md:inline opacity-35">·</span>
              <span
                className="hidden md:flex items-center gap-1 text-[#D8C9B8]"
                title="Consecutive Win Streak"
              >
                <span>{profile.winStreak}W</span>
              </span>
            </>
          )}
        </button>

        {/* Utility Affordances */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Daily Royal Spin Trigger (Accessible on Mobile & Desktop) */}
          <button
            type="button"
            onClick={onOpenSpinWheel}
            aria-label="Open Daily Royal Spin Wheel"
            title="Daily Royal Spin Wheel"
            className="relative min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: spinAvailable ? 'rgba(200, 155, 60, 0.2)' : 'rgba(255,255,255,0.08)',
              borderColor: spinAvailable ? theme.accentPrimary : 'rgba(255,255,255,0.12)',
              color: spinAvailable ? '#FFF3CE' : theme.textMuted,
            }}
          >
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
            <span className="hidden sm:inline">Spin</span>
            {spinAvailable && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 sm:static w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: '#34D399' }}
              />
            )}
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onOpenRules}
            aria-label="How to play Loodu Royale"
            title="How to play"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" style={{ color: theme.accentPrimary }} />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#B9A690]" /> : <Volume2 className="w-4 h-4 text-[#F7F0E3]" />}
          </button>

          <NetworkLatencyIndicator
            latency={latency}
            variant="hud"
            showQualityLabel={false}
            mutedColor={theme.textMuted}
            className="hidden md:inline-flex"
          />

          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Signed in as ${profile.displayName}. Tap to sign out.`}
              title={`Signed in as ${profile.displayName}. Tap to sign out.`}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 flex items-center justify-center gap-1.5 sm:gap-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {isOnline ? (
                <Cloud className={`w-4 h-4 text-emerald-400 shrink-0 ${syncing ? 'animate-pulse' : ''}`} />
              ) : (
                <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span className="hidden sm:inline max-w-[120px] truncate">{profile.displayName}</span>
              <LogOut className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={!isOnline}
              aria-label="Sign in to sync account"
              title="Sync Account"
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 flex items-center justify-center gap-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#C89B3C] shrink-0" />
              <span className="hidden sm:inline">Sync Account</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Title Stage */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-8 pt-2 pb-20 sm:py-6 lg:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-10 items-center">
        {/* Left Zone: Brand Crest & Desktop Retention Hub */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-3 sm:space-y-5 lg:space-y-6"
        >
          <div className="flex items-center justify-between gap-3">
            <RoyalCrestLogo accentColor={theme.accentPrimary} />
          </div>

          <p className="hidden sm:block max-w-lg text-sm sm:text-base text-[#D8C9B8] leading-relaxed">
            Roll the 3D ivory die across walnut and brass. Play Classic, Quick Rush, Royal Power-Ups, 2v2 Team-Up, or 5-Minute Blitz online, with friends, or offline.
          </p>

          {/* Visual Daily Login Streak Indicator & Escalating Bonus Strip */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden w-full max-w-xl rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 backdrop-blur-sm transition-colors"
            style={{
              backgroundColor: dailyStreakClaimable
                ? 'rgba(44, 30, 18, 0.9)'
                : 'rgba(30, 20, 15, 0.82)',
              borderColor: dailyStreakClaimable
                ? isMajorStreakMilestone
                  ? '#F5D782CC'
                  : `${theme.accentPrimary}AA`
                : 'rgba(255, 255, 255, 0.11)',
              boxShadow: dailyStreakClaimable
                ? `0 10px 28px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(253, 230, 138, 0.22)`
                : undefined,
            }}
          >
            {/* Subtle Golden Ambient Pulse Wash When Daily Milestone Bonus Is Ready */}
            {dailyStreakClaimable && (
              <>
                <motion.div
                  aria-hidden="true"
                  animate={
                    shouldPulseStreak
                      ? { opacity: [0.14, 0.36, 0.14], scale: [0.98, 1.03, 0.98] }
                      : { opacity: 0.2, scale: 1 }
                  }
                  transition={
                    shouldPulseStreak
                      ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.2 }
                  }
                  className="pointer-events-none absolute inset-0 rounded-2xl"
                  style={{
                    background: `radial-gradient(ellipse at 18% 50%, rgba(253, 230, 138, 0.42) 0%, ${theme.accentPrimary}22 46%, transparent 78%)`,
                  }}
                />
                {shouldPulseStreak && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ x: '-140%' }}
                    animate={{ x: '260%' }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      repeatDelay: 3.2,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255, 246, 214, 0.16) 50%, transparent 100%)',
                    }}
                  />
                )}
              </>
            )}

            <button
              type="button"
              onClick={onOpenChallenges}
              aria-label="Inspect 7-day daily streak bonus ladder"
              className="relative z-10 flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
            >
              <div className="relative w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center">
                {shouldPulseStreak && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [0.96, 1.32, 0.96], opacity: [0.62, 0, 0.62] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-0 rounded-xl border"
                    style={{ borderColor: '#FDE68A' }}
                  />
                )}
                <motion.div
                  animate={
                    shouldPulseStreak
                      ? { scale: [1, 1.06, 1] }
                      : { scale: 1 }
                  }
                  transition={
                    shouldPulseStreak
                      ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.2 }
                  }
                  className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: dailyStreakClaimable
                      ? `${theme.accentPrimary}2C`
                      : 'rgba(245, 158, 11, 0.12)',
                    borderColor: dailyStreakClaimable
                      ? '#F5D782AA'
                      : 'rgba(245, 158, 11, 0.35)',
                    boxShadow: dailyStreakClaimable
                      ? '0 0 14px rgba(245, 215, 130, 0.28)'
                      : undefined,
                  }}
                >
                  <Flame
                    className="w-4 h-4 sm:w-5 sm:h-5"
                    style={{ color: dailyStreakClaimable ? '#FDE68A' : '#FBBF24' }}
                  />
                </motion.div>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-bold text-[#F7F0E3] whitespace-nowrap">
                    Day {dailyStreakDay} Streak
                  </span>
                  <span aria-hidden="true" className="text-xs opacity-35">
                    ·
                  </span>
                  <span
                    className="text-[11px] font-mono tabular-nums truncate"
                    style={{
                      color: dailyStreakClaimable ? '#FDE68A' : '#B9A690',
                    }}
                  >
                    {dailyStreakClaimable
                      ? isMajorStreakMilestone
                        ? `Milestone +${todayStreakBonus}c ready`
                        : `+${todayStreakBonus} coins ready`
                      : `Next Day ${nextStreakDay}: +${nextStreakCoins}c`}
                  </span>
                </div>

                {/* 7-Day Escalating Progress Segments */}
                <div
                  className="grid grid-cols-7 gap-1 max-w-[210px]"
                  aria-label={`Daily streak progress: day ${activeStreakStep} of 7`}
                >
                  {DAILY_STREAK_REWARDS.map((tier) => {
                    const isPast = tier.day < activeStreakStep;
                    const isCurrent = tier.day === activeStreakStep;
                    const isFilled = isPast || (isCurrent && !dailyStreakClaimable);
                    const isReady = isCurrent && dailyStreakClaimable;
                    return (
                      <motion.span
                        key={tier.day}
                        animate={
                          isReady && shouldPulseStreak
                            ? { opacity: [0.65, 1, 0.65], scaleY: [1, 1.35, 1] }
                            : { opacity: 1, scaleY: 1 }
                        }
                        transition={
                          isReady && shouldPulseStreak
                            ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
                            : { duration: 0.2 }
                        }
                        className="h-1.5 rounded-full transition-colors"
                        style={{
                          backgroundColor: isFilled
                            ? '#34D399'
                            : isReady
                              ? '#FDE68A'
                              : 'rgba(255, 255, 255, 0.14)',
                          boxShadow: isReady ? '0 0 8px rgba(253, 230, 138, 0.7)' : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </button>

            {dailyStreakClaimable ? (
              <div className="relative z-10 shrink-0">
                {shouldPulseStreak && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.07, 1], opacity: [0.22, 0.56, 0.22] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute -inset-0.5 rounded-xl blur-[3px]"
                    style={{ backgroundColor: '#FDE68A' }}
                  />
                )}
                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  onClick={onClaimDailyStreak}
                  className="relative min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer border border-white/25"
                  style={{
                    background: `linear-gradient(180deg, #F5D782 0%, ${theme.accentPrimary} 100%)`,
                    color: theme.accentText,
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.45)',
                  }}
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>Claim +{todayStreakBonus}</span>
                </motion.button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenChallenges}
                aria-label="Daily streak reward claimed — view 7-day ladder"
                className="relative z-10 min-h-[44px] px-2.5 sm:px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Claimed</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </button>
            )}
          </motion.div>

          {/* Resume Interrupted Offline / Pass N Play Match */}
          {savedOfflineMatch && (
            <button
              type="button"
              onClick={onResumeOffline}
              className="w-full sm:w-auto min-h-[46px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/16 border border-[#C89B3C]/45 flex items-center justify-center sm:justify-start gap-2.5 text-xs sm:text-sm font-semibold text-[#F7F0E3] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#C89B3C] shrink-0" />
              <span className="truncate">
                Resume {savedOfflineMatch.isPassAndPlay ? 'Pass N Play' : 'Offline'}{' '}
                {(GAME_MODE_META[savedOfflineMatch.mode] || GAME_MODE_META.classic).shortName} Match
              </span>
            </button>
          )}

          {/* Retention & Progression Triggers (Desktop Grid) */}
          <div className="hidden lg:grid grid-cols-2 xl:grid-cols-4 gap-3 max-w-xl pt-1">
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[68px] p-3 rounded-2xl bg-[#241812]/90 hover:bg-[#2F2018] border border-white/10 flex flex-col items-start justify-between text-left transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" style={{ color: theme.accentPrimary }} />
              <div>
                <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">Profile</div>
                <div className="text-[11px] font-mono tabular-nums text-[#B9A690]">
                  {winRate}% · {profile.achievements.length}/8
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="min-h-[68px] p-3 rounded-2xl bg-[#241812]/90 hover:bg-[#2F2018] border border-white/10 flex flex-col items-start justify-between text-left transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4" style={{ color: theme.accentPrimary }} />
              <div>
                <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">Rankings</div>
                <div className="text-[11px] font-mono tabular-nums text-[#B9A690]">
                  {profile.wins} wins
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenChallenges}
              className="relative min-h-[68px] p-3 rounded-2xl bg-[#241812]/90 hover:bg-[#2F2018] border flex flex-col items-start justify-between text-left transition-colors cursor-pointer"
              style={{
                borderColor: claimableCount > 0 ? `${theme.accentPrimary}88` : 'rgba(255,255,255,0.1)',
              }}
            >
              <div className="w-full flex items-center justify-between">
                <Gift className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                {claimableCount > 0 && (
                  <span
                    className="text-[11px] font-mono font-bold tabular-nums"
                    style={{ color: theme.accentPrimary }}
                  >
                    {claimableCount} ready
                  </span>
                )}
              </div>
              <div>
                <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">Quests</div>
                <div className="text-[11px] text-[#B9A690]">Daily coins</div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenThemes}
              className="min-h-[68px] p-3 rounded-2xl bg-[#241812]/90 hover:bg-[#2F2018] border border-white/10 flex flex-col items-start justify-between text-left transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4" style={{ color: theme.accentPrimary }} />
              <div>
                <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">Vault</div>
                <div className="text-[11px] font-mono tabular-nums text-[#B9A690]">
                  Boards · Dice · Pawns
                </div>
              </div>
            </button>
          </div>
        </motion.section>

        {/* Right Zone: Match Deck */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 w-full max-w-lg mx-auto lg:ml-auto rounded-3xl p-4 sm:p-6 border space-y-3.5 sm:space-y-4 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: `${theme.panelBg}F2`,
            borderColor: theme.panelBorder,
            boxShadow: '0 24px 54px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,255,255,0.08)',
          }}
        >
          {/* Iconic 2x2 Play Mode Selector Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {modeCards.map((card) => {
              const Icon = card.icon;
              const active = selectedCard === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedCard(card.id)}
                  className="relative overflow-hidden min-h-[76px] p-3 sm:p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all active:scale-[0.98] cursor-pointer"
                  style={{
                    backgroundColor: active ? card.jewelTint : 'rgba(255,255,255,0.035)',
                    borderColor: active ? theme.accentPrimary : 'rgba(255,255,255,0.1)',
                    boxShadow: active
                      ? `inset 0 1px 0 rgba(255,255,255,0.22), 0 0 0 1px ${theme.accentPrimary}55, 0 10px 22px rgba(0,0,0,0.34)`
                      : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  }}
                >
                  <div
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border transition-transform"
                    style={{
                      backgroundColor: active ? card.jewel : card.jewelTint,
                      borderColor: active ? 'rgba(255,255,255,0.35)' : `${card.jewel}55`,
                      color: active ? '#FFFDF8' : '#F7F0E3',
                      boxShadow: active ? `0 6px 14px ${card.jewel}55` : 'none',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                      {card.title}
                    </div>
                    <div
                      className="mt-0.5 text-[11px] truncate"
                      style={{ color: active ? theme.textPrimary : theme.textMuted }}
                    >
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 5-Format Selector: Classic, Quick Rush, Power-Ups, 2v2 Team, 5m Blitz */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: theme.textMuted }}>
                Game Format
              </span>
              <span className="text-[11px] font-semibold" style={{ color: theme.accentPrimary }}>
                {activeFormatMeta.tagline}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {FORMAT_LIST.map((fmt) => {
                const meta = GAME_MODE_META[fmt];
                const active = mode === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setMode(fmt)}
                    className="min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? 'rgba(200,155,60,0.18)'
                        : 'rgba(255,255,255,0.03)',
                      borderColor: active ? theme.accentPrimary : 'rgba(255,255,255,0.1)',
                    }}
                  >
                    {renderFormatIcon(fmt)}
                    <span className="text-xs font-bold truncate">{meta.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Mode Configuration */}
          {selectedCard === 'passnplay' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: theme.textMuted }}>
                  {isTeamMode ? '2v2 Teams Locked (4P)' : 'Local Players'}
                </span>
                {isTeamMode ? (
                  <span className="text-[11px] font-semibold" style={{ color: theme.accentPrimary }}>
                    Red+Yellow vs Green+Blue
                  </span>
                ) : (
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
                    {([2, 3, 4] as (2 | 3 | 4)[]).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setLocalCount(count)}
                          className="min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor:
                              localCount === count ? 'rgba(255,255,255,0.14)' : 'transparent',
                            color: localCount === count ? theme.textPrimary : theme.textMuted,
                          }}
                        >
                          {count}P
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activePassColors.map((color, idx) => {
                    const house = theme.houses[color];
                    const seatIsBot = idx > 0 && !!passBots[color];
                    return (
                      <div
                        key={color}
                        className="min-h-[48px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/30 border border-white/10"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                          style={{ backgroundColor: house.base, color: house.text }}
                        >
                          {isTeamMode ? (color === 'red' || color === 'yellow' ? 'A' : 'B') : house.symbol}
                        </span>
                        <input
                          type="text"
                          maxLength={18}
                          value={passNames[color]}
                          onChange={(e) =>
                            setPassNames((prev) => ({ ...prev, [color]: e.target.value }))
                          }
                          aria-label={`${house.name} player name`}
                          placeholder={`Player ${idx + 1}`}
                          className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#F7F0E3] placeholder:text-white/30 focus:outline-none"
                        />
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPassBots((prev) => ({ ...prev, [color]: !prev[color] }))
                            }
                            title={seatIsBot ? 'Switch seat to Human' : 'Switch seat to AI Bot'}
                            className="min-h-[40px] px-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                            style={{
                              color: seatIsBot ? theme.accentPrimary : theme.textMuted,
                            }}
                          >
                            {seatIsBot ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
                            <span>{seatIsBot ? 'AI' : 'Human'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
                    Table Size
                  </div>
                  {isTeamMode ? (
                    <div
                      className="min-h-[48px] px-3 rounded-xl bg-black/25 border border-white/10 flex flex-col justify-center"
                      style={{ color: theme.textPrimary }}
                    >
                      <div className="text-xs font-bold">4 Players (2v2)</div>
                      <div className="text-[10px]" style={{ color: theme.textMuted }}>
                        R+Y vs G+B Allies
                      </div>
                    </div>
                  ) : selectedCard === 'computer' ? (
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
                      {([2, 3, 4] as (2 | 3 | 4)[]).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setLocalCount(count)}
                          className="min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor:
                              localCount === count ? 'rgba(255,255,255,0.14)' : 'transparent',
                            color: localCount === count ? theme.textPrimary : theme.textMuted,
                          }}
                        >
                          {count}P
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/25">
                      {([2, 4] as (2 | 4)[]).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setOnlineCount(count)}
                          className="min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor:
                              onlineCount === count ? 'rgba(255,255,255,0.14)' : 'transparent',
                            color: onlineCount === count ? theme.textPrimary : theme.textMuted,
                          }}
                        >
                          {count} Players
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedCard === 'computer' ? (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
                      Computer Skill
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/25">
                      {(['casual', 'tactical'] as BotDifficulty[]).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setDifficulty(diff)}
                          className="min-h-[44px] rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor:
                              difficulty === diff ? 'rgba(255,255,255,0.14)' : 'transparent',
                            color: difficulty === diff ? theme.textPrimary : theme.textMuted,
                          }}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                  </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium" style={{ color: theme.textMuted }}>
                      Online Status
                    </span>
                    <NetworkLatencyIndicator
                      latency={latency}
                      variant="inline"
                      mutedColor={theme.textMuted}
                    />
                  </div>
                  <div
                    className="min-h-[48px] px-3 rounded-xl bg-black/25 flex items-center text-xs leading-tight"
                    style={{ color: theme.textMuted }}
                  >
                    {!isOnline
                      ? 'Offline — try Computer or Pass N Play'
                      : isSignedIn
                        ? 'Live matchmaking ready'
                        : 'Google sign-in opens on start'}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Play With Friends: Join by Room Code Input */}
          {selectedCard === 'friends' && (
            <div className="space-y-1.5">
              <label
                htmlFor="join-room-code"
                className="block text-xs font-medium"
                style={{ color: theme.textMuted }}
              >
                Enter friend&apos;s 6-character code, or leave blank to create a room
              </label>
              <div className="flex gap-2">
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="E.G. ROY482"
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-black/35 border border-white/15 font-mono text-sm tracking-[0.22em] uppercase text-[#F7F0E3] placeholder:text-white/25 focus:outline-none focus:border-[#C89B3C]"
                />
                {joinCode.length === 6 && (
                  <button
                    type="button"
                    disabled={!!busyMessage || !isOnline}
                    onClick={() => onJoinPrivateRoom(joinCode)}
                    className="min-h-[46px] px-4 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: theme.accentPrimary,
                      color: theme.accentText,
                    }}
                  >
                    Join
                  </button>
                )}
              </div>
            </div>
          )}

          {errorBanner && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {errorBanner}
            </div>
          )}

          {/* Primary Launch CTA */}
          <button
            type="button"
            disabled={!!busyMessage || (isOnlineCard && !isOnline)}
            onClick={handlePrimaryPlay}
            className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl text-base font-bold flex items-center justify-center gap-2.5 shadow-lg active:scale-[0.98] transition-transform disabled:opacity-55 cursor-pointer border border-white/20"
            style={{
              background: `linear-gradient(180deg, ${theme.accentPrimary} 0%, ${theme.accentPrimary}E0 100%)`,
              color: theme.accentText,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 14px 30px ${theme.accentPrimary}42`,
            }}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>
              {busyMessage
                ? busyMessage
                : selectedCard === 'online'
                  ? `Play Online (${activeFormatMeta.shortName})`
                  : selectedCard === 'friends'
                    ? joinCode.length === 6
                      ? `Join Friend Room ${joinCode}`
                      : `Create ${activeFormatMeta.shortName} Room`
                    : selectedCard === 'computer'
                      ? `Play ${activeFormatMeta.shortName} (${effectiveLocalCount}P)`
                      : `Pass N Play · ${activeFormatMeta.shortName}`}
            </span>
          </button>
        </motion.section>
      </main>

      {/* Desktop Control-Hint Footer Line */}
      <footer className="hidden lg:flex relative z-10 w-full max-w-7xl mx-auto px-8 pb-4 pt-2 flex-wrap items-center justify-between gap-2 text-xs text-[#B9A690]">
        <span>Tap Dice or Space to Roll · Tap Highlighted Token to Move · Esc Pause</span>
        <span className="font-mono tabular-nums">Theme: {theme.name}</span>
      </footer>

      {/* Mobile Native-Style Thumb-Zone Bottom Navigation Bar (5 Tabs) */}
      <nav
        aria-label="Primary sections"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: `${theme.panelBg}EE`,
          borderColor: theme.panelBorder,
        }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 h-14">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer"
            style={{ color: theme.accentPrimary }}
          >
            <Dices className="w-5 h-5" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#D8C9B8] hover:text-[#F7F0E3] transition-colors cursor-pointer"
          >
            <User className="w-5 h-5" />
            <span>Profile</span>
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#D8C9B8] hover:text-[#F7F0E3] transition-colors cursor-pointer"
          >
            <Trophy className="w-5 h-5" />
            <span>Rankings</span>
          </button>

          <button
            type="button"
            onClick={onOpenChallenges}
            className="relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#D8C9B8] hover:text-[#F7F0E3] transition-colors cursor-pointer"
          >
            <div className="relative">
              <Gift className="w-5 h-5" />
              {claimableCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center"
                  style={{
                    backgroundColor: theme.accentPrimary,
                    color: theme.accentText,
                  }}
                >
                  {claimableCount}
                </span>
              )}
            </div>
            <span>Quests</span>
          </button>

          <button
            type="button"
            onClick={onOpenThemes}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#D8C9B8] hover:text-[#F7F0E3] transition-colors cursor-pointer"
          >
            <Palette className="w-5 h-5" />
            <span>Vault</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
