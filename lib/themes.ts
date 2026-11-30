export type ThemeId =
  | 'royal-heritage'
  | 'emerald-courtyard'
  | 'sandstone-palace'
  | 'midnight-obsidian'
  | 'imperial-jade';

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export interface HousePalette {
  name: string;
  symbol: string;
  base: string;
  dark: string;
  light: string;
  tint: string;
  border: string;
  text: string;
}

export interface BoardTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  costCoins: number;
  requiredWins?: number;
  arenaBg: string;
  arenaGradient: string;
  panelBg: string;
  panelBorder: string;
  boardFrame: string;
  boardFrameBorder: string;
  boardSurface: string;
  tileBg: string;
  tileAltBg: string;
  tileBorder: string;
  safeTileBg: string;
  safeStarColor: string;
  accentPrimary: string;
  accentText: string;
  textPrimary: string;
  textMuted: string;
  swatches: [string, string, string, string];
  houses: Record<PlayerColor, HousePalette>;
}

export const BOARD_THEMES: Record<ThemeId, BoardTheme> = {
  'royal-heritage': {
    id: 'royal-heritage',
    name: 'Royal Heritage',
    subtitle: 'Walnut, Ivory & Antique Brass',
    description: 'Hand-carved dark walnut framing paired with warm parchment ivory squares and brushed brass star inlays.',
    costCoins: 0,
    arenaBg: '#1A120E',
    arenaGradient: 'radial-gradient(circle at 50% 25%, #2D1E16 0%, #1A120E 65%, #110B08 100%)',
    panelBg: '#241812',
    panelBorder: 'rgba(200, 155, 60, 0.24)',
    boardFrame: '#2B1D16',
    boardFrameBorder: '#C89B3C',
    boardSurface: '#EFE6D5',
    tileBg: '#F7F0E3',
    tileAltBg: '#EFE5D2',
    tileBorder: '#D5C5A8',
    safeTileBg: '#EDE0C4',
    safeStarColor: '#A97B22',
    accentPrimary: '#C89B3C',
    accentText: '#1A120E',
    textPrimary: '#F7F0E3',
    textMuted: '#B9A690',
    swatches: ['#1A120E', '#2B1D16', '#F7F0E3', '#C89B3C'],
    houses: {
      red: {
        name: 'Ruby',
        symbol: '♦',
        base: '#C83232',
        dark: '#8C1D1D',
        light: '#F26B6B',
        tint: '#F5D6D2',
        border: '#9B2424',
        text: '#FFFFFF',
      },
      green: {
        name: 'Emerald',
        symbol: '♣',
        base: '#1E7A50',
        dark: '#124F33',
        light: '#47B580',
        tint: '#D4EAE0',
        border: '#165E3D',
        text: '#FFFFFF',
      },
      yellow: {
        name: 'Amber',
        symbol: '★',
        base: '#D48817',
        dark: '#925B0A',
        light: '#F4B950',
        tint: '#F8E7C5',
        border: '#A76A10',
        text: '#1A120E',
      },
      blue: {
        name: 'Sapphire',
        symbol: '♠',
        base: '#2359A8',
        dark: '#153970',
        light: '#5A90DE',
        tint: '#D4E2F4',
        border: '#1A4483',
        text: '#FFFFFF',
      },
    },
  },
  'emerald-courtyard': {
    id: 'emerald-courtyard',
    name: 'Emerald Courtyard',
    subtitle: 'Botanical Felt, Cream Marble & Gilt',
    description: 'Deep tournament baize green framed in gilded bronze with serene cream marble pathways.',
    costCoins: 250,
    arenaBg: '#0D2118',
    arenaGradient: 'radial-gradient(circle at 50% 25%, #163829 0%, #0D2118 68%, #07140E 100%)',
    panelBg: '#122B20',
    panelBorder: 'rgba(212, 175, 55, 0.25)',
    boardFrame: '#143325',
    boardFrameBorder: '#D4AF37',
    boardSurface: '#F3F1E8',
    tileBg: '#F9F7F0',
    tileAltBg: '#ECE8DA',
    tileBorder: '#C9C4B0',
    safeTileBg: '#E3DEC8',
    safeStarColor: '#9E7D1D',
    accentPrimary: '#D4AF37',
    accentText: '#0D2118',
    textPrimary: '#F3F1E8',
    textMuted: '#9CB8A9',
    swatches: ['#0D2118', '#143325', '#F9F7F0', '#D4AF37'],
    houses: {
      red: {
        name: 'Crimson',
        symbol: '♦',
        base: '#C2383A',
        dark: '#821E20',
        light: '#EC6D6F',
        tint: '#F4D8D8',
        border: '#9A2527',
        text: '#FFFFFF',
      },
      green: {
        name: 'Forest',
        symbol: '♣',
        base: '#1B8258',
        dark: '#0E5236',
        light: '#44B988',
        tint: '#CFECE0',
        border: '#146644',
        text: '#FFFFFF',
      },
      yellow: {
        name: 'Ochre',
        symbol: '★',
        base: '#D6941E',
        dark: '#8F600B',
        light: '#F4C158',
        tint: '#F6E8C8',
        border: '#A87112',
        text: '#141B16',
      },
      blue: {
        name: 'Cerulean',
        symbol: '♠',
        base: '#1E619E',
        dark: '#113E68',
        light: '#5497D4',
        tint: '#D2E4F2',
        border: '#174A7A',
        text: '#FFFFFF',
      },
    },
  },
  'sandstone-palace': {
    id: 'sandstone-palace',
    name: 'Sandstone Palace',
    subtitle: 'Jaipur Sandstone & Burnished Copper',
    description: 'Sun-warmed terracotta sandstone and travertine tiles illuminated by burnished copper filigree.',
    costCoins: 500,
    arenaBg: '#261510',
    arenaGradient: 'radial-gradient(circle at 50% 25%, #3E2219 0%, #261510 68%, #180C09 100%)',
    panelBg: '#321B14',
    panelBorder: 'rgba(224, 138, 86, 0.28)',
    boardFrame: '#452318',
    boardFrameBorder: '#E08A56',
    boardSurface: '#F6E8DA',
    tileBg: '#FBF2E8',
    tileAltBg: '#F2DFCC',
    tileBorder: '#D9BBA0',
    safeTileBg: '#EDD0B7',
    safeStarColor: '#B55524',
    accentPrimary: '#E08A56',
    accentText: '#261510',
    textPrimary: '#FBF2E8',
    textMuted: '#C9A894',
    swatches: ['#261510', '#452318', '#FBF2E8', '#E08A56'],
    houses: {
      red: {
        name: 'Vermilion',
        symbol: '♦',
        base: '#C73B2B',
        dark: '#8A2116',
        light: '#EC7365',
        tint: '#F6D8D4',
        border: '#9C291C',
        text: '#FFFFFF',
      },
      green: {
        name: 'Peacock',
        symbol: '♣',
        base: '#197D63',
        dark: '#0E4F3E',
        light: '#45B598',
        tint: '#D0ECE4',
        border: '#12614D',
        text: '#FFFFFF',
      },
      yellow: {
        name: 'Marigold',
        symbol: '★',
        base: '#DA8D14',
        dark: '#945D06',
        light: '#F6BC52',
        tint: '#F9E8C4',
        border: '#AD6F0D',
        text: '#261510',
      },
      blue: {
        name: 'Indigo',
        symbol: '♠',
        base: '#2D529E',
        dark: '#1A346B',
        light: '#6489D6',
        tint: '#D6E0F5',
        border: '#223E7A',
        text: '#FFFFFF',
      },
    },
  },
  'midnight-obsidian': {
    id: 'midnight-obsidian',
    name: 'Midnight Obsidian',
    subtitle: 'Matte Slate, Silver & Jewel Pawns',
    description: 'High-contrast obsidian stone with brushed silver trim designed for crisp late-night sessions.',
    costCoins: 850,
    arenaBg: '#0E131B',
    arenaGradient: 'radial-gradient(circle at 50% 25%, #1A2332 0%, #0E131B 68%, #070A0F 100%)',
    panelBg: '#151C28',
    panelBorder: 'rgba(186, 202, 224, 0.2)',
    boardFrame: '#1B2433',
    boardFrameBorder: '#9FB3CC',
    boardSurface: '#1E2736',
    tileBg: '#253042',
    tileAltBg: '#1E2838',
    tileBorder: '#35445C',
    safeTileBg: '#2F3E54',
    safeStarColor: '#D6E2F0',
    accentPrimary: '#E2B857',
    accentText: '#0E131B',
    textPrimary: '#F1F5FA',
    textMuted: '#94A6BE',
    swatches: ['#0E131B', '#253042', '#9FB3CC', '#E2B857'],
    houses: {
      red: {
        name: 'Garnet',
        symbol: '♦',
        base: '#E0474C',
        dark: '#9E2328',
        light: '#F88286',
        tint: '#4A242B',
        border: '#B83237',
        text: '#FFFFFF',
      },
      green: {
        name: 'Malachite',
        symbol: '♣',
        base: '#249E6B',
        dark: '#136643',
        light: '#57D19C',
        tint: '#1D4236',
        border: '#1B7D54',
        text: '#FFFFFF',
      },
      yellow: {
        name: 'Topaz',
        symbol: '★',
        base: '#E5A324',
        dark: '#9E6C0E',
        light: '#F9CA66',
        tint: '#473A22',
        border: '#BA8116',
        text: '#0E131B',
      },
      blue: {
        name: 'Cobalt',
        symbol: '♠',
        base: '#3B7DE0',
        dark: '#1E509E',
        light: '#74ADF8',
        tint: '#203757',
        border: '#2C63B8',
        text: '#FFFFFF',
      },
    },
  },
  'imperial-jade': {
    id: 'imperial-jade',
    name: 'Imperial Jade',
    subtitle: 'Celadon Lacquer & Rosewood Gold',
    description: 'Master-tier celadon jade board inset in polished rosewood with heirloom gold medallions.',
    costCoins: 1200,
    requiredWins: 5,
    arenaBg: '#191416',
    arenaGradient: 'radial-gradient(circle at 50% 25%, #2D2225 0%, #191416 68%, #0F0C0D 100%)',
    panelBg: '#241B1E',
    panelBorder: 'rgba(229, 193, 98, 0.28)',
    boardFrame: '#382124',
    boardFrameBorder: '#E5C162',
    boardSurface: '#DDE9E2',
    tileBg: '#EAF2ED',
    tileAltBg: '#DAE7DF',
    tileBorder: '#B1C9BC',
    safeTileBg: '#CBE0D4',
    safeStarColor: '#9C761E',
    accentPrimary: '#E5C162',
    accentText: '#191416',
    textPrimary: '#F5F2EE',
    textMuted: '#B8ABA8',
    swatches: ['#191416', '#382124', '#EAF2ED', '#E5C162'],
    houses: {
      red: {
        name: 'Cinnabar',
        symbol: '♦',
        base: '#C93439',
        dark: '#8C1C20',
        light: '#F06A6E',
        tint: '#F0D4D6',
        border: '#A12328',
        text: '#FFFFFF',
      },
      green: {
        name: 'Jade',
        symbol: '♣',
        base: '#1B7E5C',
        dark: '#0F523A',
        light: '#48B58E',
        tint: '#CBE8DC',
        border: '#146146',
        text: '#FFFFFF',
      },
      yellow: {
        name: 'Imperial',
        symbol: '★',
        base: '#D6901A',
        dark: '#915D08',
        light: '#F5C056',
        tint: '#F3E5C2',
        border: '#A86E0F',
        text: '#191416',
      },
      blue: {
        name: 'Porcelain',
        symbol: '♠',
        base: '#255B9E',
        dark: '#163A69',
        light: '#5A90D4',
        tint: '#CEDEEB',
        border: '#1C467A',
        text: '#FFFFFF',
      },
    },
  },
};

export const THEME_LIST: BoardTheme[] = [
  BOARD_THEMES['royal-heritage'],
  BOARD_THEMES['emerald-courtyard'],
  BOARD_THEMES['sandstone-palace'],
  BOARD_THEMES['midnight-obsidian'],
  BOARD_THEMES['imperial-jade'],
];
