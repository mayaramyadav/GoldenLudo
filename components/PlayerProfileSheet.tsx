'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Coins,
  Crown,
  Dices,
  Flame,
  History,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Palette,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  User,
  Users,
  Vibrate,
  X,
} from 'lucide-react';
import { BOARD_THEMES, BoardTheme } from '@/lib/themes';
import {
  HAPTIC_INTENSITY_LEVELS,
  HapticIntensity,
  PlayerProfile,
  sanitizeHapticIntensity,
} from '@/lib/storage-sync';
import { ACHIEVEMENTS, AchievementDef } from '@/lib/cosmetics';
import { GAME_MODE_META } from '@/lib/ludo-engine';
import { getTrophyTier } from '@/lib/trophy-tiers';
import {
  AvatarSelectionId,
  ROYAL_AVATARS,
  sanitizeAvatarPhotoUrl,
} from '@/lib/avatars';
import { PlayerAvatar } from './PlayerAvatar';
import { NetworkLatencyIndicator } from './NetworkLatencyIndicator';
import { NetworkLatencyState } from '@/hooks/use-network-latency';

interface PlayerProfileSheetProps {
  open: boolean;
  profile: PlayerProfile;
  googlePhotoUrl?: string | null;
  isSignedIn: boolean;
  isOnline: boolean;
  latency?: NetworkLatencyState;
  syncing: boolean;
  theme: BoardTheme;
  onSelectAvatar: (avatarId: AvatarSelectionId) => void;
  onChangeHapticIntensity: (intensity: HapticIntensity) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenThemes: () => void;
  onClose: () => void;
}

type ProfileTab = 'overview' | 'avatar' | 'badges' | 'history';

function getRoyalTitle(trophies: number): string {
  return getTrophyTier(trophies).name;
}

function getAchievementMetricValue(profile: PlayerProfile, metric: AchievementDef['metric']): number {
  switch (metric) {
    case 'wins':
      return profile.wins;
    case 'winStreak':
      return profile.winStreak;
    case 'captures':
      return profile.captures;
    case 'sixesRolled':
      return profile.sixesRolled;
    case 'blitzWins':
      return profile.recentMatches.filter((m) => m.mode === 'blitz' && m.won).length;
    case 'powerWins':
      return profile.recentMatches.filter((m) => m.mode === 'powerup' && m.won).length;
    case 'teamWins':
      return profile.recentMatches.filter((m) => m.mode === 'team' && m.won).length;
    case 'cosmeticsCount':
      return (
        Math.max(0, profile.unlockedThemes.length - 1) +
        Math.max(0, profile.unlockedDiceSkins.length - 1) +
        Math.max(0, profile.unlockedPawnSkins.length - 1)
      );
  }
}

function AchievementIcon({ icon, className }: { icon: AchievementDef['icon']; className?: string }) {
  switch (icon) {
    case 'crown':
      return <Crown className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'swords':
      return <Swords className={className} />;
    case 'dices':
      return <Dices className={className} />;
    case 'timer':
      return <Timer className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'palette':
      return <Palette className={className} />;
  }
}

function formatPlayedAt(timestamp: number): string {
  const diffMin = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  return `${diffDays}d ago`;
}

export const PlayerProfileSheet: React.FC<PlayerProfileSheetProps> = ({
  open,
  profile,
  googlePhotoUrl,
  isSignedIn,
  isOnline,
  latency,
  syncing,
  theme,
  onSelectAvatar,
  onChangeHapticIntensity,
  onSignIn,
  onSignOut,
  onOpenThemes,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');

  const totalGames = Math.max(0, profile.gamesPlayed);
  const totalWins = Math.max(0, Math.min(profile.wins, totalGames));
  const totalLosses = Math.max(0, totalGames - totalWins);
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;
  const avgCaptures = totalGames > 0 ? (profile.captures / totalGames).toFixed(1) : '0.0';
  const royalTitle = getRoyalTitle(profile.trophies);
  const equippedBoard = BOARD_THEMES[profile.equippedTheme] || BOARD_THEMES['royal-heritage'];
  const effectiveGooglePhoto = sanitizeAvatarPhotoUrl(googlePhotoUrl || profile.avatarUrl);
  const isGoogleSelected = profile.avatarId === 'google' && Boolean(effectiveGooglePhoto);
  const hapticIntensity = sanitizeHapticIntensity(profile.hapticIntensity);
  const hapticIndex = Math.max(0, HAPTIC_INTENSITY_LEVELS.indexOf(hapticIntensity));
  const hapticOptions: { id: HapticIntensity; label: string; hint: string }[] = [
    { id: 'none', label: 'None', hint: 'Vibration off' },
    { id: 'low', label: 'Low', hint: 'Subtle tactile taps' },
    { id: 'medium', label: 'Medium', hint: 'Balanced dice & capture feel' },
    { id: 'high', label: 'High', hint: 'Pronounced royal impact' },
  ];
  const activeHapticOption = hapticOptions[hapticIndex] || hapticOptions[2];

  // Circular SVG win-rate progress geometry
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - winRate / 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="player-profile-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 backdrop-blur-sm p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            key="player-profile-sheet"
            initial={{ y: prefersReducedMotion ? 0 : 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: prefersReducedMotion ? 0 : 32, opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header + Segmented Tabs */}
            <div className="px-5 pt-4 pb-3 space-y-3 border-b border-white/10 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('avatar')}
                    aria-label="Choose player avatar"
                    title="Change Royal Portrait or Google Photo"
                    className="relative group shrink-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer"
                    style={{ outlineColor: theme.accentPrimary }}
                  >
                    <PlayerAvatar
                      name={profile.displayName}
                      avatarId={profile.avatarId}
                      avatarUrl={effectiveGooglePhoto}
                      size="lg"
                      accentColor={theme.accentPrimary}
                      ringColor={`${theme.accentPrimary}CC`}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg border border-black/50 flex items-center justify-center shadow-md transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: theme.accentPrimary,
                        color: theme.accentText,
                      }}
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold leading-tight truncate">
                      {profile.displayName}
                    </h2>
                    <div
                      className="mt-0.5 flex items-center gap-1.5 text-xs truncate"
                      style={{ color: theme.textMuted }}
                    >
                      <span className="font-semibold" style={{ color: theme.accentPrimary }}>
                        {royalTitle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {isSignedIn ? (
                          isOnline ? (
                            <>
                              <Cloud
                                className={`w-3.5 h-3.5 text-emerald-400 shrink-0 ${syncing ? 'animate-pulse' : ''}`}
                              />
                              <span>Cloud Synced</span>
                            </>
                          ) : (
                            <>
                              <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span>Offline Sync Queued</span>
                            </>
                          )
                        ) : (
                          <>
                            <User className="w-3.5 h-3.5 shrink-0" />
                            <span>Local Guest</span>
                          </>
                        )}
                      </span>
                      {latency && isOnline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <NetworkLatencyIndicator
                            latency={latency}
                            variant="inline"
                            showQualityLabel={false}
                            mutedColor={theme.textMuted}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close player profile"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Segmented Tabs: Overview | Avatar | Badges | History */}
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/30">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="min-h-[44px] px-1 sm:px-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'overview' ? theme.accentPrimary : 'transparent',
                    color: activeTab === 'overview' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <User className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('avatar')}
                  className="min-h-[44px] px-1 sm:px-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'avatar' ? theme.accentPrimary : 'transparent',
                    color: activeTab === 'avatar' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <ImageIcon className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                  <span>Avatar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('badges')}
                  className="min-h-[44px] px-1 sm:px-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'badges' ? theme.accentPrimary : 'transparent',
                    color: activeTab === 'badges' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <Award className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                  <span>Badges</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="min-h-[44px] px-1 sm:px-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'history' ? theme.accentPrimary : 'transparent',
                    color: activeTab === 'history' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <History className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                  <span>History</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {activeTab === 'avatar' && (
                <div className="space-y-4">
                  {/* Google Profile Picture Option */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: theme.textMuted }}>
                        Google Account Picture
                      </span>
                      <span className="text-[11px]" style={{ color: theme.textMuted }}>
                        Shown in lobbies &amp; tabletop HUD
                      </span>
                    </div>

                    {isSignedIn && effectiveGooglePhoto ? (
                      <motion.button
                        type="button"
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        onClick={() => onSelectAvatar('google')}
                        className="w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isGoogleSelected
                            ? `${theme.accentPrimary}20`
                            : 'rgba(255, 255, 255, 0.04)',
                          borderColor: isGoogleSelected
                            ? theme.accentPrimary
                            : 'rgba(255, 255, 255, 0.12)',
                          boxShadow: isGoogleSelected
                            ? `0 0 0 1px ${theme.accentPrimary}55`
                            : undefined,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            name={profile.displayName}
                            avatarId="google"
                            avatarUrl={effectiveGooglePhoto}
                            size="lg"
                            accentColor={theme.accentPrimary}
                            isActive={isGoogleSelected}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">
                              Google Profile Picture
                            </div>
                            <div
                              className="mt-0.5 text-xs truncate"
                              style={{ color: theme.textMuted }}
                            >
                              {profile.displayName} · Synced from Google
                            </div>
                          </div>
                        </div>

                        <span
                          className="min-h-[34px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: isGoogleSelected
                              ? theme.accentPrimary
                              : 'rgba(255, 255, 255, 0.1)',
                            color: isGoogleSelected ? theme.accentText : theme.textPrimary,
                          }}
                        >
                          {isGoogleSelected && <Check className="w-3.5 h-3.5" />}
                          <span>{isGoogleSelected ? 'Equipped' : 'Select'}</span>
                        </span>
                      </motion.button>
                    ) : !isSignedIn ? (
                      <div className="p-3.5 rounded-2xl border border-white/10 bg-black/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">Use Your Google Photo</div>
                          <div className="mt-0.5 text-xs" style={{ color: theme.textMuted }}>
                            Sign in with Google to use your profile picture across online tables.
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={onSignIn}
                          className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                          style={{
                            backgroundColor: theme.accentPrimary,
                            color: theme.accentText,
                          }}
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Sign In</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-2xl border border-white/10 bg-black/25 text-xs" style={{ color: theme.textMuted }}>
                        Your Google account does not expose a profile photo right now. Choose one of the Royal Portraits below.
                      </div>
                    )}
                  </div>

                  {/* Pre-Defined Royal Portraits Grid */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: theme.textMuted }}>
                        Royal Heritage Portraits
                      </span>
                      <span className="font-mono text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                        {ROYAL_AVATARS.length} Portraits · Free
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {ROYAL_AVATARS.map((preset) => {
                        const selected =
                          profile.avatarId === preset.id ||
                          (profile.avatarId === 'google' &&
                            !effectiveGooglePhoto &&
                            preset.id === 'royal-sovereign');
                        return (
                          <motion.button
                            key={preset.id}
                            type="button"
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                            onClick={() => onSelectAvatar(preset.id)}
                            className="relative p-3 rounded-2xl border flex flex-col items-center text-center gap-2 transition-colors cursor-pointer"
                            style={{
                              backgroundColor: selected
                                ? `${theme.accentPrimary}1E`
                                : 'rgba(255, 255, 255, 0.035)',
                              borderColor: selected
                                ? theme.accentPrimary
                                : 'rgba(255, 255, 255, 0.1)',
                              boxShadow: selected
                                ? `0 0 0 1px ${theme.accentPrimary}55, 0 10px 24px rgba(0, 0, 0, 0.32)`
                                : undefined,
                            }}
                          >
                            {selected && (
                              <span
                                aria-label="Equipped"
                                className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center shadow"
                                style={{
                                  backgroundColor: theme.accentPrimary,
                                  color: theme.accentText,
                                }}
                              >
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                            <PlayerAvatar
                              name={preset.name}
                              avatarId={preset.id}
                              size="xl"
                              accentColor={theme.accentPrimary}
                              ringColor={selected ? theme.accentPrimary : `${preset.accentColor}99`}
                              isActive={selected}
                            />
                            <div className="min-w-0 w-full">
                              <div className="text-xs font-bold leading-tight truncate">
                                {preset.name}
                              </div>
                              <div
                                className="mt-0.5 text-[11px] leading-tight truncate"
                                style={{ color: selected ? theme.accentPrimary : theme.textMuted }}
                              >
                                {preset.title}
                              </div>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'overview' && (
                <>
                  {/* Primary Stats Spotlight: Win Rate Ring + Core Counters */}
                  <div className="rounded-2xl p-4 bg-black/28 border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                    <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                        <circle
                          cx="40"
                          cy="40"
                          r={ringRadius}
                          fill="none"
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth="6"
                        />
                        <circle
                          cx="40"
                          cy="40"
                          r={ringRadius}
                          fill="none"
                          stroke={theme.accentPrimary}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-[stroke-dashoffset] duration-500 ease-out"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono text-lg font-bold tabular-nums leading-none">
                          {winRate}%
                        </span>
                        <span
                          className="mt-0.5 text-[10px] font-medium"
                          style={{ color: theme.textMuted }}
                        >
                          Win Rate
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 w-full grid grid-cols-3 gap-1.5 sm:gap-2 text-center sm:text-left">
                      <div className="min-w-0 px-2 sm:px-2.5 py-2 rounded-xl bg-white/[0.04]">
                        <div className="text-[11px] font-medium truncate" style={{ color: theme.textMuted }}>
                          Total Games
                        </div>
                        <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums truncate">
                          {totalGames.toLocaleString()}
                        </div>
                        <div
                          className="mt-0.5 text-[11px] font-mono tabular-nums truncate"
                          style={{ color: theme.textMuted }}
                        >
                          {totalWins}W · {totalLosses}L
                        </div>
                      </div>

                      <div className="min-w-0 px-2 sm:px-2.5 py-2 rounded-xl bg-white/[0.04]">
                        <div className="text-[11px] font-medium truncate" style={{ color: theme.textMuted }}>
                          Captures
                        </div>
                        <div
                          className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums truncate"
                          style={{ color: theme.accentPrimary }}
                        >
                          {profile.captures.toLocaleString()}
                        </div>
                        <div
                          className="mt-0.5 text-[11px] font-mono tabular-nums truncate"
                          style={{ color: theme.textMuted }}
                        >
                          {avgCaptures} / game
                        </div>
                      </div>

                      <div className="min-w-0 px-2 sm:px-2.5 py-2 rounded-xl bg-white/[0.04]">
                        <div className="text-[11px] font-medium truncate" style={{ color: theme.textMuted }}>
                          Win Rate
                        </div>
                        <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-emerald-400 truncate">
                          {winRate}%
                        </div>
                        <div
                          className="mt-0.5 text-[11px] font-mono tabular-nums truncate"
                          style={{ color: theme.textMuted }}
                        >
                          {totalWins} {totalWins === 1 ? 'victory' : 'victories'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {totalGames === 0 && (
                    <p className="text-xs text-center px-2" style={{ color: theme.textMuted }}>
                      Complete your first match against bots, friends, or online rivals to populate your Royal Ledger.
                    </p>
                  )}

                  {/* Detailed Match Ledger */}
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold pb-1.5"
                      style={{ color: theme.textMuted }}
                    >
                      Career Breakdown
                    </div>

                    <div className="divide-y divide-white/8 border-y border-white/10">
                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Trophy className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
                          <span>Trophies</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {profile.trophies.toLocaleString()}
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Coins className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
                          <span>Royal Treasury</span>
                        </span>
                        <span
                          className="font-mono font-bold tabular-nums"
                          style={{ color: theme.accentPrimary }}
                        >
                          {profile.coins.toLocaleString()} coins
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Crown className="w-4 h-4 shrink-0 text-amber-400" />
                          <span>Consecutive Win Streak</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {profile.winStreak}
                          {profile.winStreak >= 3 ? (
                            <span className="ml-1.5 text-xs font-sans font-semibold text-amber-300">
                              · Royal Fireworks Active
                            </span>
                          ) : null}
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Swords className="w-4 h-4 shrink-0 text-rose-400" />
                          <span>Total Opponent Captures</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {profile.captures.toLocaleString()}
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Dices className="w-4 h-4 shrink-0 text-sky-300" />
                          <span>Lucky Sixes Rolled</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {profile.sixesRolled.toLocaleString()}
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5" style={{ color: theme.textMuted }}>
                          <Flame className="w-4 h-4 shrink-0 text-amber-400" />
                          <span>Daily Login Streak</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {profile.streak} {profile.streak === 1 ? 'day' : 'days'}
                          <span
                            className="ml-1.5 text-xs font-sans font-normal"
                            style={{ color: theme.textMuted }}
                          >
                            · Best {Math.max(profile.streak, profile.longestStreak || 1)}d
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tabletop Preferences: Haptic Intensity Slider */}
                  <div className="space-y-2.5">
                    <div
                      className="text-xs font-semibold"
                      style={{ color: theme.textMuted }}
                    >
                      Tabletop Preferences
                    </div>

                    <div className="rounded-2xl p-3.5 sm:p-4 bg-black/26 border border-white/10 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="haptic-intensity-slider"
                          className="flex items-center gap-2 text-sm font-semibold cursor-pointer"
                        >
                          <Vibrate
                            className="w-4 h-4 shrink-0"
                            style={{ color: theme.accentPrimary }}
                          />
                          <span>Haptic Intensity</span>
                        </label>
                        <span
                          className="font-mono text-xs font-bold tabular-nums"
                          style={{ color: hapticIntensity === 'none' ? theme.textMuted : theme.accentPrimary }}
                        >
                          {activeHapticOption.label}
                        </span>
                      </div>

                      {/* Custom Stepped Brass Slider Track + Native Range Input */}
                      <div className="relative h-9 flex items-center select-none">
                        <div className="pointer-events-none relative w-full h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-150"
                            style={{
                              width: `${(hapticIndex / 3) * 100}%`,
                              backgroundColor: theme.accentPrimary,
                            }}
                          />
                        </div>

                        {/* Step Detent Notches */}
                        <div className="pointer-events-none absolute inset-x-0 flex items-center justify-between px-[3px]">
                          {hapticOptions.map((opt, idx) => {
                            const reached = idx <= hapticIndex;
                            return (
                              <span
                                key={opt.id}
                                className="w-2.5 h-2.5 rounded-full border transition-colors"
                                style={{
                                  backgroundColor: reached ? theme.accentPrimary : '#241812',
                                  borderColor: reached
                                    ? '#FFF3CE'
                                    : 'rgba(255, 255, 255, 0.25)',
                                }}
                              />
                            );
                          })}
                        </div>

                        {/* Visual Brass Thumb */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-2 shadow-lg transition-[left] duration-150"
                          style={{
                            left: `calc(${(hapticIndex / 3) * 100}% + ${10 - (hapticIndex / 3) * 20}px)`,
                            backgroundColor: '#F5D782',
                            borderColor: '#1A120E',
                            boxShadow: `0 0 12px ${theme.accentPrimary}66`,
                          }}
                        />

                        <input
                          id="haptic-intensity-slider"
                          type="range"
                          min={0}
                          max={3}
                          step={1}
                          value={hapticIndex}
                          aria-label="Haptic Intensity"
                          aria-valuetext={`${activeHapticOption.label} — ${activeHapticOption.hint}`}
                          onChange={(e) => {
                            const nextIdx = Math.max(0, Math.min(3, Number(e.target.value)));
                            onChangeHapticIntensity(HAPTIC_INTENSITY_LEVELS[nextIdx]);
                          }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>

                      {/* Direct-Tap Intensity Labels (None / Low / Medium / High) */}
                      <div className="grid grid-cols-4 gap-1">
                        {hapticOptions.map((opt) => {
                          const selected = opt.id === hapticIntensity;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeHapticIntensity(opt.id)}
                              className="min-h-[36px] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                              style={{
                                backgroundColor: selected
                                  ? `${theme.accentPrimary}26`
                                  : 'transparent',
                                color: selected ? theme.accentPrimary : theme.textMuted,
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-[11px]" style={{ color: theme.textMuted }}>
                        {activeHapticOption.hint} · Applied to dice rolls, pawn hops, captures, and celebrations.
                      </p>
                    </div>
                  </div>

                  {/* Equipped Tabletop & Account Sync Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenThemes();
                      }}
                      className="min-h-[44px] flex-1 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Palette className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
                        <span className="truncate">{equippedBoard.name}</span>
                      </span>
                      <span
                        className="font-mono tabular-nums shrink-0"
                        style={{ color: theme.textMuted }}
                      >
                        Vault
                      </span>
                    </button>

                    {isSignedIn ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSignOut();
                          onClose();
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 flex items-center justify-center gap-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 opacity-75" />
                        <span>Sign Out</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onSignIn}
                        disabled={!isOnline}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] transition-transform disabled:opacity-50 cursor-pointer"
                        style={{
                          backgroundColor: theme.accentPrimary,
                          color: theme.accentText,
                        }}
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sync Account</span>
                      </button>
                    )}
                  </div>
                </>
              )}

              {activeTab === 'badges' && (
                <div className="space-y-2.5">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = profile.achievements.includes(ach.id);
                    const currentVal = unlocked
                      ? ach.target
                      : Math.min(ach.target, getAchievementMetricValue(profile, ach.metric));
                    const pct = Math.round((currentVal / Math.max(1, ach.target)) * 100);

                    return (
                      <div
                        key={ach.id}
                        className="p-3.5 rounded-2xl border flex items-center gap-3.5"
                        style={{
                          backgroundColor: unlocked
                            ? 'rgba(200, 155, 60, 0.14)'
                            : 'rgba(255,255,255,0.03)',
                          borderColor: unlocked
                            ? `${theme.accentPrimary}88`
                            : 'rgba(255,255,255,0.08)',
                        }}
                      >
                        <div
                          className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: unlocked
                              ? `${theme.accentPrimary}28`
                              : 'rgba(255,255,255,0.05)',
                            borderColor: unlocked
                              ? theme.accentPrimary
                              : 'rgba(255,255,255,0.1)',
                            color: unlocked ? theme.accentPrimary : theme.textMuted,
                          }}
                        >
                          <AchievementIcon icon={ach.icon} className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold truncate">{ach.title}</h3>
                            {unlocked ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0"
                                style={{ color: '#34D399' }}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Earned</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold tabular-nums shrink-0"
                                style={{ color: theme.accentPrimary }}
                              >
                                <Coins className="w-3 h-3" />+{ach.rewardCoins}
                              </span>
                            )}
                          </div>

                          <p className="text-xs leading-snug" style={{ color: theme.textMuted }}>
                            {ach.description}
                          </p>

                          <div className="flex items-center gap-2 pt-0.5">
                            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: unlocked ? '#34D399' : theme.accentPrimary,
                                }}
                              />
                            </div>
                            <span
                              className="font-mono text-[10px] tabular-nums shrink-0"
                              style={{ color: theme.textMuted }}
                            >
                              {currentVal}/{ach.target}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'history' && (
                <div className="space-y-2.5">
                  {profile.recentMatches.length === 0 ? (
                    <div
                      className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center space-y-2"
                      style={{ color: theme.textMuted }}
                    >
                      <Clock className="w-6 h-6 mx-auto opacity-45" />
                      <p className="text-sm font-semibold text-[#F7F0E3]">No Match History Yet</p>
                      <p className="text-xs">
                        Your last 10 completed matches across Classic, Rush, Power-Ups, 2v2 Team, and 5m Blitz will appear here.
                      </p>
                    </div>
                  ) : (
                    profile.recentMatches.map((entry) => {
                      const modeMeta = GAME_MODE_META[entry.mode] || GAME_MODE_META.classic;
                      return (
                        <div
                          key={entry.id}
                          className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                          style={{
                            backgroundColor: entry.won
                              ? 'rgba(16, 185, 129, 0.08)'
                              : 'rgba(255,255,255,0.03)',
                            borderColor: entry.won
                              ? 'rgba(52, 211, 153, 0.35)'
                              : 'rgba(255,255,255,0.08)',
                          }}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-xs font-extrabold uppercase tracking-wider"
                                style={{ color: entry.won ? '#34D399' : theme.textMuted }}
                              >
                                {entry.won ? 'Victory' : `Rank #${entry.rank}`}
                              </span>
                              <span aria-hidden="true" className="opacity-35">·</span>
                              <span className="text-xs font-semibold truncate">
                                {modeMeta.shortName}
                              </span>
                            </div>
                            <div
                              className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums"
                              style={{ color: theme.textMuted }}
                            >
                              <span>{entry.captures} cap</span>
                              {typeof entry.blitzPoints === 'number' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{entry.blitzPoints} pts</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{formatPlayedAt(entry.playedAt)}</span>
                            </div>
                          </div>

                          <div className="text-right font-mono text-xs tabular-nums shrink-0 space-y-0.5">
                            <div className="font-bold" style={{ color: theme.accentPrimary }}>
                              +{entry.coinsAwarded}c
                            </div>
                            <div
                              className="text-[11px] font-semibold"
                              style={{
                                color: entry.trophiesDelta >= 0 ? '#34D399' : '#F87171',
                              }}
                            >
                              {entry.trophiesDelta >= 0
                                ? `+${entry.trophiesDelta} 🏆`
                                : `${entry.trophiesDelta} 🏆`}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
