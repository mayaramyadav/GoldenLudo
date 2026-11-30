export type ChallengeMetric = 'captures' | 'sixes' | 'wins' | 'matches' | 'rushWins';

export interface DailyChallengeDef {
  id: string;
  title: string;
  description: string;
  metric: ChallengeMetric;
  target: number;
  rewardCoins: number;
}

export interface DailyChallengeRecord {
  dateKey: string; // YYYY-MM-DD
  progress: Record<string, number>;
  claimedIds: string[];
}

const CHALLENGE_POOL: DailyChallengeDef[] = [
  {
    id: 'capture-2',
    title: 'Royal Ambush',
    description: 'Capture 2 opponent tokens on the shared track',
    metric: 'captures',
    target: 2,
    rewardCoins: 120,
  },
  {
    id: 'sixes-3',
    title: 'Blessed Ivory',
    description: 'Roll three 6s across any matches today',
    metric: 'sixes',
    target: 3,
    rewardCoins: 90,
  },
  {
    id: 'win-1',
    title: 'Crown Seeker',
    description: 'Win 1 Classic or Quick Rush match',
    metric: 'wins',
    target: 1,
    rewardCoins: 150,
  },
  {
    id: 'matches-2',
    title: 'Table Regular',
    description: 'Complete 2 full matches (online or offline)',
    metric: 'matches',
    target: 2,
    rewardCoins: 100,
  },
  {
    id: 'rush-1',
    title: 'Swift Sprint',
    description: 'Win 1 Quick 2-Token Rush match',
    metric: 'rushWins',
    target: 1,
    rewardCoins: 130,
  },
  {
    id: 'sixes-5',
    title: 'Hot Dice Streak',
    description: 'Roll five 6s across matches today',
    metric: 'sixes',
    target: 5,
    rewardCoins: 140,
  },
];

export interface DailyStreakTier {
  day: number;
  label: string;
  coins: number;
  isGrand?: boolean;
}

/**
 * Escalating 7-day consecutive login coin bonus ladder.
 * Day 7+ continues awarding the Grand Royal Chest bonus (+300 coins/day).
 */
export const DAILY_STREAK_REWARDS: DailyStreakTier[] = [
  { day: 1, label: 'Day 1', coins: 25 },
  { day: 2, label: 'Day 2', coins: 45 },
  { day: 3, label: 'Day 3', coins: 75 },
  { day: 4, label: 'Day 4', coins: 110 },
  { day: 5, label: 'Day 5', coins: 150 },
  { day: 6, label: 'Day 6', coins: 200 },
  { day: 7, label: 'Day 7+', coins: 300, isGrand: true },
];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

export function getYesterdayDateKey(baseDate: Date = new Date()): string {
  const yesterday = new Date(baseDate);
  yesterday.setDate(yesterday.getDate() - 1);
  return formatDateKey(yesterday);
}

/**
 * Returns the coin bonus for a given consecutive daily login streak day.
 */
export function getDailyStreakBonusCoins(streakDay: number): number {
  const clampedDay = Math.max(1, Math.min(DAILY_STREAK_REWARDS.length, Math.floor(streakDay || 1)));
  return DAILY_STREAK_REWARDS[clampedDay - 1].coins;
}

/**
 * Evaluates consecutive login progression from lastActiveDate to today.
 * - Same day: keeps current streak
 * - Consecutive day (yesterday): increments streak by 1
 * - Gap of 2+ days (or empty): resets streak to 1
 */
export function computeUpdatedLoginStreak(
  lastActiveDate: string | undefined,
  currentStreak: number | undefined,
  today: string = getTodayDateKey()
): { streak: number; isNewDay: boolean; streakReset: boolean } {
  const safeStreak = Math.max(1, Math.floor(currentStreak || 1));
  if (lastActiveDate === today) {
    return { streak: safeStreak, isNewDay: false, streakReset: false };
  }
  const yesterday = getYesterdayDateKey();
  if (lastActiveDate === yesterday) {
    return { streak: safeStreak + 1, isNewDay: true, streakReset: false };
  }
  return { streak: 1, isNewDay: true, streakReset: Boolean(lastActiveDate) };
}

export function canClaimDailyStreakReward(
  lastDailyRewardDate: string | undefined,
  today: string = getTodayDateKey()
): boolean {
  if (!today) return false;
  return (lastDailyRewardDate || '') !== today;
}

export function getNextStreakMilestoneBonus(
  currentStreak: number,
  claimedToday: boolean
): { nextDay: number; nextCoins: number } {
  const nextDay = claimedToday ? Math.max(1, currentStreak) + 1 : Math.max(1, currentStreak);
  return {
    nextDay,
    nextCoins: getDailyStreakBonusCoins(nextDay),
  };
}

/**
 * Deterministic daily rotation seeded by YYYY-MM-DD so offline & cross-device
 * clients always display the exact same 3 daily quests.
 */
export function getDailyChallengesForDate(dateKey: string): DailyChallengeDef[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const picked: DailyChallengeDef[] = [];
  const usedMetrics = new Set<ChallengeMetric>();
  let idx = hash % CHALLENGE_POOL.length;

  for (let attempts = 0; attempts < CHALLENGE_POOL.length * 2 && picked.length < 3; attempts++) {
    const candidate = CHALLENGE_POOL[idx % CHALLENGE_POOL.length];
    if (!usedMetrics.has(candidate.metric)) {
      picked.push(candidate);
      usedMetrics.add(candidate.metric);
    }
    idx += 1;
  }
  return picked;
}

export function createFreshDailyRecord(dateKey: string): DailyChallengeRecord {
  return {
    dateKey,
    progress: {},
    claimedIds: [],
  };
}
