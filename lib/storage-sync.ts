'use client';

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { ThemeId } from './themes';
import {
  DailyChallengeRecord,
  computeUpdatedLoginStreak,
  createFreshDailyRecord,
  getTodayDateKey,
} from './challenges';
import { GameMode, LudoGameState, PlayerSeat } from './ludo-engine';
import {
  AchievementId,
  DiceSkinId,
  PawnSkinId,
  VALID_ACHIEVEMENTS,
  VALID_DICE_SKINS,
  VALID_PAWN_SKINS,
} from './cosmetics';
import {
  AvatarSelectionId,
  DEFAULT_AVATAR_ID,
  sanitizeAvatarId,
  sanitizeAvatarPhotoUrl,
} from './avatars';
import {
  DEFAULT_SOUND_THEME,
  SoundThemeId,
  sanitizeSoundTheme,
} from './sound';

export interface MatchHistoryEntry {
  id: string;
  mode: GameMode;
  won: boolean;
  rank: number;
  captures: number;
  coinsAwarded: number;
  trophiesDelta: number;
  blitzPoints?: number;
  playedAt: number;
}

export type HapticIntensity = 'none' | 'low' | 'medium' | 'high';

export const HAPTIC_INTENSITY_LEVELS: readonly HapticIntensity[] = [
  'none',
  'low',
  'medium',
  'high',
] as const;

export const DEFAULT_HAPTIC_INTENSITY: HapticIntensity = 'medium';

export function sanitizeHapticIntensity(raw: unknown): HapticIntensity {
  if (typeof raw === 'string' && (HAPTIC_INTENSITY_LEVELS as readonly string[]).includes(raw)) {
    return raw as HapticIntensity;
  }
  return DEFAULT_HAPTIC_INTENSITY;
}

export function scaleHapticPattern(
  pattern: number | number[],
  intensity: HapticIntensity
): number | number[] | null {
  if (intensity === 'none') return null;
  const multiplier = intensity === 'low' ? 0.55 : intensity === 'high' ? 1.45 : 1;
  if (typeof pattern === 'number') {
    return Math.max(6, Math.round(pattern * multiplier));
  }
  return pattern.map((duration, idx) =>
    idx % 2 === 0
      ? Math.max(6, Math.round(duration * multiplier))
      : Math.max(10, Math.round(duration))
  );
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  avatarId: AvatarSelectionId;
  avatarUrl: string;
  trophies: number;
  coins: number;
  gamesPlayed: number;
  wins: number;
  captures: number;
  sixesRolled: number;
  streak: number;
  longestStreak: number;
  winStreak: number;
  lastActiveDate: string;
  lastDailyRewardDate: string;
  lastSpinDate: string;
  unlockedThemes: ThemeId[];
  equippedTheme: ThemeId;
  unlockedDiceSkins: DiceSkinId[];
  equippedDiceSkin: DiceSkinId;
  unlockedPawnSkins: PawnSkinId[];
  equippedPawnSkin: PawnSkinId;
  soundTheme: SoundThemeId;
  hapticIntensity: HapticIntensity;
  achievements: AchievementId[];
  recentMatches: MatchHistoryEntry[];
  dailyProgress: DailyChallengeRecord;
}

export interface PendingSyncDelta {
  coinsDelta: number;
  trophiesDelta: number;
  gamesPlayedDelta: number;
  winsDelta: number;
  capturesDelta: number;
  sixesDelta: number;
  avatarId?: AvatarSelectionId;
  avatarUrl?: string;
  streak?: number;
  longestStreak?: number;
  winStreak?: number;
  lastDailyRewardDate?: string;
  lastSpinDate?: string;
  unlockedThemes: ThemeId[];
  equippedTheme?: ThemeId;
  unlockedDiceSkins?: DiceSkinId[];
  equippedDiceSkin?: DiceSkinId;
  unlockedPawnSkins?: PawnSkinId[];
  equippedPawnSkin?: PawnSkinId;
  soundTheme?: SoundThemeId;
  hapticIntensity?: HapticIntensity;
  achievements?: AchievementId[];
  recentMatches?: MatchHistoryEntry[];
  dailyProgress?: DailyChallengeRecord;
  pendingCount: number;
}

export interface SavedOfflineMatch {
  mode: GameMode;
  seats: PlayerSeat[];
  gameState: LudoGameState;
  isPassAndPlay?: boolean;
  savedAt: number;
}

export interface LeaderboardRow {
  uid: string;
  displayName: string;
  avatarId?: AvatarSelectionId;
  avatarUrl?: string;
  trophies: number;
  wins: number;
  gamesPlayed: number;
  streak: number;
  equippedTheme: ThemeId;
}

const PROFILE_KEY = 'loodu_royale_profile_v1';
const PENDING_SYNC_KEY = 'loodu_royale_pending_sync_v1';
const OFFLINE_MATCH_KEY = 'loodu_royale_saved_offline_match_v1';

const VALID_THEMES: ThemeId[] = [
  'royal-heritage',
  'emerald-courtyard',
  'sandstone-palace',
  'midnight-obsidian',
  'imperial-jade',
];

const VALID_MODES: GameMode[] = ['classic', 'rush', 'powerup', 'team', 'blitz'];

export function sanitizeDisplayName(name?: string | null): string {
  const cleaned = (name || 'Royal Player').trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'Royal Player';
}

function sanitizeHistory(raw: unknown): MatchHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is MatchHistoryEntry => !!item && typeof item === 'object')
    .slice(0, 10)
    .map((m, idx) => ({
      id: String(m.id || `m-${idx}`).slice(0, 32),
      mode: VALID_MODES.includes(m.mode) ? m.mode : 'classic',
      won: Boolean(m.won),
      rank: Math.max(1, Math.min(4, Number(m.rank || 1))),
      captures: Math.max(0, Math.min(99, Number(m.captures || 0))),
      coinsAwarded: Math.max(0, Math.min(5000, Number(m.coinsAwarded || 0))),
      trophiesDelta: Math.max(-200, Math.min(500, Number(m.trophiesDelta || 0))),
      ...(typeof m.blitzPoints === 'number'
        ? { blitzPoints: Math.max(0, Math.min(9999, m.blitzPoints)) }
        : {}),
      playedAt: Number(m.playedAt || Date.now()),
    }));
}

function sanitizeDiceSkins(raw: unknown): DiceSkinId[] {
  const list = Array.isArray(raw)
    ? raw.filter((s): s is DiceSkinId => VALID_DICE_SKINS.includes(s as DiceSkinId))
    : [];
  const merged = Array.from(new Set<DiceSkinId>(['carved-ivory', ...list]));
  return merged.slice(0, 5);
}

function sanitizePawnSkins(raw: unknown): PawnSkinId[] {
  const list = Array.isArray(raw)
    ? raw.filter((s): s is PawnSkinId => VALID_PAWN_SKINS.includes(s as PawnSkinId))
    : [];
  const merged = Array.from(new Set<PawnSkinId>(['classic-crown', ...list]));
  return merged.slice(0, 5);
}

function sanitizeAchievements(raw: unknown): AchievementId[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set<AchievementId>(
      raw.filter((a): a is AchievementId => VALID_ACHIEVEMENTS.includes(a as AchievementId))
    )
  ).slice(0, 12);
}

export function createDefaultProfile(
  uid = 'guest',
  displayName = 'Royal Guest',
  dateKey?: string
): PlayerProfile {
  const today = dateKey !== undefined ? dateKey : getTodayDateKey();
  return {
    uid,
    displayName: sanitizeDisplayName(displayName),
    avatarId: DEFAULT_AVATAR_ID,
    avatarUrl: '',
    trophies: 100,
    coins: 150,
    gamesPlayed: 0,
    wins: 0,
    captures: 0,
    sixesRolled: 0,
    streak: 1,
    longestStreak: 1,
    winStreak: 0,
    lastActiveDate: today,
    lastDailyRewardDate: '',
    lastSpinDate: '',
    unlockedThemes: ['royal-heritage'],
    equippedTheme: 'royal-heritage',
    unlockedDiceSkins: ['carved-ivory'],
    equippedDiceSkin: 'carved-ivory',
    unlockedPawnSkins: ['classic-crown'],
    equippedPawnSkin: 'classic-crown',
    soundTheme: DEFAULT_SOUND_THEME,
    hapticIntensity: DEFAULT_HAPTIC_INTENSITY,
    achievements: [],
    recentMatches: [],
    dailyProgress: createFreshDailyRecord(today),
  };
}

export function loadLocalProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const today = getTodayDateKey();
    const daily =
      parsed.dailyProgress && parsed.dailyProgress.dateKey === today
        ? parsed.dailyProgress
        : createFreshDailyRecord(today);

    const unlocked = Array.isArray(parsed.unlockedThemes)
      ? parsed.unlockedThemes.filter((t): t is ThemeId => VALID_THEMES.includes(t as ThemeId))
      : (['royal-heritage'] as ThemeId[]);
    if (!unlocked.includes('royal-heritage')) unlocked.unshift('royal-heritage');

    const equipped: ThemeId =
      parsed.equippedTheme && unlocked.includes(parsed.equippedTheme)
        ? parsed.equippedTheme
        : 'royal-heritage';

    const unlockedDiceSkins = sanitizeDiceSkins(parsed.unlockedDiceSkins);
    const equippedDiceSkin: DiceSkinId =
      parsed.equippedDiceSkin && unlockedDiceSkins.includes(parsed.equippedDiceSkin)
        ? parsed.equippedDiceSkin
        : 'carved-ivory';

    const unlockedPawnSkins = sanitizePawnSkins(parsed.unlockedPawnSkins);
    const equippedPawnSkin: PawnSkinId =
      parsed.equippedPawnSkin && unlockedPawnSkins.includes(parsed.equippedPawnSkin)
        ? parsed.equippedPawnSkin
        : 'classic-crown';

    const storedStreak = Math.max(1, Number(parsed.streak ?? 1));
    const { streak: updatedStreak, isNewDay } = computeUpdatedLoginStreak(
      parsed.lastActiveDate,
      storedStreak,
      today
    );
    const longestStreak = Math.max(
      updatedStreak,
      storedStreak,
      Math.max(1, Number(parsed.longestStreak ?? 1))
    );

    const hydrated: PlayerProfile = {
      uid: parsed.uid || 'guest',
      displayName: sanitizeDisplayName(parsed.displayName),
      avatarId: sanitizeAvatarId(parsed.avatarId),
      avatarUrl: sanitizeAvatarPhotoUrl(parsed.avatarUrl),
      trophies: Math.max(0, Number(parsed.trophies ?? 100)),
      coins: Math.max(0, Number(parsed.coins ?? 150)),
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed ?? 0)),
      wins: Math.max(0, Number(parsed.wins ?? 0)),
      captures: Math.max(0, Number(parsed.captures ?? 0)),
      sixesRolled: Math.max(0, Number(parsed.sixesRolled ?? 0)),
      streak: updatedStreak,
      longestStreak,
      winStreak: Math.max(0, Number(parsed.winStreak ?? 0)),
      lastActiveDate: today,
      lastDailyRewardDate:
        typeof parsed.lastDailyRewardDate === 'string'
          ? parsed.lastDailyRewardDate.slice(0, 16)
          : '',
      lastSpinDate: typeof parsed.lastSpinDate === 'string' ? parsed.lastSpinDate.slice(0, 16) : '',
      unlockedThemes: unlocked,
      equippedTheme: equipped,
      unlockedDiceSkins,
      equippedDiceSkin,
      unlockedPawnSkins,
      equippedPawnSkin,
      soundTheme: sanitizeSoundTheme(parsed.soundTheme),
      hapticIntensity: sanitizeHapticIntensity(parsed.hapticIntensity),
      achievements: sanitizeAchievements(parsed.achievements),
      recentMatches: sanitizeHistory(parsed.recentMatches),
      dailyProgress: daily,
    };

    if (isNewDay) {
      saveLocalProfile(hydrated);
    }

    return hydrated;
  } catch {
    return createDefaultProfile();
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage quota fallback
  }
}

export function loadPendingSync(): PendingSyncDelta {
  const empty: PendingSyncDelta = {
    coinsDelta: 0,
    trophiesDelta: 0,
    gamesPlayedDelta: 0,
    winsDelta: 0,
    capturesDelta: 0,
    sixesDelta: 0,
    unlockedThemes: [],
    unlockedDiceSkins: [],
    unlockedPawnSkins: [],
    achievements: [],
    pendingCount: 0,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return empty;
    return { ...empty, ...(JSON.parse(raw) as Partial<PendingSyncDelta>) };
  } catch {
    return empty;
  }
}

export function queueOfflineDelta(partial: Partial<PendingSyncDelta>): PendingSyncDelta {
  const current = loadPendingSync();
  const mergedThemes = Array.from(
    new Set<ThemeId>([...current.unlockedThemes, ...(partial.unlockedThemes || [])])
  );
  const mergedDice = Array.from(
    new Set<DiceSkinId>([...(current.unlockedDiceSkins || []), ...(partial.unlockedDiceSkins || [])])
  );
  const mergedPawns = Array.from(
    new Set<PawnSkinId>([...(current.unlockedPawnSkins || []), ...(partial.unlockedPawnSkins || [])])
  );
  const mergedAchievements = Array.from(
    new Set<AchievementId>([...(current.achievements || []), ...(partial.achievements || [])])
  );

  const next: PendingSyncDelta = {
    coinsDelta: current.coinsDelta + (partial.coinsDelta || 0),
    trophiesDelta: current.trophiesDelta + (partial.trophiesDelta || 0),
    gamesPlayedDelta: current.gamesPlayedDelta + (partial.gamesPlayedDelta || 0),
    winsDelta: current.winsDelta + (partial.winsDelta || 0),
    capturesDelta: current.capturesDelta + (partial.capturesDelta || 0),
    sixesDelta: current.sixesDelta + (partial.sixesDelta || 0),
    avatarId: partial.avatarId ?? current.avatarId,
    avatarUrl: partial.avatarUrl ?? current.avatarUrl,
    streak: partial.streak ?? current.streak,
    longestStreak:
      partial.longestStreak !== undefined || current.longestStreak !== undefined
        ? Math.max(partial.longestStreak ?? 1, current.longestStreak ?? 1)
        : undefined,
    winStreak: partial.winStreak ?? current.winStreak,
    lastDailyRewardDate: partial.lastDailyRewardDate ?? current.lastDailyRewardDate,
    lastSpinDate: partial.lastSpinDate ?? current.lastSpinDate,
    unlockedThemes: mergedThemes,
    equippedTheme: partial.equippedTheme ?? current.equippedTheme,
    unlockedDiceSkins: mergedDice,
    equippedDiceSkin: partial.equippedDiceSkin ?? current.equippedDiceSkin,
    unlockedPawnSkins: mergedPawns,
    equippedPawnSkin: partial.equippedPawnSkin ?? current.equippedPawnSkin,
    soundTheme: partial.soundTheme ?? current.soundTheme,
    hapticIntensity: partial.hapticIntensity ?? current.hapticIntensity,
    achievements: mergedAchievements,
    recentMatches: partial.recentMatches ?? current.recentMatches,
    dailyProgress: partial.dailyProgress ?? current.dailyProgress,
    pendingCount: current.pendingCount + 1,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(next));
  }
  return next;
}

export function clearPendingSync(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(PENDING_SYNC_KEY);
  }
}

export function saveOfflineMatchSnapshot(snapshot: SavedOfflineMatch | null): void {
  if (typeof window === 'undefined') return;
  if (!snapshot) {
    window.localStorage.removeItem(OFFLINE_MATCH_KEY);
    return;
  }
  try {
    window.localStorage.setItem(OFFLINE_MATCH_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function loadOfflineMatchSnapshot(): SavedOfflineMatch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OFFLINE_MATCH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedOfflineMatch;
  } catch {
    return null;
  }
}

function mergeDailyRecords(
  cloud: DailyChallengeRecord | undefined,
  local: DailyChallengeRecord
): DailyChallengeRecord {
  const today = getTodayDateKey();
  const c = cloud && cloud.dateKey === today ? cloud : createFreshDailyRecord(today);
  const l = local && local.dateKey === today ? local : createFreshDailyRecord(today);
  const progress: Record<string, number> = { ...c.progress };
  for (const [k, v] of Object.entries(l.progress || {})) {
    progress[k] = Math.max(progress[k] || 0, v || 0);
  }
  const claimedIds = Array.from(new Set([...(c.claimedIds || []), ...(l.claimedIds || [])]));
  return { dateKey: today, progress, claimedIds };
}

function mergeMatchHistory(
  cloudList: MatchHistoryEntry[] | undefined,
  localList: MatchHistoryEntry[] | undefined
): MatchHistoryEntry[] {
  const combined = [...(localList || []), ...(cloudList || [])];
  const seen = new Set<string>();
  const deduped: MatchHistoryEntry[] = [];
  for (const item of combined) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
  }
  deduped.sort((a, b) => b.playedAt - a.playedAt);
  return sanitizeHistory(deduped.slice(0, 10));
}

export async function syncProfileWithCloud(
  uid: string,
  displayName: string,
  localProfile: PlayerProfile,
  googlePhotoUrl?: string | null
): Promise<{ profile: PlayerProfile; synced: boolean }> {
  const userPath = `users/${uid}`;
  const lbPath = `leaderboard/${uid}`;
  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);
  const pending = loadPendingSync();
  const today = getTodayDateKey();
  const safeGoogleUrl = sanitizeAvatarPhotoUrl(googlePhotoUrl);

  try {
    const snap = await getDoc(userRef);
    let merged: PlayerProfile;

    if (!snap.exists()) {
      const resolvedUrl = safeGoogleUrl || sanitizeAvatarPhotoUrl(localProfile.avatarUrl);
      const resolvedAvatarId = sanitizeAvatarId(localProfile.avatarId);
      merged = {
        ...localProfile,
        uid,
        displayName: sanitizeDisplayName(displayName || localProfile.displayName),
        avatarId: resolvedAvatarId,
        avatarUrl: resolvedUrl,
        streak: Math.max(1, localProfile.streak || 1),
        longestStreak: Math.max(1, localProfile.longestStreak || 1, localProfile.streak || 1),
        lastActiveDate: today,
        lastDailyRewardDate: (localProfile.lastDailyRewardDate || '').slice(0, 16),
        lastSpinDate: (localProfile.lastSpinDate || '').slice(0, 16),
        unlockedDiceSkins: sanitizeDiceSkins(localProfile.unlockedDiceSkins),
        equippedDiceSkin: localProfile.equippedDiceSkin || 'carved-ivory',
        unlockedPawnSkins: sanitizePawnSkins(localProfile.unlockedPawnSkins),
        equippedPawnSkin: localProfile.equippedPawnSkin || 'classic-crown',
        soundTheme: sanitizeSoundTheme(localProfile.soundTheme),
        hapticIntensity: sanitizeHapticIntensity(localProfile.hapticIntensity),
        achievements: sanitizeAchievements(localProfile.achievements),
        recentMatches: sanitizeHistory(localProfile.recentMatches),
        dailyProgress:
          localProfile.dailyProgress.dateKey === today
            ? localProfile.dailyProgress
            : createFreshDailyRecord(today),
      };

      await setDoc(userRef, {
        ...merged,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const cloud = snap.data() as Partial<PlayerProfile>;
      const unlockedThemes = Array.from(
        new Set<ThemeId>([
          'royal-heritage',
          ...(cloud.unlockedThemes || []),
          ...(pending.unlockedThemes || []),
        ])
      )
        .filter((t): t is ThemeId => VALID_THEMES.includes(t))
        .slice(0, 5);

      const equippedTheme =
        pending.equippedTheme && unlockedThemes.includes(pending.equippedTheme)
          ? pending.equippedTheme
          : cloud.equippedTheme && unlockedThemes.includes(cloud.equippedTheme)
            ? cloud.equippedTheme
            : 'royal-heritage';

      const unlockedDiceSkins = sanitizeDiceSkins([
        ...(cloud.unlockedDiceSkins || []),
        ...(pending.unlockedDiceSkins || []),
        ...(localProfile.unlockedDiceSkins || []),
      ]);
      const equippedDiceSkin: DiceSkinId =
        pending.equippedDiceSkin && unlockedDiceSkins.includes(pending.equippedDiceSkin)
          ? pending.equippedDiceSkin
          : cloud.equippedDiceSkin && unlockedDiceSkins.includes(cloud.equippedDiceSkin)
            ? cloud.equippedDiceSkin
            : 'carved-ivory';

      const unlockedPawnSkins = sanitizePawnSkins([
        ...(cloud.unlockedPawnSkins || []),
        ...(pending.unlockedPawnSkins || []),
        ...(localProfile.unlockedPawnSkins || []),
      ]);
      const equippedPawnSkin: PawnSkinId =
        pending.equippedPawnSkin && unlockedPawnSkins.includes(pending.equippedPawnSkin)
          ? pending.equippedPawnSkin
          : cloud.equippedPawnSkin && unlockedPawnSkins.includes(cloud.equippedPawnSkin)
            ? cloud.equippedPawnSkin
            : 'classic-crown';

      const achievements = sanitizeAchievements([
        ...(cloud.achievements || []),
        ...(pending.achievements || []),
        ...(localProfile.achievements || []),
      ]);

      const lastSpinDate =
        [cloud.lastSpinDate || '', pending.lastSpinDate || '', localProfile.lastSpinDate || '']
          .sort()
          .pop()
          ?.slice(0, 16) || '';

      const lastDailyRewardDate =
        [
          cloud.lastDailyRewardDate || '',
          pending.lastDailyRewardDate || '',
          localProfile.lastDailyRewardDate || '',
        ]
          .sort()
          .pop()
          ?.slice(0, 16) || '';

      const { streak: cloudAdvancedStreak } = computeUpdatedLoginStreak(
        cloud.lastActiveDate,
        cloud.streak,
        today
      );
      const streak = Math.max(
        1,
        cloudAdvancedStreak,
        pending.streak ?? 0
      );
      const longestStreak = Math.max(
        streak,
        cloud.longestStreak || 1,
        pending.longestStreak || 1,
        localProfile.longestStreak || 1
      );

      const resolvedWinStreak =
        pending.pendingCount > 0 && pending.winStreak !== undefined
          ? Math.max(0, pending.winStreak)
          : Math.max(0, cloud.winStreak ?? localProfile.winStreak ?? 0);

      const resolvedAvatarId = sanitizeAvatarId(
        pending.avatarId ?? cloud.avatarId ?? localProfile.avatarId
      );
      const resolvedAvatarUrl =
        safeGoogleUrl ||
        sanitizeAvatarPhotoUrl(pending.avatarUrl ?? cloud.avatarUrl ?? localProfile.avatarUrl);

      merged = {
        uid,
        displayName: sanitizeDisplayName(displayName || cloud.displayName),
        avatarId: resolvedAvatarId,
        avatarUrl: resolvedAvatarUrl,
        trophies: Math.max(0, (cloud.trophies || 0) + pending.trophiesDelta),
        coins: Math.max(0, (cloud.coins || 0) + pending.coinsDelta),
        gamesPlayed: Math.max(0, (cloud.gamesPlayed || 0) + pending.gamesPlayedDelta),
        wins: Math.max(0, (cloud.wins || 0) + pending.winsDelta),
        captures: Math.max(0, (cloud.captures || 0) + pending.capturesDelta),
        sixesRolled: Math.max(0, (cloud.sixesRolled || 0) + pending.sixesDelta),
        streak,
        longestStreak,
        winStreak: resolvedWinStreak,
        lastActiveDate: today,
        lastDailyRewardDate,
        lastSpinDate,
        unlockedThemes,
        equippedTheme,
        unlockedDiceSkins,
        equippedDiceSkin,
        unlockedPawnSkins,
        equippedPawnSkin,
        soundTheme: sanitizeSoundTheme(
          pending.soundTheme ?? cloud.soundTheme ?? localProfile.soundTheme
        ),
        hapticIntensity: sanitizeHapticIntensity(
          pending.hapticIntensity ?? cloud.hapticIntensity ?? localProfile.hapticIntensity
        ),
        achievements,
        recentMatches: mergeMatchHistory(
          cloud.recentMatches,
          pending.recentMatches || localProfile.recentMatches
        ),
        dailyProgress: mergeDailyRecords(
          cloud.dailyProgress,
          pending.dailyProgress || localProfile.dailyProgress
        ),
      };

      await updateDoc(userRef, {
        displayName: merged.displayName,
        avatarId: merged.avatarId,
        avatarUrl: merged.avatarUrl,
        trophies: merged.trophies,
        coins: merged.coins,
        gamesPlayed: merged.gamesPlayed,
        wins: merged.wins,
        captures: merged.captures,
        sixesRolled: merged.sixesRolled,
        streak: merged.streak,
        longestStreak: merged.longestStreak,
        winStreak: merged.winStreak,
        lastActiveDate: merged.lastActiveDate,
        lastDailyRewardDate: merged.lastDailyRewardDate,
        lastSpinDate: merged.lastSpinDate,
        unlockedThemes: merged.unlockedThemes,
        equippedTheme: merged.equippedTheme,
        unlockedDiceSkins: merged.unlockedDiceSkins,
        equippedDiceSkin: merged.equippedDiceSkin,
        unlockedPawnSkins: merged.unlockedPawnSkins,
        equippedPawnSkin: merged.equippedPawnSkin,
        soundTheme: merged.soundTheme,
        hapticIntensity: merged.hapticIntensity,
        achievements: merged.achievements,
        recentMatches: merged.recentMatches,
        dailyProgress: merged.dailyProgress,
        updatedAt: serverTimestamp(),
      });
    }

    const lbSnap = await getDoc(lbRef);
    const lbPayload = {
      uid,
      displayName: merged.displayName,
      avatarId: merged.avatarId,
      avatarUrl: merged.avatarUrl,
      trophies: merged.trophies,
      wins: merged.wins,
      gamesPlayed: merged.gamesPlayed,
      streak: merged.streak,
      equippedTheme: merged.equippedTheme,
      isPublic: true,
      updatedAt: serverTimestamp(),
    };
    if (!lbSnap.exists()) {
      await setDoc(lbRef, lbPayload);
    } else {
      await updateDoc(lbRef, {
        displayName: lbPayload.displayName,
        avatarId: lbPayload.avatarId,
        avatarUrl: lbPayload.avatarUrl,
        trophies: lbPayload.trophies,
        wins: lbPayload.wins,
        gamesPlayed: lbPayload.gamesPlayed,
        streak: lbPayload.streak,
        equippedTheme: lbPayload.equippedTheme,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }

    clearPendingSync();
    saveLocalProfile(merged);
    return { profile: merged, synced: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    console.warn('Cloud sync deferred (offline or network unavailable):', lbPath, error);
    return { profile: localProfile, synced: false };
  }
}

export async function persistProfileUpdate(
  uid: string | null,
  profile: PlayerProfile,
  delta: Partial<PendingSyncDelta>
): Promise<boolean> {
  saveLocalProfile(profile);
  if (!uid || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    queueOfflineDelta({
      ...delta,
      avatarId: sanitizeAvatarId(profile.avatarId),
      avatarUrl: sanitizeAvatarPhotoUrl(profile.avatarUrl),
      streak: Math.max(1, profile.streak),
      longestStreak: Math.max(1, profile.longestStreak, profile.streak),
      winStreak: profile.winStreak,
      lastDailyRewardDate: profile.lastDailyRewardDate,
      lastSpinDate: profile.lastSpinDate,
      equippedTheme: profile.equippedTheme,
      unlockedDiceSkins: profile.unlockedDiceSkins,
      equippedDiceSkin: profile.equippedDiceSkin,
      unlockedPawnSkins: profile.unlockedPawnSkins,
      equippedPawnSkin: profile.equippedPawnSkin,
      soundTheme: sanitizeSoundTheme(profile.soundTheme),
      hapticIntensity: sanitizeHapticIntensity(profile.hapticIntensity),
      achievements: profile.achievements,
      recentMatches: profile.recentMatches,
      dailyProgress: profile.dailyProgress,
    });
    return false;
  }

  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);
  const safeAvatarId = sanitizeAvatarId(profile.avatarId);
  const safeAvatarUrl = sanitizeAvatarPhotoUrl(profile.avatarUrl);
  try {
    await updateDoc(userRef, {
      displayName: sanitizeDisplayName(profile.displayName),
      avatarId: safeAvatarId,
      avatarUrl: safeAvatarUrl,
      trophies: Math.max(0, profile.trophies),
      coins: Math.max(0, profile.coins),
      gamesPlayed: Math.max(0, profile.gamesPlayed),
      wins: Math.max(0, profile.wins),
      captures: Math.max(0, profile.captures),
      sixesRolled: Math.max(0, profile.sixesRolled),
      streak: Math.max(1, profile.streak),
      longestStreak: Math.max(1, profile.longestStreak, profile.streak),
      winStreak: Math.max(0, profile.winStreak),
      lastActiveDate: profile.lastActiveDate,
      lastDailyRewardDate: (profile.lastDailyRewardDate || '').slice(0, 16),
      lastSpinDate: (profile.lastSpinDate || '').slice(0, 16),
      unlockedThemes: profile.unlockedThemes.slice(0, 5),
      equippedTheme: profile.equippedTheme,
      unlockedDiceSkins: sanitizeDiceSkins(profile.unlockedDiceSkins),
      equippedDiceSkin: profile.equippedDiceSkin,
      unlockedPawnSkins: sanitizePawnSkins(profile.unlockedPawnSkins),
      equippedPawnSkin: profile.equippedPawnSkin,
      soundTheme: sanitizeSoundTheme(profile.soundTheme),
      hapticIntensity: sanitizeHapticIntensity(profile.hapticIntensity),
      achievements: sanitizeAchievements(profile.achievements),
      recentMatches: sanitizeHistory(profile.recentMatches),
      dailyProgress: profile.dailyProgress,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      lbRef,
      {
        uid,
        displayName: sanitizeDisplayName(profile.displayName),
        avatarId: safeAvatarId,
        avatarUrl: safeAvatarUrl,
        trophies: Math.max(0, profile.trophies),
        wins: Math.max(0, profile.wins),
        gamesPlayed: Math.max(0, profile.gamesPlayed),
        streak: Math.max(1, profile.streak),
        equippedTheme: profile.equippedTheme,
        isPublic: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    queueOfflineDelta({
      ...delta,
      avatarId: safeAvatarId,
      avatarUrl: safeAvatarUrl,
      streak: Math.max(1, profile.streak),
      longestStreak: Math.max(1, profile.longestStreak, profile.streak),
      winStreak: profile.winStreak,
      lastDailyRewardDate: profile.lastDailyRewardDate,
      lastSpinDate: profile.lastSpinDate,
      equippedTheme: profile.equippedTheme,
      unlockedDiceSkins: profile.unlockedDiceSkins,
      equippedDiceSkin: profile.equippedDiceSkin,
      unlockedPawnSkins: profile.unlockedPawnSkins,
      equippedPawnSkin: profile.equippedPawnSkin,
      soundTheme: sanitizeSoundTheme(profile.soundTheme),
      hapticIntensity: sanitizeHapticIntensity(profile.hapticIntensity),
      achievements: profile.achievements,
      recentMatches: profile.recentMatches,
      dailyProgress: profile.dailyProgress,
    });
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
    return false;
  }
}

export async function fetchGlobalLeaderboard(): Promise<LeaderboardRow[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      orderBy('trophies', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: sanitizeDisplayName(data.displayName),
        avatarId: sanitizeAvatarId(data.avatarId),
        avatarUrl: sanitizeAvatarPhotoUrl(data.avatarUrl),
        trophies: Number(data.trophies || 0),
        wins: Number(data.wins || 0),
        gamesPlayed: Number(data.gamesPlayed || 0),
        streak: Number(data.streak || 1),
        equippedTheme: (data.equippedTheme as ThemeId) || 'royal-heritage',
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, 'leaderboard');
    }
    return [];
  }
}
