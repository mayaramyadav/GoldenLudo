import type { StaticImageData } from 'next/image';
import royalSovereignImg from '@/src/assets/images/avatar_royal_sovereign_1795888316481.jpg';
import empressAureliaImg from '@/src/assets/images/avatar_empress_aurelia_1795888320112.jpg';
import baronVanceImg from '@/src/assets/images/avatar_baron_vance_1795888320107.jpg';
import countessMiraImg from '@/src/assets/images/avatar_countess_mira_1795888320983.jpg';
import grandVizierImg from '@/src/assets/images/avatar_grand_vizier_1795888322093.jpg';
import goldenKnightImg from '@/src/assets/images/avatar_golden_knight_1795888323232.jpg';

export type RoyalAvatarId =
  | 'royal-sovereign'
  | 'empress-aurelia'
  | 'baron-vance'
  | 'countess-mira'
  | 'grand-vizier'
  | 'golden-knight';

export type AvatarSelectionId = 'google' | RoyalAvatarId;

export interface RoyalAvatarPreset {
  id: RoyalAvatarId;
  name: string;
  title: string;
  accentColor: string;
  image: StaticImageData;
  monogram: string;
}

export const DEFAULT_AVATAR_ID: RoyalAvatarId = 'royal-sovereign';

export const ROYAL_AVATARS: RoyalAvatarPreset[] = [
  {
    id: 'royal-sovereign',
    name: 'The Sovereign',
    title: 'Crown of Crimson',
    accentColor: '#C83232',
    image: royalSovereignImg,
    monogram: 'S',
  },
  {
    id: 'empress-aurelia',
    name: 'Empress Aurelia',
    title: 'Emerald Diadem',
    accentColor: '#1E7A50',
    image: empressAureliaImg,
    monogram: 'A',
  },
  {
    id: 'baron-vance',
    name: 'Baron Vance',
    title: 'Sapphire Tactician',
    accentColor: '#2359A8',
    image: baronVanceImg,
    monogram: 'V',
  },
  {
    id: 'countess-mira',
    name: 'Countess Mira',
    title: 'Pearl Strategist',
    accentColor: '#B84A62',
    image: countessMiraImg,
    monogram: 'M',
  },
  {
    id: 'grand-vizier',
    name: 'Grand Vizier',
    title: 'Keeper of the Board',
    accentColor: '#C89B3C',
    image: grandVizierImg,
    monogram: 'G',
  },
  {
    id: 'golden-knight',
    name: 'Gilded Knight',
    title: 'Heraldic Champion',
    accentColor: '#D4A843',
    image: goldenKnightImg,
    monogram: 'K',
  },
];

export const ROYAL_AVATAR_MAP: Record<RoyalAvatarId, RoyalAvatarPreset> = {
  'royal-sovereign': ROYAL_AVATARS[0],
  'empress-aurelia': ROYAL_AVATARS[1],
  'baron-vance': ROYAL_AVATARS[2],
  'countess-mira': ROYAL_AVATARS[3],
  'grand-vizier': ROYAL_AVATARS[4],
  'golden-knight': ROYAL_AVATARS[5],
};

export const VALID_AVATAR_IDS: AvatarSelectionId[] = [
  'google',
  'royal-sovereign',
  'empress-aurelia',
  'baron-vance',
  'countess-mira',
  'grand-vizier',
  'golden-knight',
];

const SAFE_HTTPS_URL_RE = /^https:\/\/[a-zA-Z0-9._\-/%?=&:+~]+$/;

export function sanitizeAvatarId(raw: unknown): AvatarSelectionId {
  if (typeof raw === 'string' && VALID_AVATAR_IDS.includes(raw as AvatarSelectionId)) {
    return raw as AvatarSelectionId;
  }
  return DEFAULT_AVATAR_ID;
}

export function sanitizeAvatarPhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 512);
  if (!trimmed) return '';
  return SAFE_HTTPS_URL_RE.test(trimmed) ? trimmed : '';
}

export function getRoyalAvatarPreset(avatarId?: string): RoyalAvatarPreset {
  if (avatarId && avatarId in ROYAL_AVATAR_MAP) {
    return ROYAL_AVATAR_MAP[avatarId as RoyalAvatarId];
  }
  return ROYAL_AVATAR_MAP[DEFAULT_AVATAR_ID];
}

export function getBotAvatarId(botName: string, fallbackIndex = 0): RoyalAvatarId {
  const lower = botName.toLowerCase();
  if (lower.includes('vance')) return 'baron-vance';
  if (lower.includes('aurelia')) return 'empress-aurelia';
  if (lower.includes('mira')) return 'countess-mira';
  if (lower.includes('sterling')) return 'golden-knight';
  const pool: RoyalAvatarId[] = [
    'baron-vance',
    'empress-aurelia',
    'golden-knight',
    'countess-mira',
    'grand-vizier',
  ];
  return pool[Math.abs(fallbackIndex) % pool.length];
}

export function getDisplayInitials(name?: string | null): string {
  const cleaned = (name || 'R').trim();
  const initials = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  return initials || 'R';
}
