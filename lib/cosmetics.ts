export type DiceSkinId =
  | 'carved-ivory'
  | 'gilded-brass'
  | 'imperial-jade'
  | 'obsidian-gold'
  | 'ruby-enamel';

export type PawnSkinId =
  | 'classic-crown'
  | 'royal-diamond'
  | 'lotus-crest'
  | 'knight-shield'
  | 'star-medallion';

export type AchievementId =
  | 'first-crown'
  | 'hat-trick'
  | 'master-hunter'
  | 'lucky-sixes'
  | 'blitz-victor'
  | 'power-tactician'
  | 'team-champion'
  | 'royal-collector';

export interface DiceSkin {
  id: DiceSkinId;
  name: string;
  subtitle: string;
  costCoins: number;
  faceGradient: string;
  coreColor: string;
  borderColor: string;
  pipColor: string;
  accentPipColor: string;
  pipShadow: string;
}

export interface PawnSkin {
  id: PawnSkinId;
  name: string;
  subtitle: string;
  costCoins: number;
  rimStroke: string;
  collarColor: string;
  motif: 'crown' | 'diamond' | 'lotus' | 'shield' | 'star';
}

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  rewardCoins: number;
  icon: 'crown' | 'flame' | 'swords' | 'dices' | 'timer' | 'sparkles' | 'users' | 'palette';
  target: number;
  metric:
    | 'wins'
    | 'winStreak'
    | 'captures'
    | 'sixesRolled'
    | 'blitzWins'
    | 'powerWins'
    | 'teamWins'
    | 'cosmeticsCount';
}

export interface SpinWheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  kind: 'coins' | 'trophies' | 'jackpot';
  amount: number;
  color: string;
  textColor: string;
  weight: number;
}

export interface RoyalSticker {
  id: string;
  emote: string;
  label: string;
  accent: string;
}

export const VALID_DICE_SKINS: DiceSkinId[] = [
  'carved-ivory',
  'gilded-brass',
  'imperial-jade',
  'obsidian-gold',
  'ruby-enamel',
];

export const VALID_PAWN_SKINS: PawnSkinId[] = [
  'classic-crown',
  'royal-diamond',
  'lotus-crest',
  'knight-shield',
  'star-medallion',
];

export const VALID_ACHIEVEMENTS: AchievementId[] = [
  'first-crown',
  'hat-trick',
  'master-hunter',
  'lucky-sixes',
  'blitz-victor',
  'power-tactician',
  'team-champion',
  'royal-collector',
];

export const DICE_SKINS: Record<DiceSkinId, DiceSkin> = {
  'carved-ivory': {
    id: 'carved-ivory',
    name: 'Carved Ivory',
    subtitle: 'Heritage bone & crimson pips',
    costCoins: 0,
    faceGradient: 'linear-gradient(145deg, #FFFDF8 0%, #EFE4CF 58%, #D4BF9B 100%)',
    coreColor: '#C9B38C',
    borderColor: 'rgba(168, 132, 72, 0.55)',
    pipColor: '#1E1510',
    accentPipColor: '#A61C1C',
    pipShadow: 'rgba(255,255,255,0.65)',
  },
  'gilded-brass': {
    id: 'gilded-brass',
    name: 'Gilded Brass',
    subtitle: 'Hand-burnished antique gold',
    costCoins: 240,
    faceGradient: 'linear-gradient(145deg, #F9E39E 0%, #CFA03B 55%, #8F6518 100%)',
    coreColor: '#8B6218',
    borderColor: 'rgba(255, 236, 179, 0.72)',
    pipColor: '#23140A',
    accentPipColor: '#7F1D1D',
    pipShadow: 'rgba(255,244,204,0.45)',
  },
  'imperial-jade': {
    id: 'imperial-jade',
    name: 'Imperial Jade',
    subtitle: 'Polished emerald stone & gold',
    costCoins: 320,
    faceGradient: 'linear-gradient(145deg, #4FB98C 0%, #1E7A55 56%, #114A34 100%)',
    coreColor: '#124632',
    borderColor: 'rgba(212, 175, 55, 0.72)',
    pipColor: '#FFFDF5',
    accentPipColor: '#F5D782',
    pipShadow: 'rgba(0,0,0,0.35)',
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    subtitle: 'Smoked volcanic onyx & brass',
    costCoins: 420,
    faceGradient: 'linear-gradient(145deg, #3C3846 0%, #1F1C26 58%, #0E0C12 100%)',
    coreColor: '#121018',
    borderColor: 'rgba(229, 184, 75, 0.78)',
    pipColor: '#E8C56E',
    accentPipColor: '#F87171',
    pipShadow: 'rgba(0,0,0,0.65)',
  },
  'ruby-enamel': {
    id: 'ruby-enamel',
    name: 'Ruby Enamel',
    subtitle: 'Royal crimson lacquer & ivory',
    costCoins: 520,
    faceGradient: 'linear-gradient(145deg, #DC4A4A 0%, #9E1F28 58%, #5F1016 100%)',
    coreColor: '#5B1016',
    borderColor: 'rgba(245, 215, 130, 0.78)',
    pipColor: '#FFFDF7',
    accentPipColor: '#F5D782',
    pipShadow: 'rgba(0,0,0,0.42)',
  },
};

export const DICE_SKIN_LIST: DiceSkin[] = VALID_DICE_SKINS.map((id) => DICE_SKINS[id]);

export const PAWN_SKINS: Record<PawnSkinId, PawnSkin> = {
  'classic-crown': {
    id: 'classic-crown',
    name: 'Classic Crown',
    subtitle: 'Sculpted heirloom teardrop',
    costCoins: 0,
    rimStroke: '#FFFDF8',
    collarColor: '#C89B3C',
    motif: 'crown',
  },
  'royal-diamond': {
    id: 'royal-diamond',
    name: 'Royal Diamond',
    subtitle: 'Faceted gem-cut silhouette',
    costCoins: 220,
    rimStroke: '#FEF3C7',
    collarColor: '#F5D782',
    motif: 'diamond',
  },
  'lotus-crest': {
    id: 'lotus-crest',
    name: 'Lotus Crest',
    subtitle: 'Carved palace lotus finial',
    costCoins: 300,
    rimStroke: '#FDE68A',
    collarColor: '#E5B84B',
    motif: 'lotus',
  },
  'knight-shield': {
    id: 'knight-shield',
    name: 'Knight Shield',
    subtitle: 'Armored heraldic crest',
    costCoins: 380,
    rimStroke: '#E2E8F0',
    collarColor: '#D4A843',
    motif: 'shield',
  },
  'star-medallion': {
    id: 'star-medallion',
    name: 'Star Medallion',
    subtitle: 'Celestial sovereign emblem',
    costCoins: 480,
    rimStroke: '#FFF7D6',
    collarColor: '#FACC15',
    motif: 'star',
  },
};

export const PAWN_SKIN_LIST: PawnSkin[] = VALID_PAWN_SKINS.map((id) => PAWN_SKINS[id]);

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-crown',
    title: 'First Crown',
    description: 'Win your very first Loodu Royale match.',
    rewardCoins: 75,
    icon: 'crown',
    target: 1,
    metric: 'wins',
  },
  {
    id: 'hat-trick',
    title: 'Hat-Trick Sovereign',
    description: 'Reach a 3-match consecutive win streak.',
    rewardCoins: 150,
    icon: 'flame',
    target: 3,
    metric: 'winStreak',
  },
  {
    id: 'master-hunter',
    title: 'Master Hunter',
    description: 'Capture 15 opponent pawns across your career.',
    rewardCoins: 140,
    icon: 'swords',
    target: 15,
    metric: 'captures',
  },
  {
    id: 'lucky-sixes',
    title: 'Fortune Roller',
    description: 'Roll 25 lucky sixes across matches.',
    rewardCoins: 120,
    icon: 'dices',
    target: 25,
    metric: 'sixesRolled',
  },
  {
    id: 'blitz-victor',
    title: 'Blitz Champion',
    description: 'Claim victory in a 5-Minute Blitz Points match.',
    rewardCoins: 130,
    icon: 'timer',
    target: 1,
    metric: 'blitzWins',
  },
  {
    id: 'power-tactician',
    title: 'Power Tactician',
    description: 'Win a match in Royal Power-Ups mode.',
    rewardCoins: 130,
    icon: 'sparkles',
    target: 1,
    metric: 'powerWins',
  },
  {
    id: 'team-champion',
    title: 'Alliance Victor',
    description: 'Win a cooperative 2v2 Team-Up match.',
    rewardCoins: 130,
    icon: 'users',
    target: 1,
    metric: 'teamWins',
  },
  {
    id: 'royal-collector',
    title: 'Royal Collector',
    description: 'Unlock 3 or more boards, dice, or pawn skins.',
    rewardCoins: 160,
    icon: 'palette',
    target: 3,
    metric: 'cosmeticsCount',
  },
];

export const SPIN_WHEEL_SLICES: SpinWheelSlice[] = [
  {
    id: 'coins-50',
    label: '+50 Coins',
    shortLabel: '50',
    kind: 'coins',
    amount: 50,
    color: '#2B1C14',
    textColor: '#F7F0E3',
    weight: 22,
  },
  {
    id: 'trophies-15',
    label: '+15 Trophies',
    shortLabel: '15 🏆',
    kind: 'trophies',
    amount: 15,
    color: '#1E5B43',
    textColor: '#FFFDF8',
    weight: 14,
  },
  {
    id: 'coins-100',
    label: '+100 Coins',
    shortLabel: '100',
    kind: 'coins',
    amount: 100,
    color: '#42281A',
    textColor: '#F5D782',
    weight: 20,
  },
  {
    id: 'coins-175',
    label: '+175 Coins',
    shortLabel: '175',
    kind: 'coins',
    amount: 175,
    color: '#7F1D1D',
    textColor: '#FFFDF8',
    weight: 14,
  },
  {
    id: 'trophies-30',
    label: '+30 Trophies',
    shortLabel: '30 🏆',
    kind: 'trophies',
    amount: 30,
    color: '#1E3A6D',
    textColor: '#FFFDF8',
    weight: 10,
  },
  {
    id: 'coins-250',
    label: '+250 Coins',
    shortLabel: '250',
    kind: 'coins',
    amount: 250,
    color: '#3A2316',
    textColor: '#F5D782',
    weight: 10,
  },
  {
    id: 'coins-350',
    label: '+350 Coins',
    shortLabel: '350',
    kind: 'coins',
    amount: 350,
    color: '#5C3A16',
    textColor: '#FFF3CE',
    weight: 6,
  },
  {
    id: 'jackpot-500',
    label: 'Jackpot +500 Coins',
    shortLabel: '500 ★',
    kind: 'jackpot',
    amount: 500,
    color: '#C89B3C',
    textColor: '#1A110C',
    weight: 4,
  },
];

export function pickWeightedSpinSliceIndex(): number {
  const totalWeight = SPIN_WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < SPIN_WHEEL_SLICES.length; i++) {
    r -= SPIN_WHEEL_SLICES[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

export const ROYAL_STICKERS: RoyalSticker[] = [
  { id: 'crown-cheer', emote: '👑', label: 'Royal Play!', accent: '#C89B3C' },
  { id: 'dice-fire', emote: '🔥', label: 'Hot Streak!', accent: '#EA580C' },
  { id: 'salute', emote: '🫡', label: 'Well Played', accent: '#1E8A5B' },
  { id: 'gasp', emote: '😱', label: 'Close Call!', accent: '#DC2626' },
  { id: 'laugh', emote: '😄', label: 'Nice One!', accent: '#2563EB' },
  { id: 'trophy', emote: '🏆', label: 'Good Game!', accent: '#D97706' },
];

export const QUICK_CHAT_PHRASES: string[] = [
  'Good luck everyone!',
  'What a roll!',
  'Watch out for that tile!',
  'Teammate, cover me!',
  'So close!',
  'Good game!',
];
