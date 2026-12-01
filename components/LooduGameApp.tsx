'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Check,
  Coins,
  Copy,
  Flame,
  HelpCircle,
  Home,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Timer,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import walnutTexture from '@/src/assets/images/loodu_walnut_texture_1795867311037.jpg';
import { BOARD_THEMES, PlayerColor, ThemeId } from '@/lib/themes';
import {
  ACHIEVEMENTS,
  AchievementId,
  DICE_SKINS,
  DiceSkinId,
  PAWN_SKINS,
  PawnSkinId,
  SpinWheelSlice,
} from '@/lib/cosmetics';
import {
  AvatarSelectionId,
  ROYAL_AVATARS,
  getBotAvatarId,
  sanitizeAvatarId,
  sanitizeAvatarPhotoUrl,
} from '@/lib/avatars';
import {
  BLITZ_DURATION_MS,
  BotDifficulty,
  GAME_MODE_META,
  GameMode,
  LudoGameState,
  PlayerSeat,
  applyDiceRoll,
  applyPowerUpReroll,
  applyTokenMove,
  applyTurnTimeout,
  chooseBotMove,
  computeStandings,
  createInitialGameState,
  describeLegalMove,
  finishBlitzByTime,
  getControlledColor,
  getCurrentTurnColor,
  getLegalTokenIds,
  getSeatsForCount,
  getTeamForColor,
  getTokenGridCoord,
  rollFairDice,
} from '@/lib/ludo-engine';
import { soundEngine } from '@/lib/sound';
import {
  DailyChallengeDef,
  canClaimDailyStreakReward,
  getDailyStreakBonusCoins,
  getTodayDateKey,
} from '@/lib/challenges';
import { detectTrophyTierPromotion } from '@/lib/trophy-tiers';
import {
  auth,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
} from '@/lib/firebase';
import {
  DEFAULT_HAPTIC_INTENSITY,
  HapticIntensity,
  LeaderboardRow,
  MatchHistoryEntry,
  PlayerProfile,
  SavedOfflineMatch,
  createDefaultProfile,
  fetchGlobalLeaderboard,
  loadLocalProfile,
  loadOfflineMatchSnapshot,
  persistProfileUpdate,
  sanitizeDisplayName,
  sanitizeHapticIntensity,
  saveOfflineMatchSnapshot,
  scaleHapticPattern,
  syncProfileWithCloud,
} from '@/lib/storage-sync';
import {
  GameRoomDoc,
  RoomChatMessage,
  commitOnlineGameState,
  createMultiplayerRoom,
  findOrCreateQuickMatch,
  joinRoomByCode,
  leaveWaitingRoom,
  sendRoomChatMessage,
  sendRoomReaction,
  startMultiplayerMatch,
  subscribeToRoom,
} from '@/lib/multiplayer';
import { useOnlineStatus } from '@/hooks/use-pwa-install';
import { useNetworkLatency } from '@/hooks/use-network-latency';
import { PassAndPlaySeatConfig, TitleScreen } from './TitleScreen';
import { OnlineLobby } from './OnlineLobby';
import { AnimatingTokenState, BoardCallout, CaptureBurst, LudoBoard } from './LudoBoard';
import { DiceTray } from './DiceTray';
import { LeaderboardSheet } from './LeaderboardSheet';
import { ChallengesSheet } from './ChallengesSheet';
import { ThemeVaultSheet } from './ThemeVaultSheet';
import { RulesModal } from './RulesModal';
import { PlayerProfileSheet } from './PlayerProfileSheet';
import { VictoryModal } from './VictoryModal';
import { DailySpinWheelModal } from './DailySpinWheelModal';
import { TabletopSocialDrawer } from './TabletopSocialDrawer';
import { RoyalCrestLogo } from './RoyalCrestLogo';
import { PlayerAvatar } from './PlayerAvatar';
import { NetworkLatencyIndicator } from './NetworkLatencyIndicator';

type ScreenView = 'TITLE_MENU' | 'LOBBY' | 'PLAYING';

const SCREEN_DEPTH: Record<ScreenView, number> = {
  TITLE_MENU: 0,
  LOBBY: 1,
  PLAYING: 2,
};

const BOT_NAMES = ['Baron Vance', 'Lady Aurelia', 'Duke Sterling', 'Countess Mira'];
const ONLINE_TURN_LIMIT_MS = 15_000;

const HAPTIC_PATTERNS = {
  diceRoll: [16, 26, 16] as number[],
  sixBonus: [20, 28, 34] as number[],
  tokenHop: 12,
  capture: [45, 35, 65] as number[],
  safeStar: [14, 24, 14] as number[],
  homeCrown: [24, 28, 24, 28, 44] as number[],
  victory: [35, 35, 35, 35, 75] as number[],
  royalStreak: [30, 30, 35, 30, 50, 40, 85] as number[],
};

function triggerHaptic(
  pattern: number | number[],
  intensity: HapticIntensity = DEFAULT_HAPTIC_INTENSITY
): void {
  if (intensity === 'none') return;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const scaled = scaleHapticPattern(pattern, intensity);
  if (scaled === null) return;
  try {
    navigator.vibrate(scaled);
  } catch {
    // Ignore vibration errors in restricted browsers or frames
  }
}

function formatBlitzClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function countUnlockedCosmetics(p: PlayerProfile): number {
  return (
    Math.max(0, p.unlockedThemes.length - 1) +
    Math.max(0, p.unlockedDiceSkins.length - 1) +
    Math.max(0, p.unlockedPawnSkins.length - 1)
  );
}

export const LooduGameApp: React.FC = () => {
  const isOnline = useOnlineStatus();

  // Auth & Synced Profile State (SSR-deterministic initial state; client localStorage hydrates in mount effect)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    createDefaultProfile('guest', 'Royal Guest', '')
  );
  const [todayKey, setTodayKey] = useState<string>('');
  const [syncing, setSyncing] = useState(false);
  const [muted, setMuted] = useState(false);

  // Navigation & Overlays
  const prefersReducedMotion = useReducedMotion();
  const [navState, setNavState] = useState<{ screen: ScreenView; direction: 1 | -1 }>({
    screen: 'TITLE_MENU',
    direction: 1,
  });
  const screen = navState.screen;
  const navDirection = navState.direction;

  const setScreen = useCallback((next: ScreenView) => {
    setNavState((prev) => {
      if (prev.screen === next) return prev;
      const direction: 1 | -1 = SCREEN_DEPTH[next] >= SCREEN_DEPTH[prev.screen] ? 1 : -1;
      return { screen: next, direction };
    });
  }, []);

  const [paused, setPaused] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showChallenges, setShowChallenges] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSpinWheel, setShowSpinWheel] = useState(false);
  const [showSocialDrawer, setShowSocialDrawer] = useState(false);
  const [leaderboardRows, setLeaderboardRows] = useState<LeaderboardRow[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);
  const [soundToast, setSoundToast] = useState<{ id: number; muted: boolean } | null>(null);
  const [streakRewardToast, setStreakRewardToast] = useState<{
    id: number;
    day: number;
    coins: number;
  } | null>(null);

  // Active Match State (shared between offline & online modes)
  const [isOnlineMatch, setIsOnlineMatch] = useState(false);
  const isMultiplayerActive = screen === 'LOBBY' || (screen === 'PLAYING' && isOnlineMatch);
  const networkLatency = useNetworkLatency(isOnline, isMultiplayerActive);
  const [isPassAndPlay, setIsPassAndPlay] = useState(false);
  const [activeRoom, setActiveRoom] = useState<GameRoomDoc | null>(null);
  const [seats, setSeats] = useState<PlayerSeat[]>([]);
  const [gameState, setGameState] = useState<LudoGameState | null>(null);
  const [rolling, setRolling] = useState(false);
  const [animatingToken, setAnimatingToken] = useState<AnimatingTokenState | null>(null);
  const [captureBurst, setCaptureBurst] = useState<CaptureBurst | null>(null);
  const [hoveredTokenId, setHoveredTokenId] = useState<number | null>(null);
  const [boardCallout, setBoardCallout] = useState<BoardCallout | null>(null);
  const [turnTimer, setTurnTimer] = useState<{ key: string; remainingMs: number } | null>(null);
  const [blitzClock, setBlitzClock] = useState<{ endsAt: number; remainingMs: number } | null>(null);
  const [localChatMessages, setLocalChatMessages] = useState<RoomChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [floatingEmote, setFloatingEmote] = useState<{
    id: string;
    senderName: string;
    emote: string;
    label: string;
  } | null>(null);
  const [turnShift, setTurnShift] = useState<{
    id: number;
    endedColor: PlayerColor;
    nextColor: PlayerColor;
  } | null>(null);
  const [savedOfflineMatch, setSavedOfflineMatch] = useState<SavedOfflineMatch | null>(null);

  // Post-match reward state
  const [victorySummary, setVictorySummary] = useState<{
    open: boolean;
    coinsAwarded: number;
    trophiesDelta: number;
    previousTrophies?: number;
    newTrophies?: number;
    winStreak: number;
    newlyUnlockedAchievements: AchievementId[];
  }>({
    open: false,
    coinsAwarded: 0,
    trophiesDelta: 0,
    winStreak: 0,
    newlyUnlockedAchievements: [],
  });

  // Refs for clean async timers & deduping remote sequences
  const matchRewardAppliedRef = useRef(false);
  const animatingRef = useRef(false);
  const lastSeenReactionIdRef = useRef<string | null>(null);
  const lastSeenChatIdRef = useRef<string | null>(null);
  const lastSeenSeqRef = useRef<number>(0);
  const showSocialDrawerRef = useRef(false);
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const calloutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streakToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnShiftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTurnColorRef = useRef<PlayerColor | null>(null);
  const roomUnsubRef = useRef<(() => void) | null>(null);
  const emoteSeqRef = useRef(0);
  const calloutSeqRef = useRef(0);
  const soundToastSeqRef = useRef(0);
  const streakToastSeqRef = useRef(0);
  const turnShiftSeqRef = useRef(0);
  const profileRef = useRef(profile);

  const activeTheme = BOARD_THEMES[profile.equippedTheme] || BOARD_THEMES['royal-heritage'];
  const activeDiceSkin = DICE_SKINS[profile.equippedDiceSkin] || DICE_SKINS['carved-ivory'];
  const activePawnSkin = PAWN_SKINS[profile.equippedPawnSkin] || PAWN_SKINS['classic-crown'];
  const myUid = authUser?.uid || profile.uid;

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    showSocialDrawerRef.current = showSocialDrawer;
  }, [showSocialDrawer]);

  // Initial client hydration & Firestore connection check
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setTodayKey(getTodayDateKey());
      setMuted(soundEngine.isMuted());
      setProfile(loadLocalProfile());
      setSavedOfflineMatch(loadOfflineMatchSnapshot());
    });
    testFirestoreConnection();
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener + automatic cross-device sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        setSyncing(true);
        const currentLocal = loadLocalProfile();
        const { profile: syncedProfile } = await syncProfileWithCloud(
          user.uid,
          sanitizeDisplayName(user.displayName || currentLocal.displayName),
          currentLocal,
          user.photoURL
        );
        setProfile(syncedProfile);
        setSyncing(false);
      }
    });
    return () => unsub();
  }, []);

  // Re-sync automatically when device returns online
  useEffect(() => {
    if (!isOnline || !authUser) return;
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      setSyncing(true);
      const { profile: syncedProfile } = await syncProfileWithCloud(
        authUser.uid,
        sanitizeDisplayName(authUser.displayName || profileRef.current.displayName),
        profileRef.current,
        authUser.photoURL
      );
      if (!active) return;
      setProfile(syncedProfile);
      setSyncing(false);
    })();
    return () => {
      active = false;
    };
  }, [isOnline, authUser]);

  // Cleanup room subscription & timers on unmount
  useEffect(() => {
    return () => {
      if (roomUnsubRef.current) roomUnsubRef.current();
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      if (calloutTimerRef.current) clearTimeout(calloutTimerRef.current);
      if (soundToastTimerRef.current) clearTimeout(soundToastTimerRef.current);
      if (streakToastTimerRef.current) clearTimeout(streakToastTimerRef.current);
    };
  }, []);

  const showBoardCallout = useCallback(
    (text: string, accent: 'brass' | 'capture' | 'home' = 'brass') => {
      calloutSeqRef.current += 1;
      const nextId = calloutSeqRef.current;
      setBoardCallout({ id: nextId, text, accent });
      if (calloutTimerRef.current) clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = setTimeout(() => {
        setBoardCallout((curr) => (curr?.id === nextId ? null : curr));
      }, 1550);
    },
    []
  );

  const refreshLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    const rows = await fetchGlobalLeaderboard();
    setLeaderboardRows(rows);
    setLoadingLeaderboard(false);
  }, []);

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
    soundToastSeqRef.current += 1;
    const nextId = soundToastSeqRef.current;
    setSoundToast({ id: nextId, muted: next });
    if (soundToastTimerRef.current) clearTimeout(soundToastTimerRef.current);
    soundToastTimerRef.current = setTimeout(() => {
      setSoundToast((curr) => (curr?.id === nextId ? null : curr));
    }, 1800);
  };

  const ensureSignedInForOnline = useCallback(async (): Promise<User | null> => {
    if (authUser) return authUser;
    if (!isOnline) {
      setErrorBanner('You are offline. Switch to Offline Bots to play right now.');
      return null;
    }
    try {
      setBusyMessage('Signing in with Google…');
      setErrorBanner(null);
      const user = await signInWithGoogle();
      setAuthUser(user);
      const { profile: synced } = await syncProfileWithCloud(
        user.uid,
        sanitizeDisplayName(user.displayName),
        profileRef.current,
        user.photoURL
      );
      setProfile(synced);
      return user;
    } catch {
      setErrorBanner('Sign-in was cancelled. Sign in with Google to play online multiplayer.');
      return null;
    } finally {
      setBusyMessage(null);
    }
  }, [authUser, isOnline]);

  const handleSignIn = async () => {
    await ensureSignedInForOnline();
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setAuthUser(null);
  };

  // --- Match Progression, Achievements & Match History Recording ---
  const recordMatchOutcome = useCallback(
    async (finalState: LudoGameState, matchSeats: PlayerSeat[]) => {
      if (matchRewardAppliedRef.current) return;
      matchRewardAppliedRef.current = true;

      const standings = computeStandings(finalState, matchSeats);
      const mySeat = matchSeats.find((s) => s.uid === myUid);
      const myStanding = standings.find((st) => st.seat.uid === myUid);
      const myRank = myStanding?.rank ?? 2;
      const didIWin = myRank === 1;
      const myCaptures = mySeat ? finalState.capturesByColor[mySeat.color] || 0 : 0;
      const mySixes = mySeat ? finalState.sixesByColor[mySeat.color] || 0 : 0;
      const myBlitzPoints =
        finalState.mode === 'blitz' && mySeat
          ? finalState.blitzScores?.[mySeat.color] ?? 0
          : undefined;

      const baseCoins = didIWin
        ? finalState.mode === 'rush'
          ? 90
          : finalState.mode === 'blitz'
            ? 125
            : 145
        : 35 + myCaptures * 10;
      const trophiesDelta = didIWin ? (isOnlineMatch ? 32 : 18) : isOnlineMatch ? -10 : 4;

      const today = getTodayDateKey();
      const prev = profileRef.current;
      const prevDaily =
        prev.dailyProgress.dateKey === today
          ? prev.dailyProgress
          : { dateKey: today, progress: {}, claimedIds: [] };

      const nextProgress = {
        ...prevDaily.progress,
        captures: (prevDaily.progress.captures || 0) + myCaptures,
        sixes: (prevDaily.progress.sixes || 0) + mySixes,
        wins: (prevDaily.progress.wins || 0) + (didIWin ? 1 : 0),
        matches: (prevDaily.progress.matches || 0) + 1,
        rushWins:
          (prevDaily.progress.rushWins || 0) +
          (didIWin && finalState.mode === 'rush' ? 1 : 0),
      };

      const nextWinStreak = didIWin ? (prev.winStreak || 0) + 1 : 0;
      const nextWins = prev.wins + (didIWin ? 1 : 0);
      const nextCaptures = prev.captures + myCaptures;
      const nextSixes = prev.sixesRolled + mySixes;

      // Evaluate unlockable achievements
      const existingBadges = new Set<AchievementId>(prev.achievements || []);
      const newlyUnlocked: AchievementId[] = [];
      let badgeBonusCoins = 0;

      for (const ach of ACHIEVEMENTS) {
        if (existingBadges.has(ach.id)) continue;
        let met = false;
        switch (ach.metric) {
          case 'wins':
            met = nextWins >= ach.target;
            break;
          case 'winStreak':
            met = nextWinStreak >= ach.target;
            break;
          case 'captures':
            met = nextCaptures >= ach.target;
            break;
          case 'sixesRolled':
            met = nextSixes >= ach.target;
            break;
          case 'blitzWins':
            met = didIWin && finalState.mode === 'blitz';
            break;
          case 'powerWins':
            met = didIWin && finalState.mode === 'powerup';
            break;
          case 'teamWins':
            met = didIWin && finalState.mode === 'team';
            break;
          case 'cosmeticsCount':
            met = countUnlockedCosmetics(prev) >= ach.target;
            break;
        }
        if (met) {
          existingBadges.add(ach.id);
          newlyUnlocked.push(ach.id);
          badgeBonusCoins += ach.rewardCoins;
        }
      }

      const coinsAwarded = baseCoins + badgeBonusCoins;

      const historyEntry: MatchHistoryEntry = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode: finalState.mode,
        won: didIWin,
        rank: myRank,
        captures: myCaptures,
        coinsAwarded,
        trophiesDelta,
        ...(typeof myBlitzPoints === 'number' ? { blitzPoints: myBlitzPoints } : {}),
        playedAt: Date.now(),
      };
      const nextHistory = [historyEntry, ...(prev.recentMatches || [])].slice(0, 10);

      const previousTrophies = prev.trophies;
      const newTrophies = Math.max(0, prev.trophies + trophiesDelta);
      const tierPromotion = detectTrophyTierPromotion(previousTrophies, newTrophies);

      const nextProfile: PlayerProfile = {
        ...prev,
        coins: prev.coins + coinsAwarded,
        trophies: newTrophies,
        gamesPlayed: prev.gamesPlayed + 1,
        wins: nextWins,
        winStreak: nextWinStreak,
        captures: nextCaptures,
        sixesRolled: nextSixes,
        lastActiveDate: today,
        achievements: Array.from(existingBadges),
        recentMatches: nextHistory,
        dailyProgress: {
          dateKey: today,
          progress: nextProgress,
          claimedIds: prevDaily.claimedIds,
        },
      };

      setProfile(nextProfile);
      setVictorySummary({
        open: true,
        coinsAwarded,
        trophiesDelta,
        previousTrophies,
        newTrophies,
        winStreak: nextWinStreak,
        newlyUnlockedAchievements: newlyUnlocked,
      });

      if (didIWin && nextWinStreak >= 3) {
        soundEngine.playRoyalStreakFanfare();
        if (!tierPromotion) {
          triggerHaptic(HAPTIC_PATTERNS.royalStreak, profileRef.current.hapticIntensity);
        }
      } else if (tierPromotion) {
        soundEngine.playTierPromotionFanfare();
      } else if (didIWin) {
        soundEngine.playVictoryFanfare();
        triggerHaptic(HAPTIC_PATTERNS.victory, profileRef.current.hapticIntensity);
      } else {
        soundEngine.playHomeCrown();
      }

      if (!isOnlineMatch) {
        saveOfflineMatchSnapshot(null);
        setSavedOfflineMatch(null);
      }

      await persistProfileUpdate(authUser?.uid || null, nextProfile, {
        coinsDelta: coinsAwarded,
        trophiesDelta,
        gamesPlayedDelta: 1,
        winsDelta: didIWin ? 1 : 0,
        capturesDelta: myCaptures,
        sixesDelta: mySixes,
        winStreak: nextWinStreak,
        achievements: newlyUnlocked,
        recentMatches: nextHistory,
      });
    },
    [authUser?.uid, isOnlineMatch, myUid]
  );

  // --- Subscribe to Live Multiplayer Room ---
  const attachRoomSubscription = useCallback(
    (code: string) => {
      if (roomUnsubRef.current) roomUnsubRef.current();
      lastSeenSeqRef.current = 0;
      lastSeenChatIdRef.current = null;
      setUnreadChatCount(0);

      roomUnsubRef.current = subscribeToRoom(code, (room) => {
        if (!room) {
          setActiveRoom(null);
          setScreen('TITLE_MENU');
          setErrorBanner('Room was closed by the host.');
          return;
        }
        setActiveRoom(room);
        setSeats(room.players);

        // Live Sticker / Reaction Toast
        if (room.reaction && room.reaction.id !== lastSeenReactionIdRef.current) {
          lastSeenReactionIdRef.current = room.reaction.id;
          setFloatingEmote(room.reaction);
          soundEngine.playEmotePop();
          setTimeout(() => {
            setFloatingEmote((curr) => (curr?.id === room.reaction?.id ? null : curr));
          }, 2600);
        }

        // Live Chat Arrival Ping & Unread Badge
        const latestMsg =
          room.chatMessages && room.chatMessages.length > 0
            ? room.chatMessages[room.chatMessages.length - 1]
            : null;
        if (latestMsg && latestMsg.id !== lastSeenChatIdRef.current) {
          const isInitialSync = lastSeenChatIdRef.current === null;
          lastSeenChatIdRef.current = latestMsg.id;
          if (!isInitialSync && latestMsg.senderUid !== myUid) {
            soundEngine.playChatPing();
            if (!showSocialDrawerRef.current) {
              setUnreadChatCount((c) => Math.min(9, c + 1));
            }
          }
        }

        if (room.status === 'waiting') {
          setScreen('LOBBY');
        } else if (room.status === 'playing' || room.status === 'finished') {
          setScreen('PLAYING');
          setGameState(room.gameState);

          const seq = room.gameState.lastAction?.seq || 0;
          if (seq > lastSeenSeqRef.current) {
            lastSeenSeqRef.current = seq;
            const act = room.gameState.lastAction;
            if (act?.type === 'capture') {
              soundEngine.playCapture();
              triggerHaptic(HAPTIC_PATTERNS.capture, profileRef.current.hapticIntensity);
              showBoardCallout('CAPTURE! +1 ROLL', 'capture');
            } else if (act?.type === 'shield-block') {
              soundEngine.playShieldBlock();
              showBoardCallout('SHIELD SHATTERED!', 'brass');
            } else if (act?.type === 'powerup' && act.powerUpType) {
              soundEngine.playPowerUp(act.powerUpType);
              showBoardCallout(
                act.powerUpType === 'shield'
                  ? 'SHIELD ACTIVE!'
                  : act.powerUpType === 'boost'
                    ? 'BOOST +2!'
                    : 'REROLL CHARM!',
                'brass'
              );
            } else if (act?.type === 'reroll') {
              soundEngine.playPowerUp('reroll');
              showBoardCallout('ROYAL REROLL!', 'brass');
            } else if (act?.type === 'home') {
              soundEngine.playHomeCrown();
              triggerHaptic(HAPTIC_PATTERNS.homeCrown, profileRef.current.hapticIntensity);
              showBoardCallout('HOME CROWN! +1 ROLL', 'home');
            } else if (act?.type === 'roll' && act.diceValue === 6) {
              soundEngine.playSixBonus();
              triggerHaptic(HAPTIC_PATTERNS.sixBonus, profileRef.current.hapticIntensity);
              showBoardCallout('LUCKY 6! BONUS ROLL', 'brass');
            } else if (act?.type === 'timeout') {
              soundEngine.playTimerTick(true);
              showBoardCallout('TIME UP — TURN PASSED', 'capture');
            }
          }

          if (room.status === 'finished' && room.gameState.winnerOrder.length > 0) {
            recordMatchOutcome(room.gameState, room.players);
          }
        }
      });
    },
    [myUid, recordMatchOutcome, setScreen, showBoardCallout]
  );

  // --- Launch Offline AI Match (VS Computer) ---
  const handleStartOffline = (
    mode: GameMode,
    playerCount: 2 | 3 | 4,
    difficulty: BotDifficulty
  ) => {
    soundEngine.playTap();
    setErrorBanner(null);
    matchRewardAppliedRef.current = false;
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setLocalChatMessages([]);
    setUnreadChatCount(0);
    setIsOnlineMatch(false);
    setIsPassAndPlay(false);
    setActiveRoom(null);
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }

    const resolvedCount: 2 | 3 | 4 = mode === 'team' ? 4 : playerCount;
    const seatColors = getSeatsForCount(resolvedCount);
    const playerAvatarUrl = sanitizeAvatarPhotoUrl(authUser?.photoURL || profile.avatarUrl);
    const offlineSeats: PlayerSeat[] = seatColors.map((color, idx) => {
      if (idx === 0) {
        return {
          uid: myUid,
          name: profile.displayName,
          color,
          isBot: false,
          ready: true,
          avatarId: sanitizeAvatarId(profile.avatarId),
          avatarUrl: playerAvatarUrl,
        };
      }
      const botName = BOT_NAMES[(idx - 1) % BOT_NAMES.length];
      return {
        uid: `bot-${color}`,
        name: botName,
        color,
        isBot: true,
        difficulty,
        ready: true,
        avatarId: getBotAvatarId(botName, idx - 1),
        avatarUrl: '',
      };
    });

    const initial = createInitialGameState(mode, seatColors);
    setSeats(offlineSeats);
    setGameState(initial);
    setPaused(false);
    setScreen('PLAYING');
    const snapshot: SavedOfflineMatch = {
      mode,
      seats: offlineSeats,
      gameState: initial,
      isPassAndPlay: false,
      savedAt: Date.now(),
    };
    saveOfflineMatchSnapshot(snapshot);
    setSavedOfflineMatch(snapshot);
  };

  // --- Launch Local Same-Device Pass N Play Match ---
  const handleStartPassAndPlay = (mode: GameMode, seatConfigs: PassAndPlaySeatConfig[]) => {
    soundEngine.playTap();
    setErrorBanner(null);
    matchRewardAppliedRef.current = false;
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setLocalChatMessages([]);
    setUnreadChatCount(0);
    setIsOnlineMatch(false);
    setIsPassAndPlay(true);
    setActiveRoom(null);
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }

    const playerAvatarUrl = sanitizeAvatarPhotoUrl(authUser?.photoURL || profile.avatarUrl);
    const localSeats: PlayerSeat[] = seatConfigs.map((cfg, idx) => {
      const cleanName = sanitizeDisplayName(cfg.name);
      return {
        uid: idx === 0 ? myUid : cfg.isBot ? `bot-${cfg.color}` : `local-${cfg.color}`,
        name: cleanName,
        color: cfg.color,
        isBot: cfg.isBot,
        difficulty: cfg.isBot ? 'tactical' : undefined,
        ready: true,
        avatarId:
          idx === 0
            ? sanitizeAvatarId(profile.avatarId)
            : cfg.isBot
              ? getBotAvatarId(cleanName, idx)
              : ROYAL_AVATARS[idx % ROYAL_AVATARS.length].id,
        avatarUrl: idx === 0 ? playerAvatarUrl : '',
      };
    });

    const activeColors = localSeats.map((s) => s.color);
    const initial = createInitialGameState(mode, activeColors);
    setSeats(localSeats);
    setGameState(initial);
    setPaused(false);
    setScreen('PLAYING');
    const snapshot: SavedOfflineMatch = {
      mode,
      seats: localSeats,
      gameState: initial,
      isPassAndPlay: true,
      savedAt: Date.now(),
    };
    saveOfflineMatchSnapshot(snapshot);
    setSavedOfflineMatch(snapshot);
  };

  const handleResumeOffline = () => {
    if (!savedOfflineMatch) return;
    soundEngine.playTap();
    matchRewardAppliedRef.current = false;
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setIsOnlineMatch(false);
    setIsPassAndPlay(!!savedOfflineMatch.isPassAndPlay);
    setActiveRoom(null);
    setSeats(savedOfflineMatch.seats);
    setGameState(savedOfflineMatch.gameState);
    setPaused(false);
    setScreen('PLAYING');
  };

  // --- Launch Public Quick Match ---
  const handleStartQuickMatch = async (mode: GameMode, playerCount: 2 | 4) => {
    soundEngine.playTap();
    const user = await ensureSignedInForOnline();
    if (!user) return;
    setBusyMessage('Matching online table…');
    setErrorBanner(null);
    matchRewardAppliedRef.current = false;
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setIsPassAndPlay(false);

    try {
      const room = await findOrCreateQuickMatch({
        uid: user.uid,
        displayName: sanitizeDisplayName(user.displayName || profileRef.current.displayName),
        avatarId: sanitizeAvatarId(profileRef.current.avatarId),
        avatarUrl: sanitizeAvatarPhotoUrl(user.photoURL || profileRef.current.avatarUrl),
        mode,
        maxPlayers: mode === 'team' ? 4 : playerCount,
      });
      setIsOnlineMatch(true);
      setActiveRoom(room);
      setSeats(room.players);
      setScreen('LOBBY');
      attachRoomSubscription(room.code);
    } catch {
      setErrorBanner('Unable to connect to public matchmaking right now.');
    } finally {
      setBusyMessage(null);
    }
  };

  // --- Create Private Friend Room ---
  const handleCreatePrivateRoom = async (mode: GameMode, playerCount: 2 | 4) => {
    soundEngine.playTap();
    const user = await ensureSignedInForOnline();
    if (!user) return;
    setBusyMessage('Opening private room…');
    setErrorBanner(null);
    matchRewardAppliedRef.current = false;
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setIsPassAndPlay(false);

    try {
      const room = await createMultiplayerRoom({
        hostUid: user.uid,
        hostName: sanitizeDisplayName(user.displayName || profileRef.current.displayName),
        hostAvatarId: sanitizeAvatarId(profileRef.current.avatarId),
        hostAvatarUrl: sanitizeAvatarPhotoUrl(user.photoURL || profileRef.current.avatarUrl),
        mode,
        visibility: 'private',
        maxPlayers: mode === 'team' ? 4 : playerCount,
      });
      setIsOnlineMatch(true);
      setActiveRoom(room);
      setSeats(room.players);
      setScreen('LOBBY');
      attachRoomSubscription(room.code);
    } catch {
      setErrorBanner('Could not create private room. Please try again.');
    } finally {
      setBusyMessage(null);
    }
  };

  // --- Join Private Room by Code ---
  const handleJoinPrivateRoom = useCallback(
    async (code: string) => {
      soundEngine.playTap();
      const user = await ensureSignedInForOnline();
      if (!user) return;
      setBusyMessage(`Joining ${code.toUpperCase()}…`);
      setErrorBanner(null);
      matchRewardAppliedRef.current = false;
      setVictorySummary({
        open: false,
        coinsAwarded: 0,
        trophiesDelta: 0,
        winStreak: 0,
        newlyUnlockedAchievements: [],
      });
      setIsPassAndPlay(false);

      try {
        const { room, error } = await joinRoomByCode(
          code,
          user.uid,
          sanitizeDisplayName(user.displayName || profileRef.current.displayName),
          sanitizeAvatarId(profileRef.current.avatarId),
          sanitizeAvatarPhotoUrl(user.photoURL || profileRef.current.avatarUrl)
        );
        if (error || !room) {
          setErrorBanner(error || 'Room not found.');
          return;
        }
        setIsOnlineMatch(true);
        setActiveRoom(room);
        setSeats(room.players);
        setScreen(room.status === 'playing' ? 'PLAYING' : 'LOBBY');
        attachRoomSubscription(room.code);
      } finally {
        setBusyMessage(null);
      }
    },
    [attachRoomSubscription, ensureSignedInForOnline, setScreen]
  );

  // Handle shareable ?room=CODE invite URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode && inviteCode.length === 6 && authUser && screen === 'TITLE_MENU') {
      window.history.replaceState({}, '', '/');
      const timer = setTimeout(() => {
        void handleJoinPrivateRoom(inviteCode);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [authUser, handleJoinPrivateRoom, screen]);

  const handleHostStartRoom = async (fillWithBots: boolean) => {
    if (!activeRoom) return;
    soundEngine.playTap();
    setBusyMessage('Starting table…');
    try {
      await startMultiplayerMatch(activeRoom, fillWithBots);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleLeaveLobby = async () => {
    soundEngine.playTap();
    if (activeRoom && authUser) {
      await leaveWaitingRoom(activeRoom, authUser.uid);
    }
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }
    setActiveRoom(null);
    setIsOnlineMatch(false);
    setScreen('TITLE_MENU');
  };

  // --- Active Turn & Legality Derivations ---
  const currentTurnColor: PlayerColor | null = gameState
    ? getCurrentTurnColor(gameState)
    : null;

  const currentSeat = useMemo(
    () => seats.find((s) => s.color === currentTurnColor) || null,
    [seats, currentTurnColor]
  );

  const hasMatchWinner = Boolean(gameState && gameState.winnerOrder.length > 0);

  // Subtle 'Turn Ended' handoff animation whenever the active turn shifts between players
  useEffect(() => {
    let active = true;
    if (screen !== 'PLAYING' || !currentTurnColor || hasMatchWinner) {
      prevTurnColorRef.current = null;
      if (turnShiftTimerRef.current) {
        clearTimeout(turnShiftTimerRef.current);
        turnShiftTimerRef.current = null;
      }
      Promise.resolve().then(() => {
        if (active) setTurnShift(null);
      });
      return () => {
        active = false;
      };
    }

    const previousColor = prevTurnColorRef.current;
    prevTurnColorRef.current = currentTurnColor;

    if (previousColor && previousColor !== currentTurnColor) {
      if (turnShiftTimerRef.current) {
        clearTimeout(turnShiftTimerRef.current);
      }
      turnShiftSeqRef.current += 1;
      const shiftId = turnShiftSeqRef.current;
      Promise.resolve().then(() => {
        if (!active) return;
        setTurnShift({
          id: shiftId,
          endedColor: previousColor,
          nextColor: currentTurnColor,
        });
      });
      turnShiftTimerRef.current = setTimeout(() => {
        setTurnShift((prev) => (prev?.id === shiftId ? null : prev));
        turnShiftTimerRef.current = null;
      }, 1150);
    }

    return () => {
      active = false;
      if (turnShiftTimerRef.current) {
        clearTimeout(turnShiftTimerRef.current);
        turnShiftTimerRef.current = null;
      }
    };
  }, [screen, currentTurnColor, hasMatchWinner]);

  const isMyTurn = useMemo(() => {
    if (!gameState || !currentSeat || gameState.winnerOrder.length > 0) return false;
    if (currentSeat.isBot) return false;
    if (isPassAndPlay) return true;
    return currentSeat.uid === myUid;
  }, [gameState, currentSeat, isPassAndPlay, myUid]);

  const legalTokenIds = useMemo(() => {
    if (!gameState || !gameState.diceRolled || gameState.diceValue === null || !currentTurnColor) {
      return [];
    }
    return getLegalTokenIds(gameState, currentTurnColor, gameState.diceValue);
  }, [gameState, currentTurnColor]);

  const movePreviews = useMemo(() => {
    if (
      !gameState ||
      !currentTurnColor ||
      !gameState.diceRolled ||
      gameState.diceValue === null ||
      !isMyTurn ||
      rolling
    ) {
      return [];
    }
    return legalTokenIds.map((tokenId) =>
      describeLegalMove(gameState, currentTurnColor, tokenId, gameState.diceValue!)
    );
  }, [currentTurnColor, gameState, isMyTurn, legalTokenIds, rolling]);

  const activeRerollCharges =
    gameState?.mode === 'powerup' && currentTurnColor
      ? gameState.rerollCharges?.[currentTurnColor] ?? 0
      : 0;

  const canUseReroll =
    gameState?.mode === 'powerup' &&
    isMyTurn &&
    gameState.diceRolled &&
    !rolling &&
    activeRerollCharges > 0 &&
    gameState.winnerOrder.length === 0;

  // --- Hop-by-Hop Token Move Sequencer (Supports 2v2 Partner Control & Power-Up Boost +2) ---
  const executeTokenMove = useCallback(
    async (stateSnapshot: LudoGameState, tokenId: number, actorName: string) => {
      if (animatingRef.current) return;
      animatingRef.current = true;
      setHoveredTokenId(null);

      const turnColor = getCurrentTurnColor(stateSnapshot);
      const controlColor = getControlledColor(stateSnapshot, turnColor);
      const resolution = applyTokenMove(stateSnapshot, tokenId, actorName);

      const stepProgresses: number[] = [];
      if (resolution.fromProgress === -1) {
        for (let p = 0; p <= resolution.toProgress; p++) {
          stepProgresses.push(p);
        }
      } else {
        for (let p = resolution.fromProgress + 1; p <= resolution.toProgress; p++) {
          stepProgresses.push(p);
        }
      }

      for (let i = 0; i < stepProgresses.length; i++) {
        setAnimatingToken({
          color: controlColor,
          tokenId,
          progress: stepProgresses[i],
          hopTick: i,
        });
        soundEngine.playTokenHop(i);
        triggerHaptic(HAPTIC_PATTERNS.tokenHop, profileRef.current.hapticIntensity);
        await new Promise((r) => setTimeout(r, 90));
      }

      setAnimatingToken(null);

      if (resolution.captured) {
        soundEngine.playCapture();
        triggerHaptic(HAPTIC_PATTERNS.capture, profileRef.current.hapticIntensity);
        showBoardCallout('CAPTURE! +1 ROLL', 'capture');
        const [r, c] = getTokenGridCoord(controlColor, tokenId, resolution.toProgress);
        setCaptureBurst({ row: r, col: c, color: resolution.captured.color, id: Date.now() });
        setTimeout(() => setCaptureBurst(null), 520);
      } else if (resolution.shieldBlocked) {
        soundEngine.playShieldBlock();
        showBoardCallout('SHIELD SHATTERED!', 'brass');
      } else if (resolution.reachedHome) {
        soundEngine.playHomeCrown();
        triggerHaptic(HAPTIC_PATTERNS.homeCrown, profileRef.current.hapticIntensity);
        showBoardCallout('HOME CROWN! +1 ROLL', 'home');
      } else if (resolution.pickedPowerUp) {
        soundEngine.playPowerUp(resolution.pickedPowerUp);
        triggerHaptic(HAPTIC_PATTERNS.safeStar, profileRef.current.hapticIntensity);
        showBoardCallout(
          resolution.pickedPowerUp === 'shield'
            ? 'SHIELD ACTIVE!'
            : resolution.pickedPowerUp === 'boost'
              ? 'BOOST +2!'
              : 'REROLL CHARM!',
          'brass'
        );
      } else if (resolution.landedOnSafe) {
        soundEngine.playSafeStar();
        triggerHaptic(HAPTIC_PATTERNS.safeStar, profileRef.current.hapticIntensity);
      }

      setGameState(resolution.nextState);
      animatingRef.current = false;

      if (isOnlineMatch && activeRoom) {
        await commitOnlineGameState(
          activeRoom.code,
          resolution.nextState,
          resolution.matchFinished
        );
      } else {
        if (resolution.matchFinished) {
          recordMatchOutcome(resolution.nextState, seats);
        } else {
          const snap: SavedOfflineMatch = {
            mode: resolution.nextState.mode,
            seats,
            gameState: resolution.nextState,
            isPassAndPlay,
            savedAt: Date.now(),
          };
          saveOfflineMatchSnapshot(snap);
          setSavedOfflineMatch(snap);
        }
      }
    },
    [activeRoom, isOnlineMatch, isPassAndPlay, recordMatchOutcome, seats, showBoardCallout]
  );

  // --- Dice Roll Handler (Human or Bot) ---
  const executeDiceRoll = useCallback(
    async (stateSnapshot: LudoGameState, actorName: string, autoMoveIfSingle: boolean) => {
      if (rolling || animatingRef.current || stateSnapshot.diceRolled) return;
      setHoveredTokenId(null);
      setRolling(true);
      soundEngine.playDiceRoll();
      triggerHaptic(HAPTIC_PATTERNS.diceRoll, profileRef.current.hapticIntensity);

      await new Promise((r) => setTimeout(r, 380));
      const rolledVal = rollFairDice();
      setRolling(false);

      if (rolledVal === 6) {
        soundEngine.playSixBonus();
        triggerHaptic(HAPTIC_PATTERNS.sixBonus, profileRef.current.hapticIntensity);
      }

      const rollRes = applyDiceRoll(stateSnapshot, rolledVal, actorName);
      if (rollRes.tripleSixForfeit) {
        showBoardCallout('TRIPLE 6 — TURN PASSED', 'capture');
      } else if (rolledVal === 6) {
        showBoardCallout('LUCKY 6! BONUS ROLL', 'brass');
      } else if (rollRes.autoPassed) {
        showBoardCallout('NO MOVES — TURN PASSED', 'brass');
      }
      setGameState(rollRes.nextState);

      if (isOnlineMatch && activeRoom) {
        await commitOnlineGameState(activeRoom.code, rollRes.nextState, false);
      } else {
        const snap: SavedOfflineMatch = {
          mode: rollRes.nextState.mode,
          seats,
          gameState: rollRes.nextState,
          isPassAndPlay,
          savedAt: Date.now(),
        };
        saveOfflineMatchSnapshot(snap);
        setSavedOfflineMatch(snap);
      }

      const turnCol = getCurrentTurnColor(rollRes.nextState);
      const hasRerollOption =
        rollRes.nextState.mode === 'powerup' &&
        (rollRes.nextState.rerollCharges?.[turnCol] ?? 0) > 0;

      if (
        autoMoveIfSingle &&
        !rollRes.autoPassed &&
        rollRes.legalTokenIds.length === 1 &&
        !hasRerollOption
      ) {
        setTimeout(() => {
          executeTokenMove(rollRes.nextState, rollRes.legalTokenIds[0], actorName);
        }, 280);
      }
    },
    [activeRoom, executeTokenMove, isOnlineMatch, isPassAndPlay, rolling, seats, showBoardCallout]
  );

  const handleHumanRoll = useCallback(() => {
    if (!gameState || !currentSeat || !isMyTurn || gameState.diceRolled || rolling || animatingRef.current) {
      return;
    }
    executeDiceRoll(gameState, currentSeat.name, true);
  }, [currentSeat, executeDiceRoll, gameState, isMyTurn, rolling]);

  const handleHumanSelectToken = useCallback(
    (tokenId: number) => {
      if (!gameState || !currentSeat || !isMyTurn || !gameState.diceRolled || animatingRef.current) {
        return;
      }
      if (!legalTokenIds.includes(tokenId)) return;
      executeTokenMove(gameState, tokenId, currentSeat.name);
    },
    [currentSeat, executeTokenMove, gameState, isMyTurn, legalTokenIds]
  );

  const handleUseReroll = useCallback(async () => {
    if (!gameState || !currentSeat || !canUseReroll || animatingRef.current) return;
    const nextState = applyPowerUpReroll(gameState, currentSeat.name);
    if (!nextState) return;
    soundEngine.playPowerUp('reroll');
    showBoardCallout('ROYAL REROLL!', 'brass');
    setHoveredTokenId(null);
    setGameState(nextState);

    if (isOnlineMatch && activeRoom) {
      await commitOnlineGameState(activeRoom.code, nextState, false);
    } else {
      const snap: SavedOfflineMatch = {
        mode: nextState.mode,
        seats,
        gameState: nextState,
        isPassAndPlay,
        savedAt: Date.now(),
      };
      saveOfflineMatchSnapshot(snap);
      setSavedOfflineMatch(snap);
    }
  }, [activeRoom, canUseReroll, currentSeat, gameState, isOnlineMatch, isPassAndPlay, seats, showBoardCallout]);

  // --- 5-Minute Blitz Synchronized Match Clock ---
  const blitzEndsAt =
    screen === 'PLAYING' &&
    gameState?.mode === 'blitz' &&
    gameState.winnerOrder.length === 0 &&
    typeof gameState.blitzEndsAt === 'number'
      ? gameState.blitzEndsAt
      : null;

  const blitzCtxRef = useRef({
    gameState,
    seats,
    activeRoom,
    isOnlineMatch,
    recordMatchOutcome,
  });

  useEffect(() => {
    blitzCtxRef.current = {
      gameState,
      seats,
      activeRoom,
      isOnlineMatch,
      recordMatchOutcome,
    };
  }, [activeRoom, gameState, isOnlineMatch, recordMatchOutcome, seats]);

  useEffect(() => {
    if (blitzEndsAt === null) return;
    let finalized = false;

    const tick = () => {
      const remaining = Math.max(0, blitzEndsAt - Date.now());
      setBlitzClock({ endsAt: blitzEndsAt, remainingMs: remaining });

      if (remaining <= 0 && !finalized && !animatingRef.current) {
        const ctx = blitzCtxRef.current;
        if (!ctx.gameState || ctx.gameState.winnerOrder.length > 0) return;
        const canFinalize =
          !ctx.isOnlineMatch || (ctx.activeRoom && ctx.activeRoom.hostUid === myUid);
        if (!canFinalize) return;

        finalized = true;
        const finishedState = finishBlitzByTime(ctx.gameState, ctx.seats);
        setGameState(finishedState);
        if (ctx.isOnlineMatch && ctx.activeRoom) {
          void commitOnlineGameState(ctx.activeRoom.code, finishedState, true);
        } else {
          void ctx.recordMatchOutcome(finishedState, ctx.seats);
        }
      }
    };

    const initT = setTimeout(tick, 0);
    const interval = setInterval(tick, 250);
    return () => {
      clearTimeout(initT);
      clearInterval(interval);
    };
  }, [blitzEndsAt, myUid]);

  const blitzRemainingMs =
    blitzEndsAt !== null
      ? blitzClock?.endsAt === blitzEndsAt
        ? blitzClock.remainingMs
        : BLITZ_DURATION_MS
      : null;

  // --- Online 15-Second Turn Timer Enforcement ---
  const handleTurnTimeout = useCallback(
    async (stateSnapshot: LudoGameState, seatSnapshot: PlayerSeat) => {
      if (!isOnlineMatch || !activeRoom || animatingRef.current) return;
      if (stateSnapshot.winnerOrder.length > 0) return;

      if (stateSnapshot.diceRolled && stateSnapshot.diceValue !== null) {
        const chosen = chooseBotMove(
          stateSnapshot,
          seatSnapshot.color,
          stateSnapshot.diceValue,
          'casual'
        );
        if (chosen !== -1) {
          showBoardCallout('TIME UP — AUTO MOVED', 'capture');
          await executeTokenMove(stateSnapshot, chosen, seatSnapshot.name);
          return;
        }
      }

      const nextState = applyTurnTimeout(stateSnapshot, seatSnapshot.name);
      soundEngine.playTimerTick(true);
      showBoardCallout('TIME UP — TURN PASSED', 'capture');
      setHoveredTokenId(null);
      setGameState(nextState);
      await commitOnlineGameState(activeRoom.code, nextState, false);
    },
    [activeRoom, executeTokenMove, isOnlineMatch, showBoardCallout]
  );

  // Strictly keyed off turn state (never chat/reactions!) so social activity never resets the 15s timer
  const activeOnlineTimerKey =
    screen === 'PLAYING' &&
    isOnlineMatch &&
    activeRoom &&
    gameState &&
    gameState.winnerOrder.length === 0
      ? `${activeRoom.code}-${gameState.turnCount}-${gameState.turnIndex}-${gameState.diceRolled ? 'move' : 'roll'}-${gameState.lastAction?.seq ?? 0}`
      : null;

  const onlineTimerContextRef = useRef({
    gameState,
    currentSeat,
    activeRoom,
    isMyTurn,
    rolling,
    handleTurnTimeout,
  });

  useEffect(() => {
    onlineTimerContextRef.current = {
      gameState,
      currentSeat,
      activeRoom,
      isMyTurn,
      rolling,
      handleTurnTimeout,
    };
  }, [activeRoom, currentSeat, gameState, handleTurnTimeout, isMyTurn, rolling]);

  useEffect(() => {
    if (!activeOnlineTimerKey) return;

    const deadline = Date.now() + ONLINE_TURN_LIMIT_MS;
    let lastTickedSec = -1;
    let enforced = false;

    const tick = () => {
      const ctx = onlineTimerContextRef.current;
      if (!ctx.gameState || !ctx.currentSeat || !ctx.activeRoom) return;

      const msLeft = deadline - Date.now();
      const clampedMs = Math.max(0, msLeft);
      setTurnTimer({ key: activeOnlineTimerKey, remainingMs: clampedMs });

      const secLeft = Math.ceil(clampedMs / 1000);
      if (ctx.isMyTurn && secLeft >= 1 && secLeft <= 5 && secLeft !== lastTickedSec) {
        lastTickedSec = secLeft;
        soundEngine.playTimerTick(secLeft <= 3);
        if (secLeft === 3) {
          triggerHaptic(14, profileRef.current.hapticIntensity);
        }
      }

      if (enforced || ctx.rolling || animatingRef.current) return;

      if (ctx.isMyTurn && msLeft <= 0) {
        enforced = true;
        void ctx.handleTurnTimeout(ctx.gameState, ctx.currentSeat);
      } else if (!ctx.isMyTurn && !ctx.currentSeat.isBot) {
        const graceMs = ctx.activeRoom.hostUid === myUid ? -1500 : -3200;
        if (msLeft <= graceMs) {
          enforced = true;
          void ctx.handleTurnTimeout(ctx.gameState, ctx.currentSeat);
        }
      }
    };

    const initialTimer = setTimeout(tick, 0);
    const interval = setInterval(tick, 100);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [activeOnlineTimerKey, myUid]);

  const onlineTurnRemainingMs = activeOnlineTimerKey
    ? turnTimer?.key === activeOnlineTimerKey
      ? turnTimer.remainingMs
      : ONLINE_TURN_LIMIT_MS
    : null;
  const onlineTurnRemainingSec =
    onlineTurnRemainingMs !== null ? Math.ceil(onlineTurnRemainingMs / 1000) : null;

  // --- Automated AI Bot Turn Runner ---
  useEffect(() => {
    if (screen !== 'PLAYING' || paused || !gameState || !currentSeat) return;
    if (gameState.winnerOrder.length > 0) return;
    if (!currentSeat.isBot) return;
    if (rolling || animatingRef.current) return;

    if (isOnlineMatch && activeRoom && activeRoom.hostUid !== myUid) return;

    if (botTimerRef.current) clearTimeout(botTimerRef.current);

    if (!gameState.diceRolled) {
      botTimerRef.current = setTimeout(() => {
        executeDiceRoll(gameState, currentSeat.name, false);
      }, 640);
    } else if (gameState.diceValue !== null) {
      botTimerRef.current = setTimeout(() => {
        const chosen = chooseBotMove(
          gameState,
          currentSeat.color,
          gameState.diceValue!,
          currentSeat.difficulty || 'tactical'
        );
        if (chosen !== -1) {
          executeTokenMove(gameState, chosen, currentSeat.name);
        }
      }, 520);
    }

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    activeRoom,
    currentSeat,
    executeDiceRoll,
    executeTokenMove,
    gameState,
    isOnlineMatch,
    myUid,
    paused,
    rolling,
    screen,
  ]);

  // --- Keyboard Shortcuts (Space to Roll, Esc to Pause) ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Escape') {
        if (
          showLeaderboard ||
          showChallenges ||
          showThemes ||
          showRules ||
          showProfile ||
          showSpinWheel ||
          showSocialDrawer
        ) {
          setShowLeaderboard(false);
          setShowChallenges(false);
          setShowThemes(false);
          setShowRules(false);
          setShowProfile(false);
          setShowSpinWheel(false);
          setShowSocialDrawer(false);
          return;
        }
        if (screen === 'PLAYING' && !victorySummary.open) {
          setPaused((p) => !p);
        }
      } else if (
        e.code === 'Space' &&
        screen === 'PLAYING' &&
        !paused &&
        !showRules &&
        !showSocialDrawer &&
        !victorySummary.open
      ) {
        e.preventDefault();
        handleHumanRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleHumanRoll,
    paused,
    screen,
    showChallenges,
    showLeaderboard,
    showProfile,
    showRules,
    showSocialDrawer,
    showSpinWheel,
    showThemes,
    victorySummary.open,
  ]);

  // --- Helper: Check Collector Achievement on Cosmetic Unlocks ---
  const withCollectorCheck = (candidate: PlayerProfile): {
    profile: PlayerProfile;
    unlockedCollector: boolean;
  } => {
    if (
      !candidate.achievements.includes('royal-collector') &&
      countUnlockedCosmetics(candidate) >= 3
    ) {
      return {
        profile: {
          ...candidate,
          coins: candidate.coins + 160,
          achievements: [...candidate.achievements, 'royal-collector'],
        },
        unlockedCollector: true,
      };
    }
    return { profile: candidate, unlockedCollector: false };
  };

  // --- Progression Handlers (Daily Spin, Quests, Vault: Boards / Dice / Pawns) ---
  const handleDailySpinClaim = async (slice: SpinWheelSlice) => {
    const today = getTodayDateKey();
    const prev = profileRef.current;
    if (prev.lastSpinDate === today) return;

    const coinsGain = slice.kind === 'trophies' ? 0 : slice.amount;
    const trophiesGain = slice.kind === 'trophies' ? slice.amount : 0;

    const nextProfile: PlayerProfile = {
      ...prev,
      coins: prev.coins + coinsGain,
      trophies: prev.trophies + trophiesGain,
      lastSpinDate: today,
    };
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: coinsGain,
      trophiesDelta: trophiesGain,
      lastSpinDate: today,
    });
  };

  const handleClaimDailyStreak = async () => {
    const today = getTodayDateKey();
    const prev = profileRef.current;
    if (!canClaimDailyStreakReward(prev.lastDailyRewardDate, today)) return;

    const streakDay = Math.max(1, prev.streak || 1);
    const bonusCoins = getDailyStreakBonusCoins(streakDay);
    const longestStreak = Math.max(streakDay, prev.longestStreak || 1);

    soundEngine.playHomeCrown();
    const nextProfile: PlayerProfile = {
      ...prev,
      coins: prev.coins + bonusCoins,
      streak: streakDay,
      longestStreak,
      lastActiveDate: today,
      lastDailyRewardDate: today,
    };
    setProfile(nextProfile);

    streakToastSeqRef.current += 1;
    const toastId = streakToastSeqRef.current;
    setStreakRewardToast({ id: toastId, day: streakDay, coins: bonusCoins });
    if (streakToastTimerRef.current) clearTimeout(streakToastTimerRef.current);
    streakToastTimerRef.current = setTimeout(() => {
      setStreakRewardToast((curr) => (curr?.id === toastId ? null : curr));
    }, 2400);

    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: bonusCoins,
      streak: streakDay,
      longestStreak,
      lastDailyRewardDate: today,
    });
  };

  const handleClaimChallenge = async (quest: DailyChallengeDef) => {
    soundEngine.playHomeCrown();
    const today = getTodayDateKey();
    const daily =
      profile.dailyProgress.dateKey === today
        ? profile.dailyProgress
        : { dateKey: today, progress: {}, claimedIds: [] };
    if (daily.claimedIds.includes(quest.id)) return;

    const nextProfile: PlayerProfile = {
      ...profile,
      coins: profile.coins + quest.rewardCoins,
      dailyProgress: {
        ...daily,
        claimedIds: [...daily.claimedIds, quest.id],
      },
    };
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: quest.rewardCoins,
    });
  };

  const handleUnlockTheme = async (themeId: ThemeId) => {
    const target = BOARD_THEMES[themeId];
    if (!target || profile.unlockedThemes.includes(themeId)) return;
    const freeByWins = target.requiredWins !== undefined && profile.wins >= target.requiredWins;
    if (!freeByWins && profile.coins < target.costCoins) return;

    soundEngine.playHomeCrown();
    const cost = freeByWins ? 0 : target.costCoins;
    const base: PlayerProfile = {
      ...profile,
      coins: profile.coins - cost,
      unlockedThemes: [...profile.unlockedThemes, themeId],
      equippedTheme: themeId,
    };
    const { profile: nextProfile, unlockedCollector } = withCollectorCheck(base);
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: -cost + (unlockedCollector ? 160 : 0),
      unlockedThemes: [themeId],
      equippedTheme: themeId,
      ...(unlockedCollector ? { achievements: ['royal-collector'] } : {}),
    });
  };

  const handleEquipTheme = async (themeId: ThemeId) => {
    if (!profile.unlockedThemes.includes(themeId)) return;
    soundEngine.playTap();
    const nextProfile: PlayerProfile = {
      ...profile,
      equippedTheme: themeId,
    };
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      equippedTheme: themeId,
    });
  };

  const handleUnlockDiceSkin = async (skinId: DiceSkinId) => {
    const target = DICE_SKINS[skinId];
    if (!target || profile.unlockedDiceSkins.includes(skinId)) return;
    if (profile.coins < target.costCoins) return;

    soundEngine.playHomeCrown();
    const base: PlayerProfile = {
      ...profile,
      coins: profile.coins - target.costCoins,
      unlockedDiceSkins: [...profile.unlockedDiceSkins, skinId],
      equippedDiceSkin: skinId,
    };
    const { profile: nextProfile, unlockedCollector } = withCollectorCheck(base);
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: -target.costCoins + (unlockedCollector ? 160 : 0),
      unlockedDiceSkins: [skinId],
      equippedDiceSkin: skinId,
      ...(unlockedCollector ? { achievements: ['royal-collector'] } : {}),
    });
  };

  const handleEquipDiceSkin = async (skinId: DiceSkinId) => {
    if (!profile.unlockedDiceSkins.includes(skinId)) return;
    soundEngine.playTap();
    const nextProfile: PlayerProfile = {
      ...profile,
      equippedDiceSkin: skinId,
    };
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      equippedDiceSkin: skinId,
    });
  };

  const handleUnlockPawnSkin = async (skinId: PawnSkinId) => {
    const target = PAWN_SKINS[skinId];
    if (!target || profile.unlockedPawnSkins.includes(skinId)) return;
    if (profile.coins < target.costCoins) return;

    soundEngine.playHomeCrown();
    const base: PlayerProfile = {
      ...profile,
      coins: profile.coins - target.costCoins,
      unlockedPawnSkins: [...profile.unlockedPawnSkins, skinId],
      equippedPawnSkin: skinId,
    };
    const { profile: nextProfile, unlockedCollector } = withCollectorCheck(base);
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      coinsDelta: -target.costCoins + (unlockedCollector ? 160 : 0),
      unlockedPawnSkins: [skinId],
      equippedPawnSkin: skinId,
      ...(unlockedCollector ? { achievements: ['royal-collector'] } : {}),
    });
  };

  const handleEquipPawnSkin = async (skinId: PawnSkinId) => {
    if (!profile.unlockedPawnSkins.includes(skinId)) return;
    soundEngine.playTap();
    const nextProfile: PlayerProfile = {
      ...profile,
      equippedPawnSkin: skinId,
    };
    setProfile(nextProfile);
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      equippedPawnSkin: skinId,
    });
  };

  const handleSelectAvatar = async (avatarId: AvatarSelectionId) => {
    soundEngine.playTap();
    const safeId = sanitizeAvatarId(avatarId);
    const resolvedPhotoUrl = sanitizeAvatarPhotoUrl(
      authUser?.photoURL || profileRef.current.avatarUrl
    );
    const nextProfile: PlayerProfile = {
      ...profileRef.current,
      avatarId: safeId,
      avatarUrl: resolvedPhotoUrl,
    };
    setProfile(nextProfile);

    if (!isOnlineMatch && seats.length > 0) {
      setSeats((prev) =>
        prev.map((seat) =>
          seat.uid === myUid
            ? { ...seat, avatarId: safeId, avatarUrl: resolvedPhotoUrl }
            : seat
        )
      );
    }

    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      avatarId: safeId,
      avatarUrl: resolvedPhotoUrl,
    });
  };

  const handleChangeHapticIntensity = async (intensity: HapticIntensity) => {
    const safeIntensity = sanitizeHapticIntensity(intensity);
    soundEngine.playTap();
    const nextProfile: PlayerProfile = {
      ...profileRef.current,
      hapticIntensity: safeIntensity,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    if (safeIntensity !== 'none') {
      triggerHaptic(HAPTIC_PATTERNS.safeStar, safeIntensity);
    }
    await persistProfileUpdate(authUser?.uid || null, nextProfile, {
      hapticIntensity: safeIntensity,
    });
  };

  // --- Social Lounge: Animated Stickers & Live Chat ---
  const handleSendSticker = async (emote: string, label: string) => {
    soundEngine.playEmotePop();
    if (isOnlineMatch && activeRoom) {
      await sendRoomReaction(activeRoom.code, myUid, profile.displayName, emote, label);
    } else {
      emoteSeqRef.current += 1;
      const id = `local-emote-${emoteSeqRef.current}`;
      setFloatingEmote({ id, senderName: profile.displayName, emote, label });
      setTimeout(() => {
        setFloatingEmote((curr) => (curr?.id === id ? null : curr));
      }, 2400);
    }
  };

  const handleSendChatMessage = async (text: string) => {
    const cleaned = text.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!cleaned) return;
    const mySeatColor: PlayerColor =
      seats.find((s) => s.uid === myUid)?.color || currentTurnColor || 'red';

    if (isOnlineMatch && activeRoom) {
      await sendRoomChatMessage(
        activeRoom.code,
        activeRoom.chatMessages,
        myUid,
        profile.displayName,
        mySeatColor,
        cleaned
      );
    } else {
      soundEngine.playChatPing();
      const localMsg: RoomChatMessage = {
        id: `local-msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderUid: myUid,
        senderName: isPassAndPlay && currentSeat ? currentSeat.name : profile.displayName,
        senderColor: isPassAndPlay && currentTurnColor ? currentTurnColor : mySeatColor,
        text: cleaned,
        sentAt: Date.now(),
      };
      setLocalChatMessages((prev) => [...prev, localMsg].slice(-20));
    }
  };

  const handlePlayAgain = () => {
    soundEngine.playTap();
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    if (isOnlineMatch && activeRoom) {
      handleStartQuickMatch(activeRoom.mode, activeRoom.maxPlayers);
    } else if (gameState && isPassAndPlay) {
      handleStartPassAndPlay(
        gameState.mode,
        seats.map((s) => ({ color: s.color, name: s.name, isBot: s.isBot }))
      );
    } else if (gameState) {
      const len = gameState.activeColors.length;
      const count = (len === 2 ? 2 : len === 3 ? 3 : 4) as 2 | 3 | 4;
      const diff = seats.find((s) => s.isBot)?.difficulty || 'tactical';
      handleStartOffline(gameState.mode, count, diff);
    }
  };

  const handleReturnTitle = () => {
    soundEngine.playTap();
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }
    setVictorySummary({
      open: false,
      coinsAwarded: 0,
      trophiesDelta: 0,
      winStreak: 0,
      newlyUnlockedAchievements: [],
    });
    setShowSocialDrawer(false);
    setPaused(false);
    setActiveRoom(null);
    setIsOnlineMatch(false);
    setScreen('TITLE_MENU');
  };

  const handleCopyActiveRoom = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setCopiedRoomCode(true);
      setTimeout(() => setCopiedRoomCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleShareActiveRoom = async () => {
    if (!activeRoom) return;
    const url = `${window.location.origin}/?room=${activeRoom.code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Loodu Royale Table',
          text: `Watch or join room ${activeRoom.code} on Loodu Royale!`,
          url,
        });
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRoomCode(true);
      setTimeout(() => setCopiedRoomCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const activeChatMessages = isOnlineMatch ? activeRoom?.chatMessages || [] : localChatMessages;

  const screenSlideOffset = prefersReducedMotion ? 0 : 40;
  const screenVariants = {
    enter: (dir: number) => ({
      opacity: 0,
      x: dir * screenSlideOffset,
    }),
    center: {
      opacity: 1,
      x: 0,
      transition: {
        duration: prefersReducedMotion ? 0.12 : 0.28,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    },
    exit: (dir: number) => ({
      opacity: 0,
      x: dir * -screenSlideOffset,
      transition: {
        duration: prefersReducedMotion ? 0.1 : 0.2,
        ease: [0.4, 0, 1, 1] as const,
      },
    }),
  };

  return (
    <div
      className="relative min-h-dvh w-full overflow-x-hidden"
      style={{ background: activeTheme.arenaGradient }}
    >
      {/* Animated Screen Router */}
      <AnimatePresence mode="wait" initial={false} custom={navDirection}>
        {screen === 'TITLE_MENU' && (
          <motion.div
            key="TITLE_MENU"
            custom={navDirection}
            variants={screenVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="w-full min-h-dvh"
          >
            <TitleScreen
              profile={profile}
              todayKey={todayKey}
              theme={activeTheme}
              isSignedIn={!!authUser}
              isOnline={isOnline}
              latency={networkLatency}
              syncing={syncing}
              muted={muted}
              savedOfflineMatch={savedOfflineMatch}
              busyMessage={busyMessage}
              errorBanner={errorBanner}
              onToggleMute={handleToggleMute}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onStartOffline={handleStartOffline}
              onStartPassAndPlay={handleStartPassAndPlay}
              onResumeOffline={handleResumeOffline}
              onStartQuickMatch={handleStartQuickMatch}
              onCreatePrivateRoom={handleCreatePrivateRoom}
              onJoinPrivateRoom={handleJoinPrivateRoom}
              onOpenLeaderboard={() => {
                soundEngine.playTap();
                setShowLeaderboard(true);
                refreshLeaderboard();
              }}
              onOpenChallenges={() => {
                soundEngine.playTap();
                setShowChallenges(true);
              }}
              onOpenThemes={() => {
                soundEngine.playTap();
                setShowThemes(true);
              }}
              onOpenRules={() => {
                soundEngine.playTap();
                setShowRules(true);
              }}
              onOpenProfile={() => {
                soundEngine.playTap();
                setShowProfile(true);
              }}
              onOpenSpinWheel={() => {
                soundEngine.playTap();
                setShowSpinWheel(true);
              }}
              onClaimDailyStreak={handleClaimDailyStreak}
            />
          </motion.div>
        )}

        {screen === 'LOBBY' && activeRoom && (
          <motion.div
            key={`LOBBY-${activeRoom.code}`}
            custom={navDirection}
            variants={screenVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="w-full min-h-dvh"
          >
            <OnlineLobby
              room={activeRoom}
              myUid={myUid}
              theme={activeTheme}
              latency={networkLatency}
              starting={!!busyMessage}
              onStartMatch={handleHostStartRoom}
              onLeave={handleLeaveLobby}
            />
          </motion.div>
        )}

        {screen === 'PLAYING' && gameState && currentTurnColor && currentSeat && (
          <motion.div
            key="PLAYING"
            custom={navDirection}
            variants={screenVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="relative min-h-dvh lg:h-auto lg:min-h-dvh w-full flex flex-col justify-between overflow-x-hidden overflow-y-auto lg:overflow-hidden"
            style={{ background: activeTheme.arenaGradient, color: activeTheme.textPrimary }}
          >
            {/* Subtle Carved Walnut Tabletop Texture Overlay */}
            {activeTheme.id === 'royal-heritage' && (
              <div className="pointer-events-none absolute inset-0 opacity-22">
                <Image
                  src={walnutTexture}
                  alt=""
                  fill
                  sizes="100vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
            )}

            {/* Compact Top Tabletop HUD Strip */}
            <header className="relative z-20 w-full max-w-7xl mx-auto px-2.5 sm:px-6 pt-safe pb-1 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <RoyalCrestLogo compact accentColor={activeTheme.accentPrimary} />
                <span className="hidden sm:inline text-xs opacity-40" aria-hidden="true">
                  ·
                </span>
                <span
                  className="hidden sm:inline text-xs font-medium truncate"
                  style={{ color: activeTheme.textMuted }}
                >
                  {(GAME_MODE_META[gameState.mode] || GAME_MODE_META.classic).shortName}
                  {isOnlineMatch && activeRoom
                    ? ` · Room ${activeRoom.code}`
                    : isPassAndPlay
                      ? ' · Pass N Play'
                      : ' · VS Computer'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Synchronized 5-Minute Blitz Countdown Pill */}
                {gameState.mode === 'blitz' && blitzRemainingMs !== null && (
                  <div
                    className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-extrabold tabular-nums flex items-center gap-1.5"
                    style={{
                      backgroundColor:
                        blitzRemainingMs <= 30_000
                          ? 'rgba(185, 28, 28, 0.85)'
                          : 'rgba(200, 155, 60, 0.18)',
                      borderColor:
                        blitzRemainingMs <= 30_000 ? '#F87171' : activeTheme.accentPrimary,
                      color: '#FFFDF8',
                    }}
                  >
                    <Timer className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatBlitzClock(blitzRemainingMs)}</span>
                  </div>
                )}

                {isOnlineMatch && activeRoom && (
                  <>
                    <NetworkLatencyIndicator
                      latency={networkLatency}
                      variant="hud"
                      mutedColor={activeTheme.textMuted}
                    />
                    <button
                      type="button"
                      onClick={handleCopyActiveRoom}
                      className="hidden sm:flex min-h-[44px] px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 font-mono text-xs font-bold tracking-widest items-center gap-1.5 cursor-pointer"
                    >
                      <span>{activeRoom.code}</span>
                      {copiedRoomCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 opacity-70" />
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setShowRules(true);
                  }}
                  aria-label="How to play"
                  title="How to play"
                  className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 opacity-85" />
                </button>

                {/* Tabletop Social Lounge Button (Stickers + Live Chat) */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setUnreadChatCount(0);
                    setShowSocialDrawer(true);
                  }}
                  aria-label="Open tabletop stickers and live chat"
                  title="Stickers & Live Chat"
                  className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" style={{ color: activeTheme.accentPrimary }} />
                  {unreadChatCount > 0 && (
                    <span
                      className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-extrabold flex items-center justify-center shadow"
                      style={{
                        backgroundColor: activeTheme.accentPrimary,
                        color: activeTheme.accentText,
                      }}
                    >
                      {unreadChatCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 opacity-70" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setPaused(true);
                  }}
                  aria-label="Pause match"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Floating Animated Sticker Toast */}
            <AnimatePresence>
              {floatingEmote && (
                <motion.div
                  key={floatingEmote.id}
                  initial={{ opacity: 0, y: -12, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                  className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl border shadow-2xl flex items-center gap-2.5 text-sm font-semibold"
                  style={{
                    backgroundColor: activeTheme.panelBg,
                    borderColor: `${activeTheme.accentPrimary}AA`,
                  }}
                >
                  <span className="text-2xl leading-none">{floatingEmote.emote}</span>
                  <span>{floatingEmote.senderName}:</span>
                  <span style={{ color: activeTheme.accentPrimary }}>{floatingEmote.label}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Responsive Tabletop Area */}
            <main className="relative z-10 flex-1 min-h-0 w-full max-w-7xl mx-auto px-2.5 sm:px-6 py-1 sm:py-3 flex flex-col justify-between lg:grid lg:grid-cols-12 gap-1.5 sm:gap-2.5 lg:gap-8 lg:items-center pb-safe">
              {/* Board Stage */}
              <div className="lg:col-span-7 xl:col-span-8 flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2">
                {/* Compact Mobile-Only Player Turn & Progress Strip */}
                <div
                  className={`lg:hidden w-full max-w-[min(95vw,560px)] grid gap-1.5 shrink-0 ${
                    seats.length >= 4
                      ? 'grid-cols-2 sm:grid-cols-4'
                      : seats.length === 3
                        ? 'grid-cols-2 sm:grid-cols-3'
                        : 'grid-cols-2'
                  }`}
                >
                  {seats.map((seat) => {
                    const house = activeTheme.houses[seat.color];
                    const isTurn = seat.color === currentTurnColor;
                    const isTurnEnded = turnShift?.endedColor === seat.color;
                    const isTurnArriving = isTurn && turnShift?.nextColor === seat.color;
                    const homeCount = (gameState.tokens[seat.color] || []).filter(
                      (p) => p === 56
                    ).length;
                    const totalTokens = gameState.mode === 'rush' ? 2 : 4;
                    const blitzPts = gameState.blitzScores?.[seat.color] ?? 0;

                    return (
                      <motion.div
                        key={seat.color}
                        animate={
                          prefersReducedMotion
                            ? { opacity: isTurnEnded ? 0.8 : 1, scale: 1 }
                            : isTurnEnded
                              ? { scale: [1, 0.965, 1], opacity: [1, 0.76, 1] }
                              : isTurnArriving
                                ? { scale: [0.98, 1.02, 1], opacity: 1 }
                                : { scale: 1, opacity: 1 }
                        }
                        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                        className="relative overflow-hidden flex items-center justify-between gap-1 px-2 py-1 rounded-xl border transition-colors"
                        style={{
                          backgroundColor: isTurn
                            ? `${house.base}2E`
                            : `${activeTheme.panelBg}CC`,
                          borderColor: isTurn
                            ? 'transparent'
                            : 'rgba(255,255,255,0.08)',
                        }}
                      >
                        {isTurn && (
                          <motion.span
                            layoutId="mobile-active-turn-ring"
                            aria-hidden="true"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0.12 }
                                : { type: 'spring', stiffness: 420, damping: 32 }
                            }
                            className="pointer-events-none absolute inset-0 rounded-xl border"
                            style={{
                              borderColor: activeTheme.accentPrimary,
                              boxShadow: `inset 0 0 0 1px ${activeTheme.accentPrimary}55`,
                            }}
                          />
                        )}

                        {isTurnArriving && !prefersReducedMotion && (
                          <motion.span
                            key={`mobile-arrive-${turnShift?.id}`}
                            aria-hidden="true"
                            initial={{ x: '-110%', opacity: 0.5 }}
                            animate={{ x: '130%', opacity: 0 }}
                            transition={{ duration: 0.6, ease: 'easeOut' }}
                            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                            style={{
                              background: `linear-gradient(90deg, transparent, ${activeTheme.accentPrimary}45, transparent)`,
                            }}
                          />
                        )}

                        <div className="relative z-10 flex items-center gap-1.5 min-w-0">
                          <PlayerAvatar
                            name={seat.name}
                            avatarId={seat.avatarId}
                            avatarUrl={seat.avatarUrl}
                            size="xs"
                            ringColor={house.base}
                            accentColor={activeTheme.accentPrimary}
                            isActive={isTurn}
                            cornerBadge={
                              gameState.mode === 'team'
                                ? getTeamForColor(seat.color)
                                : house.symbol
                            }
                            cornerBadgeBg={house.base}
                            cornerBadgeColor={house.text}
                          />
                          <span className="text-[11px] font-semibold truncate">
                            {seat.name.split(' ')[0]}
                          </span>
                        </div>
                        <div className="relative z-10 flex items-center gap-1 shrink-0">
                          {isTurn && onlineTurnRemainingSec !== null && (
                            <span
                              className="font-mono text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md"
                              style={{
                                backgroundColor:
                                  onlineTurnRemainingSec <= 3
                                    ? 'rgba(220, 38, 38, 0.85)'
                                    : onlineTurnRemainingSec <= 5
                                      ? 'rgba(217, 119, 6, 0.78)'
                                      : `${activeTheme.accentPrimary}2E`,
                                color:
                                  onlineTurnRemainingSec <= 5
                                    ? '#FFFDF8'
                                    : activeTheme.accentPrimary,
                              }}
                            >
                              {onlineTurnRemainingSec}s
                            </span>
                          )}
                          <span
                            className="font-mono text-[11px] font-bold tabular-nums"
                            style={{
                              color: isTurn ? activeTheme.accentPrimary : activeTheme.textMuted,
                            }}
                          >
                            {gameState.mode === 'blitz'
                              ? `${blitzPts}p`
                              : `${homeCount}/${totalTokens}`}
                          </span>
                        </div>

                        <AnimatePresence>
                          {isTurnEnded && (
                            <motion.span
                              key={`mobile-ended-${turnShift?.id}`}
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: 4 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: -4 }
                              }
                              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl text-[10px] font-semibold tracking-wide uppercase backdrop-blur-[2px]"
                              style={{
                                backgroundColor: `${activeTheme.panelBg}E6`,
                                color: activeTheme.textMuted,
                              }}
                            >
                              Turn Ended
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })}
                </div>

                <LudoBoard
                  gameState={gameState}
                  seats={seats}
                  theme={activeTheme}
                  pawnSkin={activePawnSkin}
                  legalTokenIds={legalTokenIds}
                  movePreviews={movePreviews}
                  hoveredTokenId={hoveredTokenId}
                  canSelectToken={isMyTurn && gameState.diceRolled && !rolling}
                  animatingToken={animatingToken}
                  captureBurst={captureBurst}
                  boardCallout={boardCallout}
                  turnTimeRemainingMs={onlineTurnRemainingMs}
                  turnTimeTotalMs={ONLINE_TURN_LIMIT_MS}
                  onHoverToken={setHoveredTokenId}
                  onSelectToken={handleHumanSelectToken}
                />
              </div>

              {/* Right / Bottom Thumb-Zone Command Deck */}
              <aside className="lg:col-span-5 xl:col-span-4 w-full max-w-[min(95vw,560px)] lg:max-w-none mx-auto flex flex-col gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
                <div className="relative">
                  <DiceTray
                    value={gameState.diceValue}
                    rolling={rolling}
                    canRoll={
                      isMyTurn &&
                      !gameState.diceRolled &&
                      !rolling &&
                      gameState.winnerOrder.length === 0
                    }
                    activeColor={currentTurnColor}
                    activePlayerName={currentSeat.name}
                    activeAvatarId={currentSeat.avatarId}
                    activeAvatarUrl={currentSeat.avatarUrl}
                    isMyTurn={isMyTurn}
                    isPassAndPlay={isPassAndPlay}
                    waitingForTokenChoice={gameState.diceRolled && legalTokenIds.length > 0}
                    movePreviews={movePreviews}
                    theme={activeTheme}
                    diceSkin={activeDiceSkin}
                    rerollCharges={activeRerollCharges}
                    canUseReroll={canUseReroll}
                    onUseReroll={handleUseReroll}
                    onRoll={handleHumanRoll}
                    onHoverToken={setHoveredTokenId}
                    onSelectToken={handleHumanSelectToken}
                  />
                  <AnimatePresence>
                    {turnShift && !prefersReducedMotion && (
                      <motion.span
                        key={`tray-handoff-${turnShift.id}`}
                        aria-hidden="true"
                        initial={{ opacity: 0.65, scale: 0.99 }}
                        animate={{ opacity: 0, scale: 1.015 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute inset-0 rounded-2xl border"
                        style={{
                          borderColor: activeTheme.accentPrimary,
                          boxShadow: `0 0 18px ${activeTheme.accentPrimary}44`,
                        }}
                      />
                    )}
                  </AnimatePresence>
                </div>

                {/* Compact Live Action Feed Line */}
                <div
                  className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border text-[11px] sm:text-xs flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: `${activeTheme.panelBg}CC`,
                    borderColor: 'rgba(255,255,255,0.08)',
                    color: activeTheme.textMuted,
                  }}
                >
                  <span className="truncate">
                    {gameState.lastAction?.message ||
                      'Roll a 6 to deploy from base, or tap an active token.'}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    Turn {gameState.turnCount}
                  </span>
                </div>

                {/* Desktop Roster & Match Details */}
                <div
                  className="hidden lg:block rounded-2xl border p-4 space-y-2.5"
                  style={{
                    backgroundColor: activeTheme.panelBg,
                    borderColor: activeTheme.panelBorder,
                  }}
                >
                  <div
                    className="flex items-center justify-between text-xs font-medium"
                    style={{ color: activeTheme.textMuted }}
                  >
                    <span>Table Roster</span>
                    <span className="font-mono tabular-nums">
                      {gameState.mode === 'blitz'
                        ? 'Most points wins'
                        : gameState.mode === 'team'
                          ? 'Team A vs Team B'
                          : gameState.mode === 'rush'
                            ? '2 tokens to crown'
                            : '4 tokens to crown'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {seats.map((seat) => {
                      const house = activeTheme.houses[seat.color];
                      const isTurn = seat.color === currentTurnColor;
                      const isTurnEnded = turnShift?.endedColor === seat.color;
                      const isTurnArriving = isTurn && turnShift?.nextColor === seat.color;
                      const homeCount = (gameState.tokens[seat.color] || []).filter(
                        (p) => p === 56
                      ).length;
                      const totalTokens = gameState.mode === 'rush' ? 2 : 4;
                      const blitzPts = gameState.blitzScores?.[seat.color] ?? 0;

                      return (
                        <motion.div
                          key={seat.color}
                          animate={
                            prefersReducedMotion
                              ? { opacity: isTurnEnded ? 0.82 : 1, x: 0 }
                              : isTurnEnded
                                ? { scale: [1, 0.985, 1], opacity: [1, 0.78, 1] }
                                : isTurnArriving
                                  ? { scale: [0.99, 1.012, 1], opacity: 1 }
                                  : { scale: 1, opacity: 1 }
                          }
                          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                          className="relative overflow-hidden flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors"
                          style={{
                            backgroundColor: isTurn
                              ? 'rgba(200,155,60,0.14)'
                              : 'rgba(255,255,255,0.03)',
                            borderColor: isTurn
                              ? `${activeTheme.accentPrimary}88`
                              : 'rgba(255,255,255,0.06)',
                          }}
                        >
                          {isTurn && (
                            <motion.span
                              layoutId="desktop-active-turn-bar"
                              aria-hidden="true"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0.12 }
                                  : { type: 'spring', stiffness: 420, damping: 32 }
                              }
                              className="pointer-events-none absolute left-0 inset-y-1.5 w-[3px] rounded-r-full"
                              style={{ backgroundColor: activeTheme.accentPrimary }}
                            />
                          )}

                          {isTurnArriving && !prefersReducedMotion && (
                            <motion.span
                              key={`desktop-arrive-${turnShift?.id}`}
                              aria-hidden="true"
                              initial={{ x: '-110%', opacity: 0.45 }}
                              animate={{ x: '130%', opacity: 0 }}
                              transition={{ duration: 0.65, ease: 'easeOut' }}
                              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                              style={{
                                background: `linear-gradient(90deg, transparent, ${activeTheme.accentPrimary}38, transparent)`,
                              }}
                            />
                          )}

                          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar
                              name={seat.name}
                              avatarId={seat.avatarId}
                              avatarUrl={seat.avatarUrl}
                              size="sm"
                              ringColor={house.base}
                              accentColor={activeTheme.accentPrimary}
                              isActive={isTurn}
                              cornerBadge={
                                gameState.mode === 'team'
                                  ? getTeamForColor(seat.color)
                                  : house.symbol
                              }
                              cornerBadgeBg={house.base}
                              cornerBadgeColor={house.text}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {seat.name}
                                {seat.uid === myUid ? ' (You)' : ''}
                              </div>
                              <div className="text-[11px]" style={{ color: activeTheme.textMuted }}>
                                {gameState.mode === 'team'
                                  ? `Team ${getTeamForColor(seat.color)} · ${house.name}`
                                  : house.name}{' '}
                                {seat.isBot ? '· AI' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="relative z-10 flex items-center gap-2.5 shrink-0">
                            <AnimatePresence>
                              {isTurnEnded && (
                                <motion.span
                                  key={`desktop-ended-${turnShift?.id}`}
                                  initial={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, x: 6 }
                                  }
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, x: -6 }
                                  }
                                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                  className="px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-wide uppercase whitespace-nowrap"
                                  style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                    borderColor: 'rgba(255, 255, 255, 0.14)',
                                    color: activeTheme.textMuted,
                                  }}
                                >
                                  Turn Ended
                                </motion.span>
                              )}
                            </AnimatePresence>
                            {isTurn && onlineTurnRemainingSec !== null && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-mono text-xs font-extrabold tabular-nums border"
                                style={{
                                  backgroundColor:
                                    onlineTurnRemainingSec <= 3
                                      ? 'rgba(185, 28, 28, 0.88)'
                                      : onlineTurnRemainingSec <= 5
                                        ? 'rgba(180, 83, 9, 0.78)'
                                        : `${activeTheme.accentPrimary}24`,
                                  borderColor:
                                    onlineTurnRemainingSec <= 3
                                      ? '#EF4444'
                                      : onlineTurnRemainingSec <= 5
                                        ? '#F59E0B'
                                        : `${activeTheme.accentPrimary}88`,
                                  color:
                                    onlineTurnRemainingSec <= 5
                                      ? '#FFFDF8'
                                      : activeTheme.accentPrimary,
                                }}
                              >
                                <Timer className="w-3 h-3 shrink-0" />
                                <span>{onlineTurnRemainingSec}s</span>
                              </span>
                            )}
                            <div className="font-mono text-xs tabular-nums text-right">
                              <div style={{ color: activeTheme.accentPrimary }}>
                                {gameState.mode === 'blitz'
                                  ? `${blitzPts} pts`
                                  : `${homeCount}/${totalTokens}`}
                              </div>
                              <div className="text-[10px]" style={{ color: activeTheme.textMuted }}>
                                {gameState.capturesByColor[seat.color] || 0} cap
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {isOnlineMatch && activeRoom && (
                    <button
                      type="button"
                      onClick={handleShareActiveRoom}
                      className="w-full min-h-[44px] mt-1 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" style={{ color: activeTheme.accentPrimary }} />
                      <span>Share Room Link ({activeRoom.code})</span>
                    </button>
                  )}
                </div>
              </aside>
            </main>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabletop Social Drawer (Stickers + Live Chat) */}
      <TabletopSocialDrawer
        open={showSocialDrawer && screen === 'PLAYING'}
        isOnlineMatch={isOnlineMatch}
        myUid={myUid}
        messages={activeChatMessages}
        theme={activeTheme}
        onSendSticker={handleSendSticker}
        onSendChat={handleSendChatMessage}
        onClose={() => setShowSocialDrawer(false)}
      />

      {/* Pause Modal */}
      {paused && screen === 'PLAYING' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-sm rounded-3xl border p-6 space-y-4"
            style={{
              backgroundColor: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              color: activeTheme.textPrimary,
            }}
          >
            <h2 className="font-display text-xl font-bold text-center">Match Paused</h2>
            <p className="text-xs text-center" style={{ color: activeTheme.textMuted }}>
              {isOnlineMatch
                ? 'Online matches stay live for other seated players.'
                : 'Your offline match progress is saved automatically on this device.'}
            </p>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setPaused(false);
                }}
                className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: activeTheme.accentPrimary,
                  color: activeTheme.accentText,
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Match</span>
              </button>
              {isOnlineMatch && activeRoom && (
                <button
                  type="button"
                  onClick={handleCopyActiveRoom}
                  className="w-full min-h-[48px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedRoomCode ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" style={{ color: activeTheme.accentPrimary }} />
                  )}
                  <span>
                    {copiedRoomCode
                      ? `Copied Room ${activeRoom.code}`
                      : `Copy Room Code (${activeRoom.code})`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setPaused(false);
                  setShowRules(true);
                }}
                className="w-full min-h-[48px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" style={{ color: activeTheme.accentPrimary }} />
                <span>How to Play</span>
              </button>
              {!isOnlineMatch && (
                <button
                  type="button"
                  onClick={() => {
                    setPaused(false);
                    handlePlayAgain();
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Match</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReturnTitle}
                className="w-full min-h-[48px] rounded-xl bg-white/6 hover:bg-white/12 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Return to Title</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Victory Summary Modal */}
      {gameState && (
        <VictoryModal
          open={victorySummary.open}
          gameState={gameState}
          seats={seats}
          mySeatUid={myUid}
          isPassAndPlay={isPassAndPlay}
          coinsAwarded={victorySummary.coinsAwarded}
          trophiesDelta={victorySummary.trophiesDelta}
          previousTrophies={victorySummary.previousTrophies}
          newTrophies={victorySummary.newTrophies}
          winStreak={victorySummary.winStreak}
          newlyUnlockedAchievements={victorySummary.newlyUnlockedAchievements}
          hapticIntensity={profile.hapticIntensity}
          theme={activeTheme}
          onPlayAgain={handlePlayAgain}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Daily Royal Spin Wheel Modal */}
      <DailySpinWheelModal
        open={showSpinWheel}
        lastSpinDate={profile.lastSpinDate}
        theme={activeTheme}
        onClaimSpin={handleDailySpinClaim}
        onClose={() => setShowSpinWheel(false)}
      />

      {/* Global Leaderboard Sheet */}
      <LeaderboardSheet
        open={showLeaderboard}
        loading={loadingLeaderboard}
        entries={leaderboardRows}
        profile={profile}
        isSignedIn={!!authUser}
        theme={activeTheme}
        onRefresh={refreshLeaderboard}
        onSignIn={handleSignIn}
        onClose={() => setShowLeaderboard(false)}
      />

      {/* Daily Challenges & Streak Rewards Sheet */}
      <ChallengesSheet
        open={showChallenges}
        profile={profile}
        theme={activeTheme}
        onClaimReward={handleClaimChallenge}
        onClaimDailyStreak={handleClaimDailyStreak}
        onClose={() => setShowChallenges(false)}
      />

      {/* Royal Cosmetic Vault Sheet (Boards, Dice, Pawns) */}
      <ThemeVaultSheet
        open={showThemes}
        profile={profile}
        theme={activeTheme}
        onUnlockTheme={handleUnlockTheme}
        onEquipTheme={handleEquipTheme}
        onUnlockDiceSkin={handleUnlockDiceSkin}
        onEquipDiceSkin={handleEquipDiceSkin}
        onUnlockPawnSkin={handleUnlockPawnSkin}
        onEquipPawnSkin={handleEquipPawnSkin}
        onClose={() => setShowThemes(false)}
      />

      {/* How to Play Rules Modal */}
      <RulesModal
        open={showRules}
        theme={activeTheme}
        onClose={() => setShowRules(false)}
      />

      {/* Player Profile Statistics, Avatar, Badges & Match History Sheet */}
      <PlayerProfileSheet
        open={showProfile}
        profile={profile}
        isSignedIn={!!authUser}
        googlePhotoUrl={authUser?.photoURL}
        isOnline={isOnline}
        latency={networkLatency}
        syncing={syncing}
        theme={activeTheme}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSelectAvatar={handleSelectAvatar}
        onChangeHapticIntensity={handleChangeHapticIntensity}
        onOpenThemes={() => {
          soundEngine.playTap();
          setShowThemes(true);
        }}
        onClose={() => setShowProfile(false)}
      />

      {/* Subtle Daily Streak Claim Confirmation Toast */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-[68px] left-1/2 -translate-x-1/2 z-[61] px-4"
      >
        <AnimatePresence mode="wait">
          {streakRewardToast && (
            <motion.div
              key={`streak-toast-${streakRewardToast.id}`}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border backdrop-blur-md shadow-xl text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: `${activeTheme.panelBg}F0`,
                borderColor: `${activeTheme.accentPrimary}88`,
                color: activeTheme.textPrimary,
              }}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Day {streakRewardToast.day} Streak</span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span
                className="inline-flex items-center gap-1 font-mono font-bold tabular-nums"
                style={{ color: activeTheme.accentPrimary }}
              >
                <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                +{streakRewardToast.coins} coins
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle Sound Mute / Unmute Confirmation Toast */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-[68px] left-1/2 -translate-x-1/2 z-[60] px-4"
      >
        <AnimatePresence mode="wait">
          {soundToast && (
            <motion.div
              key={soundToast.muted ? 'sound-muted' : 'sound-unmuted'}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border backdrop-blur-md shadow-lg text-xs font-medium tracking-wide whitespace-nowrap"
              style={{
                backgroundColor: `${activeTheme.panelBg}E6`,
                borderColor: soundToast.muted
                  ? activeTheme.panelBorder
                  : `${activeTheme.accentPrimary}66`,
                color: activeTheme.textPrimary,
              }}
            >
              {soundToast.muted ? (
                <VolumeX
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: activeTheme.textMuted }}
                  aria-hidden="true"
                />
              ) : (
                <Volume2
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: activeTheme.accentPrimary }}
                  aria-hidden="true"
                />
              )}
              <span>{soundToast.muted ? 'Sound muted' : 'Sound unmuted'}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Non-Intrusive Offline Mode Indicator */}
      {!isOnline && (
        <div className="fixed bottom-3 left-3 z-50 px-3.5 py-2 rounded-xl bg-amber-950/95 border border-amber-500/45 text-amber-100 text-xs font-medium shadow-lg flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Offline Mode — Progress saves locally &amp; syncs when online</span>
        </div>
      )}
    </div>
  );
};
