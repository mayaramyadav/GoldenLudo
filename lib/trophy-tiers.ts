export type TrophyTierId =
  | 'royal-challenger'
  | 'walnut-tactician'
  | 'ivory-strategist'
  | 'brass-sovereign'
  | 'grand-monarch'
  | 'imperial-sovereign';

export interface TrophyTierDef {
  id: TrophyTierId;
  index: number;
  roman: string;
  name: string;
  minTrophies: number;
  badgeColor: string;
  glowColor: string;
}

export const TROPHY_TIERS: TrophyTierDef[] = [
  {
    id: 'royal-challenger',
    index: 0,
    roman: 'I',
    name: 'Royal Challenger',
    minTrophies: 0,
    badgeColor: '#B9A690',
    glowColor: '#D6C3A5',
  },
  {
    id: 'walnut-tactician',
    index: 1,
    roman: 'II',
    name: 'Walnut Tactician',
    minTrophies: 160,
    badgeColor: '#D99B52',
    glowColor: '#F3C784',
  },
  {
    id: 'ivory-strategist',
    index: 2,
    roman: 'III',
    name: 'Ivory Strategist',
    minTrophies: 300,
    badgeColor: '#EDE0C2',
    glowColor: '#FFF4D4',
  },
  {
    id: 'brass-sovereign',
    index: 3,
    roman: 'IV',
    name: 'Brass Sovereign',
    minTrophies: 550,
    badgeColor: '#E5B44A',
    glowColor: '#FDE68A',
  },
  {
    id: 'grand-monarch',
    index: 4,
    roman: 'V',
    name: 'Grand Monarch',
    minTrophies: 1000,
    badgeColor: '#F5D782',
    glowColor: '#FEF08A',
  },
  {
    id: 'imperial-sovereign',
    index: 5,
    roman: 'VI',
    name: 'Imperial Sovereign',
    minTrophies: 1750,
    badgeColor: '#FACC15',
    glowColor: '#FFFBEB',
  },
];

export function getTrophyTier(trophies: number): TrophyTierDef {
  const safe = Math.max(0, Math.floor(trophies || 0));
  let matched = TROPHY_TIERS[0];
  for (const tier of TROPHY_TIERS) {
    if (safe >= tier.minTrophies) {
      matched = tier;
    } else {
      break;
    }
  }
  return matched;
}

export function getNextTrophyTier(trophies: number): TrophyTierDef | null {
  const current = getTrophyTier(trophies);
  return TROPHY_TIERS[current.index + 1] || null;
}

export interface TrophyTierPromotion {
  previousTier: TrophyTierDef;
  newTier: TrophyTierDef;
}

/**
 * Returns promotion metadata when a trophy update crosses into a higher tier threshold.
 */
export function detectTrophyTierPromotion(
  previousTrophies: number | undefined,
  nextTrophies: number | undefined
): TrophyTierPromotion | null {
  if (typeof previousTrophies !== 'number' || typeof nextTrophies !== 'number') {
    return null;
  }
  if (nextTrophies <= previousTrophies) return null;

  const previousTier = getTrophyTier(previousTrophies);
  const newTier = getTrophyTier(nextTrophies);
  if (newTier.index > previousTier.index) {
    return { previousTier, newTier };
  }
  return null;
}

export function getTierProgress(trophies: number): {
  currentTier: TrophyTierDef;
  nextTier: TrophyTierDef | null;
  progressPct: number;
  remaining: number;
} {
  const safe = Math.max(0, Math.floor(trophies || 0));
  const currentTier = getTrophyTier(safe);
  const nextTier = getNextTrophyTier(safe);
  if (!nextTier) {
    return { currentTier, nextTier: null, progressPct: 100, remaining: 0 };
  }
  const span = Math.max(1, nextTier.minTrophies - currentTier.minTrophies);
  const gained = Math.max(0, safe - currentTier.minTrophies);
  return {
    currentTier,
    nextTier,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
    remaining: Math.max(0, nextTier.minTrophies - safe),
  };
}
