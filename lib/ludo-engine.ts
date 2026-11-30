import { PlayerColor } from './themes';
import type { AvatarSelectionId } from './avatars';

export type GameMode = 'classic' | 'rush' | 'powerup' | 'team' | 'blitz';
export type BotDifficulty = 'casual' | 'tactical';
export type PowerUpType = 'shield' | 'boost' | 'reroll';
export type TeamId = 'A' | 'B';

export const BLITZ_DURATION_MS = 5 * 60 * 1000; // 5-Minute Blitz

export const GAME_MODE_META: Record<
  GameMode,
  {
    name: string;
    shortName: string;
    tagline: string;
    tokensPerPlayer: number;
  }
> = {
  classic: {
    name: 'Classic 4-Token',
    shortName: 'Classic',
    tagline: 'Traditional 4 pieces',
    tokensPerPlayer: 4,
  },
  rush: {
    name: 'Quick 2-Token Rush',
    shortName: 'Quick Rush',
    tagline: 'Fast 2-pawn sprint',
    tokensPerPlayer: 2,
  },
  powerup: {
    name: 'Royal Power-Ups',
    shortName: 'Power-Ups',
    tagline: 'Shield, Boost & Reroll',
    tokensPerPlayer: 4,
  },
  team: {
    name: '2v2 Team-Up',
    shortName: '2v2 Team',
    tagline: 'Diagonal ally pairs',
    tokensPerPlayer: 4,
  },
  blitz: {
    name: '5-Minute Blitz',
    shortName: '5m Blitz',
    tagline: 'Timed points battle',
    tokensPerPlayer: 4,
  },
};

export interface TokenState {
  id: number; // 0..3 (or 0..1 in rush)
  color: PlayerColor;
  /**
   * -1 = in yard
   * 0..50 = shared main track steps from color start
   * 51..55 = private home stretch
   * 56 = finished in center crown
   */
  progress: number;
}

export interface PlayerSeat {
  uid: string;
  name: string;
  color: PlayerColor;
  isBot: boolean;
  difficulty?: BotDifficulty;
  ready: boolean;
  avatarId?: AvatarSelectionId;
  avatarUrl?: string;
}

export interface LastActionInfo {
  type:
    | 'roll'
    | 'move'
    | 'capture'
    | 'home'
    | 'no-move'
    | 'triple-six'
    | 'timeout'
    | 'powerup'
    | 'shield-block'
    | 'reroll'
    | 'win';
  actorColor: PlayerColor;
  actorName: string;
  diceValue?: number;
  tokenId?: number;
  capturedColor?: PlayerColor;
  capturedCount?: number;
  powerUpType?: PowerUpType;
  message: string;
  seq: number;
}

export interface LudoGameState {
  mode: GameMode;
  activeColors: PlayerColor[];
  tokens: Record<PlayerColor, number[]>; // progress values for each token
  turnIndex: number; // index into activeColors
  diceValue: number | null;
  diceRolled: boolean;
  consecutiveSixes: number;
  winnerOrder: PlayerColor[];
  turnCount: number;
  capturesByColor: Record<PlayerColor, number>;
  sixesByColor: Record<PlayerColor, number>;
  lastAction: LastActionInfo | null;
  // Power-Up mode extensions
  powerUpTiles?: Record<string, PowerUpType>;
  shieldedTokens?: string[];
  rerollCharges?: Record<PlayerColor, number>;
  // 5-Minute Blitz extensions
  blitzScores?: Record<PlayerColor, number>;
  blitzEndsAt?: number;
}

export const ALL_COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

/**
 * Exact 52-square clockwise perimeter track on a 15x15 Ludo grid (row, col).
 */
export const MAIN_TRACK: readonly [number, number][] = [
  // Red start (index 0) heading right
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Turning up into top arm (indices 5..10)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Top center turn (index 11)
  [0, 7],
  // Turning down right side of top arm (indices 12..17; 13 is Green start)
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Right arm top row (indices 18..23)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Right center turn (index 24)
  [7, 14],
  // Right arm bottom row (indices 25..30; 26 is Yellow start)
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Bottom arm right col (indices 31..36)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Bottom center turn (index 37)
  [14, 7],
  // Bottom arm left col (indices 38..43; 39 is Blue start)
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Left arm bottom row (indices 44..49)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Left center turn (index 50)
  [7, 0],
  // Closing step before index 0 (index 51)
  [6, 0],
];

export const START_TRACK_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * 8 classic safe squares on the 52-tile outer track:
 * 4 colored start squares (0, 13, 26, 39) + 4 star squares (8, 21, 34, 47).
 */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_ONLY_INDICES = new Set<number>([8, 21, 34, 47]);

/** Neutral perimeter slots used for spawning Royal Power-Up relics */
const POWER_UP_POOL_INDICES = [4, 11, 17, 24, 30, 37, 43, 50];

export const HOME_STRETCH_COORDS: Record<PlayerColor, readonly [number, number][]> = {
  red: [
    [7, 1], [7, 2], [7, 3], [7, 4], [7, 5],
  ],
  green: [
    [1, 7], [2, 7], [3, 7], [4, 7], [5, 7],
  ],
  yellow: [
    [7, 13], [7, 12], [7, 11], [7, 10], [7, 9],
  ],
  blue: [
    [13, 7], [12, 7], [11, 7], [10, 7], [9, 7],
  ],
};

export const FINISH_COORDS: Record<PlayerColor, [number, number]> = {
  red: [7, 6.2],
  green: [6.2, 7],
  yellow: [7, 7.8],
  blue: [7.8, 7],
};

export const YARD_TOKEN_COORDS: Record<PlayerColor, readonly [number, number][]> = {
  red: [
    [1.8, 1.8], [1.8, 3.2], [3.2, 1.8], [3.2, 3.2],
  ],
  green: [
    [1.8, 10.8], [1.8, 12.2], [3.2, 10.8], [3.2, 12.2],
  ],
  yellow: [
    [10.8, 10.8], [10.8, 12.2], [12.2, 10.8], [12.2, 12.2],
  ],
  blue: [
    [10.8, 1.8], [10.8, 3.2], [12.2, 1.8], [12.2, 3.2],
  ],
};

export function getTeamForColor(color: PlayerColor): TeamId {
  return color === 'red' || color === 'yellow' ? 'A' : 'B';
}

export function getTeammateColor(color: PlayerColor): PlayerColor {
  switch (color) {
    case 'red':
      return 'yellow';
    case 'yellow':
      return 'red';
    case 'green':
      return 'blue';
    case 'blue':
      return 'green';
  }
}

export function areTeammates(
  state: LudoGameState,
  a: PlayerColor,
  b: PlayerColor
): boolean {
  return state.mode === 'team' && a !== b && getTeamForColor(a) === getTeamForColor(b);
}

/**
 * In 2v2 Team-Up mode, once a player finishes all 4 of their own pawns,
 * their turns seamlessly move their partner's remaining pawns!
 */
export function getControlledColor(
  state: LudoGameState,
  turnColor: PlayerColor
): PlayerColor {
  if (state.mode !== 'team') return turnColor;
  const ownTokens = state.tokens[turnColor] || [];
  if (ownTokens.length > 0 && ownTokens.every((p) => p === 56)) {
    const ally = getTeammateColor(turnColor);
    if (state.activeColors.includes(ally)) {
      return ally;
    }
  }
  return turnColor;
}

export function getSeatsForCount(playerCount: 2 | 3 | 4): PlayerColor[] {
  if (playerCount === 2) return ['red', 'yellow'];
  if (playerCount === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

function createInitialPowerUpTiles(): Record<string, PowerUpType> {
  return {
    '4': 'boost',
    '11': 'shield',
    '17': 'reroll',
    '30': 'boost',
    '37': 'shield',
    '43': 'reroll',
  };
}

function respawnPowerUpTile(
  tiles: Record<string, PowerUpType>,
  consumedKey: string,
  consumedType: PowerUpType,
  turnCount: number
): Record<string, PowerUpType> {
  const next = { ...tiles };
  delete next[consumedKey];
  const open = POWER_UP_POOL_INDICES.map(String).filter(
    (idx) => idx !== consumedKey && !(idx in next)
  );
  if (open.length > 0) {
    const target = open[turnCount % open.length];
    next[target] = consumedType;
  }
  return next;
}

export function createInitialGameState(
  mode: GameMode,
  activeColors: PlayerColor[]
): LudoGameState {
  const resolvedColors: PlayerColor[] =
    mode === 'team' ? ['red', 'green', 'yellow', 'blue'] : [...activeColors];

  const initialTokens = (active: boolean): number[] => {
    if (!active) return [];
    if (mode === 'rush') {
      // Quick 2-Token Rush: 1 token deployed at start square, 1 in yard
      return [0, -1];
    }
    if (mode === 'blitz') {
      // 5-Minute Blitz: 1 token deployed immediately for instant point scoring
      return [0, -1, -1, -1];
    }
    return [-1, -1, -1, -1];
  };

  const base: LudoGameState = {
    mode,
    activeColors: resolvedColors,
    tokens: {
      red: initialTokens(resolvedColors.includes('red')),
      green: initialTokens(resolvedColors.includes('green')),
      yellow: initialTokens(resolvedColors.includes('yellow')),
      blue: initialTokens(resolvedColors.includes('blue')),
    },
    turnIndex: 0,
    diceValue: null,
    diceRolled: false,
    consecutiveSixes: 0,
    winnerOrder: [],
    turnCount: 1,
    capturesByColor: { red: 0, green: 0, yellow: 0, blue: 0 },
    sixesByColor: { red: 0, green: 0, yellow: 0, blue: 0 },
    lastAction: null,
  };

  if (mode === 'powerup') {
    base.powerUpTiles = createInitialPowerUpTiles();
    base.shieldedTokens = [];
    base.rerollCharges = { red: 1, green: 1, yellow: 1, blue: 1 };
  }

  if (mode === 'blitz') {
    base.blitzScores = { red: 0, green: 0, yellow: 0, blue: 0 };
    base.blitzEndsAt = Date.now() + BLITZ_DURATION_MS;
  }

  return base;
}

export function getMainTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_TRACK_INDEX[color] + progress) % 52;
}

export function getTokenGridCoord(
  color: PlayerColor,
  tokenId: number,
  progress: number
): [number, number] {
  if (progress === -1) {
    const slot = YARD_TOKEN_COORDS[color][tokenId % 4];
    return [slot[0], slot[1]];
  }
  if (progress >= 0 && progress <= 50) {
    const trackIdx = getMainTrackIndex(color, progress)!;
    return [MAIN_TRACK[trackIdx][0], MAIN_TRACK[trackIdx][1]];
  }
  if (progress >= 51 && progress <= 55) {
    const homeIdx = progress - 51;
    const coord = HOME_STRETCH_COORDS[color][homeIdx];
    return [coord[0], coord[1]];
  }
  return FINISH_COORDS[color];
}

export function getMoveStepProgresses(fromProgress: number, diceValue: number): number[] {
  if (fromProgress === -1) {
    return diceValue === 6 ? [0] : [];
  }
  const target = fromProgress + diceValue;
  if (target > 56) return [];
  const steps: number[] = [];
  for (let p = fromProgress + 1; p <= target; p++) {
    steps.push(p);
  }
  return steps;
}

export function getLegalTokenIds(
  state: LudoGameState,
  turnColor: PlayerColor,
  diceValue: number
): number[] {
  const controlColor = getControlledColor(state, turnColor);
  const list = state.tokens[controlColor] || [];
  const legal: number[] = [];
  for (let i = 0; i < list.length; i++) {
    const prog = list[i];
    if (prog === -1) {
      if (diceValue === 6) legal.push(i);
    } else if (prog < 56 && prog + diceValue <= 56) {
      legal.push(i);
    }
  }
  return legal;
}

export function getCurrentTurnColor(state: LudoGameState): PlayerColor {
  return state.activeColors[state.turnIndex % state.activeColors.length];
}

export function rollFairDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function getNextTurnIndex(state: LudoGameState, winnerOrder: PlayerColor[]): number {
  const n = state.activeColors.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (state.turnIndex + offset) % n;
    const c = state.activeColors[idx];
    if (state.mode === 'team') {
      // In team mode everyone keeps rotating until one entire team finishes
      return idx;
    }
    if (!winnerOrder.includes(c)) {
      return idx;
    }
  }
  return state.turnIndex;
}

export interface RollResolution {
  nextState: LudoGameState;
  legalTokenIds: number[];
  autoPassed: boolean;
  tripleSixForfeit: boolean;
}

export function applyDiceRoll(
  state: LudoGameState,
  diceValue: number,
  actorName: string
): RollResolution {
  const color = getCurrentTurnColor(state);
  const seq = (state.lastAction?.seq ?? 0) + 1;
  const sixesByColor = {
    ...state.sixesByColor,
    [color]: state.sixesByColor[color] + (diceValue === 6 ? 1 : 0),
  };

  if (diceValue === 6 && state.consecutiveSixes >= 2) {
    const nextTurnIndex = getNextTurnIndex(state, state.winnerOrder);
    return {
      nextState: {
        ...state,
        diceValue,
        diceRolled: false,
        consecutiveSixes: 0,
        turnIndex: nextTurnIndex,
        turnCount: state.turnCount + 1,
        sixesByColor,
        lastAction: {
          type: 'triple-six',
          actorColor: color,
          actorName,
          diceValue,
          message: `${actorName} rolled three 6s in a row — turn forfeited`,
          seq,
        },
      },
      legalTokenIds: [],
      autoPassed: true,
      tripleSixForfeit: true,
    };
  }

  const legalTokenIds = getLegalTokenIds(state, color, diceValue);

  if (legalTokenIds.length === 0) {
    const nextTurnIndex = getNextTurnIndex(state, state.winnerOrder);
    return {
      nextState: {
        ...state,
        diceValue,
        diceRolled: false,
        consecutiveSixes: 0,
        turnIndex: nextTurnIndex,
        turnCount: state.turnCount + 1,
        sixesByColor,
        lastAction: {
          type: 'no-move',
          actorColor: color,
          actorName,
          diceValue,
          message: `${actorName} rolled ${diceValue} with no legal move`,
          seq,
        },
      },
      legalTokenIds: [],
      autoPassed: true,
      tripleSixForfeit: false,
    };
  }

  return {
    nextState: {
      ...state,
      diceValue,
      diceRolled: true,
      consecutiveSixes: diceValue === 6 ? state.consecutiveSixes + 1 : 0,
      sixesByColor,
      lastAction: {
        type: 'roll',
        actorColor: color,
        actorName,
        diceValue,
        message: `${actorName} rolled ${diceValue}`,
        seq,
      },
    },
    legalTokenIds,
    autoPassed: false,
    tripleSixForfeit: false,
  };
}

/**
 * Consume a Royal Reroll charge in Power-Up mode to unlock an immediate fresh toss.
 */
export function applyPowerUpReroll(
  state: LudoGameState,
  actorName: string
): LudoGameState | null {
  if (state.mode !== 'powerup' || !state.diceRolled) return null;
  const color = getCurrentTurnColor(state);
  const currentCharges = state.rerollCharges?.[color] ?? 0;
  if (currentCharges <= 0) return null;

  const seq = (state.lastAction?.seq ?? 0) + 1;
  return {
    ...state,
    diceValue: null,
    diceRolled: false,
    rerollCharges: {
      ...(state.rerollCharges || { red: 0, green: 0, yellow: 0, blue: 0 }),
      [color]: currentCharges - 1,
    },
    lastAction: {
      type: 'reroll',
      actorColor: color,
      actorName,
      powerUpType: 'reroll',
      message: `${actorName} used a Royal Reroll!`,
      seq,
    },
  };
}

export interface MoveResolution {
  nextState: LudoGameState;
  fromProgress: number;
  toProgress: number;
  captured: { color: PlayerColor; tokenIds: number[] } | null;
  shieldBlocked: boolean;
  pickedPowerUp: PowerUpType | null;
  reachedHome: boolean;
  landedOnSafe: boolean;
  bonusTurn: boolean;
  matchFinished: boolean;
}

export function applyTokenMove(
  state: LudoGameState,
  tokenId: number,
  actorName: string
): MoveResolution {
  const turnColor = getCurrentTurnColor(state);
  const controlColor = getControlledColor(state, turnColor);
  const diceValue = state.diceValue ?? 1;
  const currentTokens = [...state.tokens[controlColor]];
  const fromProgress = currentTokens[tokenId];
  let toProgress = fromProgress === -1 ? 0 : fromProgress + diceValue;

  const nextTokens: Record<PlayerColor, number[]> = {
    red: [...state.tokens.red],
    green: [...state.tokens.green],
    yellow: [...state.tokens.yellow],
    blue: [...state.tokens.blue],
  };

  let nextPowerUpTiles = state.powerUpTiles ? { ...state.powerUpTiles } : undefined;
  let nextShields = state.shieldedTokens ? [...state.shieldedTokens] : undefined;
  let nextRerollCharges = state.rerollCharges ? { ...state.rerollCharges } : undefined;
  let pickedPowerUp: PowerUpType | null = null;
  let shieldBlocked = false;

  // Power-Up pickup check at initial landing square
  if (state.mode === 'powerup' && nextPowerUpTiles) {
    const initialTrackIdx = getMainTrackIndex(controlColor, toProgress);
    if (initialTrackIdx !== null) {
      const key = String(initialTrackIdx);
      const relic = nextPowerUpTiles[key];
      if (relic) {
        pickedPowerUp = relic;
        nextPowerUpTiles = respawnPowerUpTile(nextPowerUpTiles, key, relic, state.turnCount);
        if (relic === 'shield') {
          const tokenKey = `${controlColor}-${tokenId}`;
          nextShields = Array.from(new Set([...(nextShields || []), tokenKey]));
        } else if (relic === 'boost') {
          toProgress = Math.min(56, toProgress + 2);
        } else if (relic === 'reroll') {
          nextRerollCharges = {
            ...(nextRerollCharges || { red: 0, green: 0, yellow: 0, blue: 0 }),
            [turnColor]: Math.min(2, (nextRerollCharges?.[turnColor] ?? 0) + 1),
          };
        }
      }
    }
  }

  nextTokens[controlColor][tokenId] = toProgress;

  // Remove shield if token entered home safety (56)
  if (toProgress === 56 && nextShields) {
    nextShields = nextShields.filter((k) => k !== `${controlColor}-${tokenId}`);
  }

  let captured: { color: PlayerColor; tokenIds: number[] } | null = null;
  const landedTrackIdx = getMainTrackIndex(controlColor, toProgress);
  const landedOnSafe = landedTrackIdx !== null && SAFE_TRACK_INDICES.has(landedTrackIdx);

  // Check capture on non-safe shared track squares (ignoring teammates in 2v2 mode!)
  if (landedTrackIdx !== null && !landedOnSafe) {
    for (const oppColor of state.activeColors) {
      if (oppColor === controlColor) continue;
      if (areTeammates(state, controlColor, oppColor)) continue;

      const hitIds: number[] = [];
      nextTokens[oppColor].forEach((oppProg, idx) => {
        if (getMainTrackIndex(oppColor, oppProg) === landedTrackIdx) {
          const oppKey = `${oppColor}-${idx}`;
          if (state.mode === 'powerup' && nextShields && nextShields.includes(oppKey)) {
            // Shield absorbs the capture and shatters!
            nextShields = nextShields.filter((k) => k !== oppKey);
            shieldBlocked = true;
          } else {
            hitIds.push(idx);
          }
        }
      });

      if (hitIds.length > 0) {
        for (const idx of hitIds) {
          nextTokens[oppColor][idx] = -1;
        }
        captured = { color: oppColor, tokenIds: hitIds };
        break;
      }
    }
  }

  const reachedHome = toProgress === 56;
  const capturesByColor = {
    ...state.capturesByColor,
    [turnColor]: state.capturesByColor[turnColor] + (captured ? captured.tokenIds.length : 0),
  };

  // Blitz point awards (+steps moved, +15 per capture, +25 per home crown)
  let nextBlitzScores = state.blitzScores ? { ...state.blitzScores } : undefined;
  if (state.mode === 'blitz' && nextBlitzScores) {
    const stepPoints = fromProgress === -1 ? 6 : Math.max(1, toProgress - fromProgress);
    const capturePoints = captured ? captured.tokenIds.length * 15 : 0;
    const crownPoints = reachedHome ? 25 : 0;
    nextBlitzScores[turnColor] =
      (nextBlitzScores[turnColor] || 0) + stepPoints + capturePoints + crownPoints;
  }

  // Victory resolution
  const winnerOrder = [...state.winnerOrder];
  let matchFinished = false;

  if (state.mode === 'team') {
    const allyColor = getTeammateColor(controlColor);
    const ownAllHome = nextTokens[controlColor].every((p) => p === 56);
    const allyAllHome = nextTokens[allyColor].every((p) => p === 56);
    if (ownAllHome && allyAllHome) {
      if (!winnerOrder.includes(turnColor)) winnerOrder.push(turnColor);
      if (!winnerOrder.includes(allyColor)) winnerOrder.push(allyColor);
      matchFinished = true;
    }
  } else {
    const allHome = nextTokens[controlColor].every((p) => p === 56);
    if (allHome && !winnerOrder.includes(controlColor)) {
      winnerOrder.push(controlColor);
    }
    matchFinished = winnerOrder.length >= 1;
  }

  const bonusTurn = !matchFinished && (diceValue === 6 || captured !== null || reachedHome);
  const nextTurnIndex = bonusTurn ? state.turnIndex : getNextTurnIndex(state, winnerOrder);
  const seq = (state.lastAction?.seq ?? 0) + 1;

  let actionType: LastActionInfo['type'] = 'move';
  let message = `${actorName} moved ${diceValue === 6 && fromProgress === -1 ? 'out of base' : `${diceValue} steps`}`;

  if (matchFinished) {
    actionType = 'win';
    message =
      state.mode === 'team'
        ? `Team ${getTeamForColor(turnColor)} crowned all 8 pawns and won!`
        : `${actorName} crowned all tokens and won the match!`;
  } else if (captured) {
    actionType = 'capture';
    message = `${actorName} captured ${captured.color.toUpperCase()} — bonus roll!`;
  } else if (shieldBlocked) {
    actionType = 'shield-block';
    message = `${actorName} shattered an opponent's Shield!`;
  } else if (reachedHome) {
    actionType = 'home';
    message = `${actorName} crowned a token home — bonus roll!`;
  } else if (pickedPowerUp) {
    actionType = 'powerup';
    message =
      pickedPowerUp === 'shield'
        ? `${actorName} claimed a Shield relic!`
        : pickedPowerUp === 'boost'
          ? `${actorName} hit a Boost +2 relic!`
          : `${actorName} claimed a Royal Reroll charm!`;
  }

  const nextState: LudoGameState = {
    ...state,
    tokens: nextTokens,
    turnIndex: matchFinished ? state.turnIndex : nextTurnIndex,
    diceValue: null,
    diceRolled: false,
    consecutiveSixes: bonusTurn && diceValue === 6 ? state.consecutiveSixes : 0,
    winnerOrder,
    turnCount: state.turnCount + 1,
    capturesByColor,
    ...(nextPowerUpTiles ? { powerUpTiles: nextPowerUpTiles } : {}),
    ...(nextShields ? { shieldedTokens: nextShields } : {}),
    ...(nextRerollCharges ? { rerollCharges: nextRerollCharges } : {}),
    ...(nextBlitzScores ? { blitzScores: nextBlitzScores } : {}),
    lastAction: {
      type: actionType,
      actorColor: turnColor,
      actorName,
      diceValue,
      tokenId,
      capturedColor: captured?.color,
      capturedCount: captured?.tokenIds.length,
      ...(pickedPowerUp ? { powerUpType: pickedPowerUp } : {}),
      message,
      seq,
    },
  };

  return {
    nextState,
    fromProgress,
    toProgress,
    captured,
    shieldBlocked,
    pickedPowerUp,
    reachedHome,
    landedOnSafe,
    bonusTurn,
    matchFinished,
  };
}

/**
 * Conclude a 5-Minute Blitz match when the synchronized clock expires.
 */
export function finishBlitzByTime(
  state: LudoGameState,
  seats: PlayerSeat[]
): LudoGameState {
  if (state.winnerOrder.length > 0) return state;
  const scores = state.blitzScores || { red: 0, green: 0, yellow: 0, blue: 0 };
  const rankedColors = [...state.activeColors].sort((a, b) => {
    const scoreDiff = (scores[b] || 0) - (scores[a] || 0);
    if (scoreDiff !== 0) return scoreDiff;
    const homeA = (state.tokens[a] || []).filter((p) => p === 56).length;
    const homeB = (state.tokens[b] || []).filter((p) => p === 56).length;
    if (homeB !== homeA) return homeB - homeA;
    return (state.capturesByColor[b] || 0) - (state.capturesByColor[a] || 0);
  });

  const winnerColor = rankedColors[0] || state.activeColors[0];
  const winnerSeat = seats.find((s) => s.color === winnerColor);
  const seq = (state.lastAction?.seq ?? 0) + 1;

  return {
    ...state,
    diceValue: null,
    diceRolled: false,
    winnerOrder: [winnerColor],
    lastAction: {
      type: 'win',
      actorColor: winnerColor,
      actorName: winnerSeat?.name || winnerColor.toUpperCase(),
      message: `Time's up! ${winnerSeat?.name || winnerColor.toUpperCase()} wins Blitz with ${scores[winnerColor] || 0} pts!`,
      seq,
    },
  };
}

export function applyTurnTimeout(
  state: LudoGameState,
  actorName: string
): LudoGameState {
  const color = getCurrentTurnColor(state);
  const nextTurnIndex = getNextTurnIndex(state, state.winnerOrder);
  const seq = (state.lastAction?.seq ?? 0) + 1;

  return {
    ...state,
    diceValue: null,
    diceRolled: false,
    consecutiveSixes: 0,
    turnIndex: nextTurnIndex,
    turnCount: state.turnCount + 1,
    lastAction: {
      type: 'timeout',
      actorColor: color,
      actorName,
      message: `${actorName} ran out of time — turn passed`,
      seq,
    },
  };
}

export function computeStandings(
  state: LudoGameState,
  seats: PlayerSeat[]
): {
  seat: PlayerSeat;
  finishedCount: number;
  progressScore: number;
  captures: number;
  blitzPoints: number;
  teamId?: TeamId;
  rank: number;
}[] {
  const scored = seats
    .filter((s) => state.activeColors.includes(s.color))
    .map((seat) => {
      const toks = state.tokens[seat.color] || [];
      const finishedCount = toks.filter((p) => p === 56).length;
      const progressScore = toks.reduce((sum, p) => sum + Math.max(0, p + 1), 0);
      const blitzPoints = state.blitzScores?.[seat.color] ?? 0;
      const winRankIdx = state.winnerOrder.indexOf(seat.color);
      return {
        seat,
        finishedCount,
        progressScore,
        captures: state.capturesByColor[seat.color] || 0,
        blitzPoints,
        teamId: state.mode === 'team' ? getTeamForColor(seat.color) : undefined,
        winRankIdx,
      };
    });

  scored.sort((a, b) => {
    if (a.winRankIdx !== -1 && b.winRankIdx !== -1) return a.winRankIdx - b.winRankIdx;
    if (a.winRankIdx !== -1) return -1;
    if (b.winRankIdx !== -1) return 1;
    if (state.mode === 'blitz' && b.blitzPoints !== a.blitzPoints) {
      return b.blitzPoints - a.blitzPoints;
    }
    if (b.finishedCount !== a.finishedCount) return b.finishedCount - a.finishedCount;
    return b.progressScore - a.progressScore;
  });

  return scored.map((entry, idx) => {
    // Both winning partners share Rank #1 in 2v2 Team-Up mode!
    const isCoWinner = state.mode === 'team' && entry.winRankIdx !== -1;
    return {
      seat: entry.seat,
      finishedCount: entry.finishedCount,
      progressScore: entry.progressScore,
      captures: entry.captures,
      blitzPoints: entry.blitzPoints,
      teamId: entry.teamId,
      rank: isCoWinner ? 1 : idx + 1,
    };
  });
}

export function chooseBotMove(
  state: LudoGameState,
  turnColor: PlayerColor,
  diceValue: number,
  difficulty: BotDifficulty = 'tactical'
): number {
  const controlColor = getControlledColor(state, turnColor);
  const legal = getLegalTokenIds(state, turnColor, diceValue);
  if (legal.length === 0) return -1;
  if (legal.length === 1) return legal[0];

  if (difficulty === 'casual' && Math.random() < 0.35) {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  let bestId = legal[0];
  let bestScore = -Infinity;

  for (const tokenId of legal) {
    const from = state.tokens[controlColor][tokenId];
    const to = from === -1 ? 0 : from + diceValue;
    let score = 0;

    if (to === 56) score += 165;
    if (from <= 50 && to >= 51 && to < 56) score += 95;
    if (from === -1 && to === 0) score += 78;

    const toTrack = getMainTrackIndex(controlColor, to);
    const fromTrack = getMainTrackIndex(controlColor, from);

    // Value grabbing power-up relics
    if (state.mode === 'powerup' && toTrack !== null && state.powerUpTiles?.[String(toTrack)]) {
      score += 82;
    }

    if (toTrack !== null && !SAFE_TRACK_INDICES.has(toTrack)) {
      let capturesOpponent = false;
      for (const opp of state.activeColors) {
        if (opp === controlColor || areTeammates(state, controlColor, opp)) continue;
        if (state.tokens[opp].some((p) => getMainTrackIndex(opp, p) === toTrack)) {
          capturesOpponent = true;
          break;
        }
      }
      if (capturesOpponent) score += state.mode === 'blitz' ? 175 : 145;
    }

    if (toTrack !== null && SAFE_TRACK_INDICES.has(toTrack)) {
      score += 55;
    }
    if (fromTrack !== null && SAFE_TRACK_INDICES.has(fromTrack)) {
      score -= 18;
    }

    const countThreats = (trackIdx: number | null): number => {
      if (trackIdx === null || SAFE_TRACK_INDICES.has(trackIdx)) return 0;
      let threats = 0;
      for (const opp of state.activeColors) {
        if (opp === controlColor || areTeammates(state, controlColor, opp)) continue;
        for (const p of state.tokens[opp]) {
          const oppTrack = getMainTrackIndex(opp, p);
          if (oppTrack === null) continue;
          const dist = (trackIdx - oppTrack + 52) % 52;
          if (dist >= 1 && dist <= 6) threats++;
        }
      }
      return threats;
    };

    const isShielded = state.shieldedTokens?.includes(`${controlColor}-${tokenId}`) ?? false;
    const threatsBefore = isShielded ? 0 : countThreats(fromTrack);
    const threatsAfter = isShielded ? 0 : countThreats(toTrack);
    score += threatsBefore * 28;
    score -= threatsAfter * 22;
    score += to * 0.65;
    score += Math.random() * 4;

    if (score > bestScore) {
      bestScore = score;
      bestId = tokenId;
    }
  }

  return bestId;
}

export interface LegalMovePreview {
  tokenId: number;
  controlColor: PlayerColor;
  fromProgress: number;
  toProgress: number;
  targetCoord: [number, number];
  isDeploy: boolean;
  isHomeFinish: boolean;
  isSafeStar: boolean;
  capturesColor: PlayerColor | null;
  powerUpType: PowerUpType | null;
  label: string;
}

export function describeLegalMove(
  state: LudoGameState,
  turnColor: PlayerColor,
  tokenId: number,
  diceValue: number
): LegalMovePreview {
  const controlColor = getControlledColor(state, turnColor);
  const fromProgress = state.tokens[controlColor][tokenId];
  const isDeploy = fromProgress === -1;
  const toProgress = isDeploy ? 0 : fromProgress + diceValue;
  const targetCoord = getTokenGridCoord(controlColor, tokenId, toProgress);
  const trackIdx = getMainTrackIndex(controlColor, toProgress);
  const isSafeStar = trackIdx !== null && SAFE_TRACK_INDICES.has(trackIdx);
  const isHomeFinish = toProgress === 56;
  const powerUpType =
    state.mode === 'powerup' && trackIdx !== null
      ? state.powerUpTiles?.[String(trackIdx)] ?? null
      : null;

  let capturesColor: PlayerColor | null = null;
  if (trackIdx !== null && !isSafeStar) {
    for (const opp of state.activeColors) {
      if (opp === controlColor || areTeammates(state, controlColor, opp)) continue;
      if (state.tokens[opp].some((p) => getMainTrackIndex(opp, p) === trackIdx)) {
        capturesColor = opp;
        break;
      }
    }
  }

  let label = `Token #${tokenId + 1}`;
  if (isHomeFinish) label = `Crown #${tokenId + 1} Home`;
  else if (capturesColor) label = `Capture with #${tokenId + 1}`;
  else if (powerUpType === 'shield') label = `Shield #${tokenId + 1}`;
  else if (powerUpType === 'boost') label = `Boost +2 #${tokenId + 1}`;
  else if (powerUpType === 'reroll') label = `Reroll #${tokenId + 1}`;
  else if (isDeploy) label = `Deploy #${tokenId + 1}`;
  else if (isSafeStar) label = `Safe Star #${tokenId + 1}`;
  else if (toProgress >= 51) label = `Home Lane #${tokenId + 1}`;

  return {
    tokenId,
    controlColor,
    fromProgress,
    toProgress,
    targetCoord,
    isDeploy,
    isHomeFinish,
    isSafeStar,
    capturesColor,
    powerUpType,
    label,
  };
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
