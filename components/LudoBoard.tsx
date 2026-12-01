'use client';

import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, Swords } from 'lucide-react';
import { BoardTheme, PlayerColor } from '@/lib/themes';
import { PAWN_SKINS, PawnSkin } from '@/lib/cosmetics';
import {
  ALL_COLORS,
  HOME_STRETCH_COORDS,
  LegalMovePreview,
  LudoGameState,
  MAIN_TRACK,
  PlayerSeat,
  STAR_ONLY_INDICES,
  START_TRACK_INDEX,
  YARD_TOKEN_COORDS,
  getControlledColor,
  getCurrentTurnColor,
  getTeamForColor,
  getTokenGridCoord,
} from '@/lib/ludo-engine';

export interface AnimatingTokenState {
  color: PlayerColor;
  tokenId: number;
  progress: number;
  hopTick: number;
}

export interface CaptureBurst {
  row: number;
  col: number;
  color: PlayerColor;
  id: number;
}

export interface BoardCallout {
  id: number;
  text: string;
  accent?: 'brass' | 'capture' | 'home';
}

interface LudoBoardProps {
  gameState: LudoGameState;
  seats: PlayerSeat[];
  theme: BoardTheme;
  pawnSkin?: PawnSkin;
  legalTokenIds: number[];
  movePreviews: LegalMovePreview[];
  hoveredTokenId: number | null;
  canSelectToken: boolean;
  animatingToken: AnimatingTokenState | null;
  captureBurst: CaptureBurst | null;
  boardCallout: BoardCallout | null;
  turnTimeRemainingMs?: number | null;
  turnTimeTotalMs?: number;
  onHoverToken: (tokenId: number | null) => void;
  onSelectToken: (tokenId: number) => void;
}

function getYardBounds(color: PlayerColor): { r: number; c: number } {
  switch (color) {
    case 'red':
      return { r: 0, c: 0 };
    case 'green':
      return { r: 0, c: 9 };
    case 'yellow':
      return { r: 9, c: 9 };
    case 'blue':
      return { r: 9, c: 0 };
  }
}

// Entry arrows leading into each house's colored home stretch
const HOME_ENTRY_ARROWS: { color: PlayerColor; cx: number; cy: number; rotation: number }[] = [
  { color: 'red', cx: 50, cy: 750, rotation: 0 },
  { color: 'green', cx: 750, cy: 50, rotation: 90 },
  { color: 'yellow', cx: 1450, cy: 750, rotation: 180 },
  { color: 'blue', cx: 750, cy: 1450, rotation: 270 },
];

function getPawnBodyPath(motif: PawnSkin['motif']): string {
  switch (motif) {
    case 'diamond':
      return 'M22 3 L35 17 L29 38 C28.5 41 25.5 42.5 22 42.5 C18.5 42.5 15.5 41 15 38 L9 17 Z';
    case 'shield':
      return 'M11 6 L33 6 L34 22 C34 31 28 38 22 42.5 C16 38 10 31 10 22 Z';
    case 'lotus':
      return 'M22 3 C16 7 9 11 9 19 C9 26 14 30 11 38 C10.3 40.5 13 42.5 22 42.5 C31 42.5 33.7 40.5 33 38 C30 30 35 26 35 19 C35 11 28 7 22 3 Z';
    case 'star':
      return 'M22 3 L27 11 L36 14 L32 23 L33 38 C33 40.5 30 42.5 22 42.5 C14 42.5 11 40.5 11 38 L12 23 L8 14 L17 11 Z';
    default:
      return 'M22 4 C13.5 4 9 11 9 18 C9 25 14 29 11 38 C10.3 40.5 13 42.5 22 42.5 C31 42.5 33.7 40.5 33 38 C30 29 35 25 35 18 C35 11 30.5 4 22 4 Z';
  }
}

export const LudoBoard: React.FC<LudoBoardProps> = ({
  gameState,
  seats,
  theme,
  pawnSkin = PAWN_SKINS['classic-crown'],
  legalTokenIds,
  movePreviews,
  hoveredTokenId,
  canSelectToken,
  animatingToken,
  captureBurst,
  boardCallout,
  turnTimeRemainingMs = null,
  turnTimeTotalMs = 15000,
  onHoverToken,
  onSelectToken,
}) => {
  const turnColor = getCurrentTurnColor(gameState);
  const controlledColor = getControlledColor(gameState, turnColor);
  const shieldedSet = useMemo(
    () => new Set(gameState.shieldedTokens || []),
    [gameState.shieldedTokens]
  );

  const seatByColor = useMemo(() => {
    const map: Partial<Record<PlayerColor, PlayerSeat>> = {};
    seats.forEach((s) => {
      map[s.color] = s;
    });
    return map;
  }, [seats]);

  // Visible destination markers
  const visiblePreviews = useMemo(() => {
    if (!canSelectToken || movePreviews.length === 0) return [];
    if (hoveredTokenId !== null) {
      const match = movePreviews.find((p) => p.tokenId === hoveredTokenId);
      return match ? [match] : movePreviews;
    }
    return movePreviews;
  }, [canSelectToken, hoveredTokenId, movePreviews]);

  // Flatten all tokens with their current (possibly animating) grid coordinate and stacking offsets
  const renderedTokens = useMemo(() => {
    interface RawToken {
      key: string;
      color: PlayerColor;
      tokenId: number;
      progress: number;
      row: number;
      col: number;
      isMovable: boolean;
      isHovered: boolean;
      isHopping: boolean;
      isShielded: boolean;
    }

    const list: RawToken[] = [];
    for (const color of gameState.activeColors) {
      const progresses = gameState.tokens[color] || [];
      progresses.forEach((baseProgress, tokenId) => {
        const isAnimatingThis =
          animatingToken !== null &&
          animatingToken.color === color &&
          animatingToken.tokenId === tokenId;
        const progress = isAnimatingThis ? animatingToken.progress : baseProgress;
        const [row, col] = getTokenGridCoord(color, tokenId, progress);
        const isMovable =
          canSelectToken && color === controlledColor && legalTokenIds.includes(tokenId);
        const tokenKey = `${color}-${tokenId}`;
        list.push({
          key: tokenKey,
          color,
          tokenId,
          progress,
          row,
          col,
          isMovable,
          isHovered: isMovable && hoveredTokenId === tokenId,
          isHopping: isAnimatingThis,
          isShielded: shieldedSet.has(tokenKey),
        });
      });
    }

    const cellGroups = new Map<string, RawToken[]>();
    list.forEach((t) => {
      const cellKey = `${t.row.toFixed(1)},${t.col.toFixed(1)}`;
      const arr = cellGroups.get(cellKey) || [];
      arr.push(t);
      cellGroups.set(cellKey, arr);
    });

    const stackOffsets: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [
        [-0.18, -0.07],
        [0.18, 0.07],
      ],
      3: [
        [-0.19, -0.15],
        [0.19, -0.15],
        [0, 0.17],
      ],
      4: [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ],
    };

    return list.map((t) => {
      const cellKey = `${t.row.toFixed(1)},${t.col.toFixed(1)}`;
      const group = cellGroups.get(cellKey) || [t];
      const idx = group.indexOf(t);
      const offsets = stackOffsets[Math.min(group.length, 4)] || stackOffsets[4];
      const [dx, dy] = t.progress === -1 ? [0, 0] : offsets[idx % offsets.length];
      return {
        ...t,
        dx,
        dy,
        stackCount: group.length,
      };
    });
  }, [
    gameState,
    animatingToken,
    canSelectToken,
    controlledColor,
    legalTokenIds,
    hoveredTokenId,
    shieldedSet,
  ]);

  const pawnBodyPath = getPawnBodyPath(pawnSkin.motif);

  return (
    <div
      className="relative w-full aspect-square min-w-[240px] max-w-[min(94vw,calc(100dvh-316px),520px)] sm:max-w-[min(90vw,calc(100dvh-280px),580px)] lg:max-w-[min(78vh,660px)] mx-auto rounded-[20px] sm:rounded-[28px] p-1.5 sm:p-3.5 select-none"
      style={{
        background: `linear-gradient(145deg, ${theme.boardFrame}, #160E0A)`,
        border: `2.5px solid ${theme.boardFrameBorder}`,
        boxShadow:
          '0 28px 64px rgba(0,0,0,0.68), 0 0 0 1px rgba(255,255,255,0.06), inset 0 2px 3px rgba(255,255,255,0.16)',
      }}
    >
      {/* Ornate corner brass rivets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full shadow-inner"
        style={{ backgroundColor: theme.boardFrameBorder }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full shadow-inner"
        style={{ backgroundColor: theme.boardFrameBorder }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 rounded-full shadow-inner"
        style={{ backgroundColor: theme.boardFrameBorder }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full shadow-inner"
        style={{ backgroundColor: theme.boardFrameBorder }}
      />

      {/* Inner 15x15 Board Surface */}
      <div
        className="relative w-full h-full rounded-[15px] overflow-hidden"
        style={{
          backgroundColor: theme.boardSurface,
          boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.22)',
        }}
      >
        <svg
          viewBox="0 0 1500 1500"
          className="w-full h-full block"
          role="img"
          aria-label="Loodu Royale 15 by 15 game board"
        >
          <defs>
            <radialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={theme.accentPrimary} stopOpacity="0.35" />
              <stop offset="100%" stopColor={theme.accentPrimary} stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="1500" height="1500" fill={theme.tileBg} />

          {/* 52 Main Track Tiles + Royal Power-Up Relics */}
          {MAIN_TRACK.map(([r, c], idx) => {
            const isStartRed = idx === START_TRACK_INDEX.red;
            const isStartGreen = idx === START_TRACK_INDEX.green;
            const isStartYellow = idx === START_TRACK_INDEX.yellow;
            const isStartBlue = idx === START_TRACK_INDEX.blue;
            const isStarOnly = STAR_ONLY_INDICES.has(idx);
            const powerUp =
              gameState.mode === 'powerup' ? gameState.powerUpTiles?.[String(idx)] : undefined;

            let fill = idx % 2 === 0 ? theme.tileBg : theme.tileAltBg;
            let starFill = theme.safeStarColor;
            if (isStartRed) {
              fill = theme.houses.red.base;
              starFill = '#FFFFFF';
            } else if (isStartGreen) {
              fill = theme.houses.green.base;
              starFill = '#FFFFFF';
            } else if (isStartYellow) {
              fill = theme.houses.yellow.base;
              starFill = '#1A120E';
            } else if (isStartBlue) {
              fill = theme.houses.blue.base;
              starFill = '#FFFFFF';
            } else if (isStarOnly) {
              fill = theme.safeTileBg;
            }

            const cx = c * 100 + 50;
            const cy = r * 100 + 50;

            return (
              <g key={`track-${idx}`}>
                <rect
                  x={c * 100}
                  y={r * 100}
                  width="100"
                  height="100"
                  fill={fill}
                  stroke={theme.tileBorder}
                  strokeWidth="2.5"
                />
                {(isStarOnly || isStartRed || isStartGreen || isStartYellow || isStartBlue) && (
                  <path
                    d={`M ${cx} ${cy - 30} L ${cx + 9} ${cy - 9} L ${cx + 30} ${cy - 9} L ${cx + 13} ${cy + 5} L ${cx + 19} ${cy + 27} L ${cx} ${cy + 14} L ${cx - 19} ${cy + 27} L ${cx - 13} ${cy + 5} L ${cx - 30} ${cy - 9} L ${cx - 9} ${cy - 9} Z`}
                    fill={starFill}
                    fillOpacity={isStarOnly ? 0.88 : 0.94}
                  />
                )}
                {powerUp && (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="34"
                      fill={
                        powerUp === 'shield'
                          ? '#0F5132'
                          : powerUp === 'boost'
                            ? '#92400E'
                            : '#1E3A8A'
                      }
                      stroke="#F5D782"
                      strokeWidth="4"
                    />
                    <text
                      x={cx}
                      y={cy + 10}
                      textAnchor="middle"
                      fill="#FFFDF8"
                      fontSize="28"
                      fontWeight="900"
                      fontFamily="var(--font-mono), monospace"
                    >
                      {powerUp === 'shield' ? '⛨' : powerUp === 'boost' ? '+2' : '↻'}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Subtle Directional Arrows Guiding into Each Colored Home Lane */}
          {HOME_ENTRY_ARROWS.map(({ color, cx, cy, rotation }) => (
            <g key={`arrow-${color}`} transform={`translate(${cx}, ${cy}) rotate(${rotation})`}>
              <path
                d="M -20 0 L 14 0 M 4 -11 L 16 0 L 4 11"
                stroke={theme.houses[color].base}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                opacity="0.8"
              />
            </g>
          ))}

          {/* 4 Colored Home Stretch Columns */}
          {ALL_COLORS.map((color) =>
            HOME_STRETCH_COORDS[color].map(([r, c], idx) => (
              <g key={`home-${color}-${idx}`}>
                <rect
                  x={c * 100}
                  y={r * 100}
                  width="100"
                  height="100"
                  fill={theme.houses[color].base}
                  fillOpacity={0.9}
                  stroke={theme.tileBorder}
                  strokeWidth="2.5"
                />
                <circle
                  cx={c * 100 + 50}
                  cy={r * 100 + 50}
                  r="11"
                  fill={theme.houses[color].light}
                  fillOpacity="0.52"
                />
              </g>
            ))
          )}

          {/* 4 Corner Home Yards */}
          {ALL_COLORS.map((color) => {
            const { r, c } = getYardBounds(color);
            const house = theme.houses[color];
            const isActiveHouse = gameState.activeColors.includes(color);
            const isCurrentTurn = turnColor === color;
            const seat = seatByColor[color];
            const x = c * 100;
            const y = r * 100;
            const slotCoords = YARD_TOKEN_COORDS[color];
            const totalTokens = gameState.mode === 'rush' ? 2 : 4;
            const homeCount = (gameState.tokens[color] || []).filter((p) => p === 56).length;
            const teamTag = gameState.mode === 'team' ? `T${getTeamForColor(color)}` : null;
            const blitzPts =
              gameState.mode === 'blitz' ? gameState.blitzScores?.[color] ?? 0 : null;

            return (
              <g key={`yard-${color}`} opacity={isActiveHouse ? 1 : 0.36}>
                <rect
                  x={x}
                  y={y}
                  width="600"
                  height="600"
                  fill={house.base}
                  stroke={theme.boardFrameBorder}
                  strokeWidth={isCurrentTurn ? '9' : '3'}
                />
                <rect
                  x={x + 14}
                  y={y + 14}
                  width="572"
                  height="572"
                  rx="28"
                  fill="none"
                  stroke={isCurrentTurn ? theme.accentPrimary : 'rgba(255,255,255,0.22)'}
                  strokeWidth={isCurrentTurn ? '12' : '4'}
                  strokeOpacity={isCurrentTurn ? '0.96' : '0.45'}
                />
                <rect
                  x={x + 76}
                  y={y + 76}
                  width="448"
                  height="448"
                  rx="44"
                  fill={theme.tileBg}
                  stroke={house.dark}
                  strokeWidth="4.5"
                />
                {slotCoords.map(([sr, sc], idx) => (
                  <g key={`nest-${color}-${idx}`} opacity={idx < totalTokens ? 1 : 0.24}>
                    <circle
                      cx={sc * 100 + 50}
                      cy={sr * 100 + 50}
                      r="48"
                      fill={house.tint}
                      stroke={house.base}
                      strokeWidth="5"
                    />
                    <circle
                      cx={sc * 100 + 50}
                      cy={sr * 100 + 50}
                      r="17"
                      fill={house.base}
                      fillOpacity="0.22"
                    />
                  </g>
                ))}

                {/* Player Avatar Medallion, Nameplate, Mode Readout & Online 15s Timer */}
                {seat && (() => {
                  const barY = r === 0 ? y + 16 : y + 528;
                  const barCenterY = barY + 28;
                  const avatarCx = x + 58;
                  const showTimer = isCurrentTurn && turnTimeRemainingMs !== null;
                  const clampedMs = showTimer ? Math.max(0, turnTimeRemainingMs) : 0;
                  const timerRatio = showTimer
                    ? Math.min(1, clampedMs / Math.max(1, turnTimeTotalMs))
                    : 0;
                  const timerSeconds = showTimer ? Math.ceil(clampedMs / 1000) : 0;
                  const isUrgent = showTimer && timerSeconds <= 3;
                  const isWarning = showTimer && timerSeconds <= 5 && !isUrgent;
                  const timerStrokeColor = isUrgent
                    ? '#EF4444'
                    : isWarning
                      ? '#F59E0B'
                      : theme.accentPrimary;
                  const ringRadius = 29;
                  const ringCircumference = 2 * Math.PI * ringRadius;
                  const ringDashOffset = ringCircumference * (1 - timerRatio);

                  return (
                    <g>
                      <rect
                        x={x + 60}
                        y={barY + 2}
                        width="512"
                        height="52"
                        rx="16"
                        fill={isCurrentTurn ? 'rgba(20, 13, 9, 0.92)' : 'rgba(18, 12, 9, 0.76)'}
                        stroke={
                          showTimer
                            ? timerStrokeColor
                            : isCurrentTurn
                              ? theme.accentPrimary
                              : 'rgba(255,255,255,0.14)'
                        }
                        strokeWidth={isCurrentTurn ? '3.5' : '2'}
                      />

                      <circle
                        cx={avatarCx}
                        cy={barCenterY}
                        r="25"
                        fill={house.dark}
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth="2.5"
                      />
                      <circle cx={avatarCx} cy={barCenterY} r="20" fill={house.base} />
                      <text
                        x={avatarCx}
                        y={barCenterY + 8}
                        textAnchor="middle"
                        fill={house.text}
                        fontSize="24"
                        fontWeight="800"
                        fontFamily="var(--font-sans), sans-serif"
                      >
                        {teamTag || house.symbol}
                      </text>

                      {showTimer && (
                        <g>
                          <circle
                            cx={avatarCx}
                            cy={barCenterY}
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(18, 12, 9, 0.86)"
                            strokeWidth="8"
                          />
                          <circle
                            cx={avatarCx}
                            cy={barCenterY}
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(255, 255, 255, 0.16)"
                            strokeWidth="5.5"
                          />
                          <circle
                            cx={avatarCx}
                            cy={barCenterY}
                            r={ringRadius}
                            fill="none"
                            stroke={timerStrokeColor}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringDashOffset}
                            transform={`rotate(-90 ${avatarCx} ${barCenterY})`}
                          />
                        </g>
                      )}

                      <text
                        x={x + 98}
                        y={barCenterY + 9}
                        textAnchor="start"
                        fill="#F7F0E3"
                        fontSize="25"
                        fontWeight="700"
                        fontFamily="var(--font-sans), sans-serif"
                      >
                        {seat.name.slice(0, showTimer || blitzPts !== null ? 9 : 12)}
                      </text>

                      {showTimer ? (
                        <g>
                          <rect
                            x={x + 354}
                            y={barY + 9}
                            width="90"
                            height="38"
                            rx="12"
                            fill={
                              isUrgent
                                ? 'rgba(185, 28, 28, 0.92)'
                                : isWarning
                                  ? 'rgba(180, 83, 9, 0.88)'
                                  : 'rgba(200, 155, 60, 0.24)'
                            }
                            stroke={timerStrokeColor}
                            strokeWidth="2.5"
                          />
                          <text
                            x={x + 399}
                            y={barCenterY + 9}
                            textAnchor="middle"
                            fill={isUrgent || isWarning ? '#FFFDF8' : '#F7E7C4'}
                            fontSize="24"
                            fontWeight="800"
                            fontFamily="var(--font-mono), monospace"
                          >
                            {timerSeconds}s
                          </text>
                        </g>
                      ) : blitzPts !== null ? (
                        <g>
                          <rect
                            x={x + 344}
                            y={barY + 9}
                            width="102"
                            height="38"
                            rx="12"
                            fill="rgba(200, 155, 60, 0.22)"
                            stroke={theme.accentPrimary}
                            strokeWidth="2"
                          />
                          <text
                            x={x + 395}
                            y={barCenterY + 9}
                            textAnchor="middle"
                            fill="#F7E7C4"
                            fontSize="22"
                            fontWeight="800"
                            fontFamily="var(--font-mono), monospace"
                          >
                            {blitzPts}p
                          </text>
                        </g>
                      ) : null}

                      {/* Mini Home Completion Crown Pips */}
                      {Array.from({ length: totalTokens }).map((_, pIdx) => (
                        <circle
                          key={`pip-${color}-${pIdx}`}
                          cx={x + 548 - pIdx * 24}
                          cy={barCenterY}
                          r="8.5"
                          fill={pIdx < homeCount ? theme.accentPrimary : 'rgba(255,255,255,0.22)'}
                        />
                      ))}
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* Center 3x3 Crown Home Finish Zone */}
          <g>
            <rect
              x="600"
              y="600"
              width="300"
              height="300"
              fill={theme.boardFrame}
              stroke={theme.boardFrameBorder}
              strokeWidth="4"
            />
            <polygon
              points="600,600 750,750 600,900"
              fill={theme.houses.red.base}
              stroke={theme.boardFrameBorder}
              strokeWidth="3.5"
            />
            <polygon
              points="600,600 900,600 750,750"
              fill={theme.houses.green.base}
              stroke={theme.boardFrameBorder}
              strokeWidth="3.5"
            />
            <polygon
              points="900,600 900,900 750,750"
              fill={theme.houses.yellow.base}
              stroke={theme.boardFrameBorder}
              strokeWidth="3.5"
            />
            <polygon
              points="600,900 900,900 750,750"
              fill={theme.houses.blue.base}
              stroke={theme.boardFrameBorder}
              strokeWidth="3.5"
            />
            <circle cx="750" cy="750" r="88" fill="url(#centerGlow)" />
            <circle
              cx="750"
              cy="750"
              r="54"
              fill={theme.boardFrame}
              stroke={theme.boardFrameBorder}
              strokeWidth="5.5"
            />
            <path
              d="M725 765 L733 735 L746 749 L750 730 L754 749 L767 735 L775 765 Z"
              fill={theme.accentPrimary}
            />
          </g>
        </svg>

        {/* Destination Target Previews */}
        <div className="absolute inset-0 pointer-events-none z-25">
          {visiblePreviews.map((preview) => {
            const [tr, tc] = preview.targetCoord;
            const leftPct = ((tc + 0.5) / 15) * 100;
            const topPct = ((tr + 0.5) / 15) * 100;
            const isCapture = !!preview.capturesColor;
            const isFocused = hoveredTokenId === preview.tokenId;

            return (
              <motion.button
                key={`target-${preview.tokenId}`}
                type="button"
                onClick={() => onSelectToken(preview.tokenId)}
                onMouseEnter={() => onHoverToken(preview.tokenId)}
                onMouseLeave={() => onHoverToken(null)}
                aria-label={`Move to ${preview.label}`}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{
                  scale: isFocused ? [1.05, 1.18, 1.05] : [0.95, 1.06, 0.95],
                  opacity: isFocused ? 1 : 0.88,
                }}
                transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 w-[6.8%] h-[6.8%] rounded-full flex items-center justify-center"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  backgroundColor: isCapture
                    ? 'rgba(220, 38, 38, 0.28)'
                    : `${theme.accentPrimary}2E`,
                  border: `2.5px dashed ${isCapture ? '#EF4444' : theme.accentPrimary}`,
                  boxShadow: isCapture
                    ? '0 0 14px rgba(239,68,68,0.65)'
                    : `0 0 12px ${theme.accentPrimary}77`,
                }}
              >
                {isCapture ? (
                  <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-100 drop-shadow" />
                ) : (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: theme.accentPrimary }}
                  />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Capture Impact Burst Overlay */}
        <AnimatePresence>
          {captureBurst && (
            <motion.div
              key={captureBurst.id}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 2.5, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="pointer-events-none absolute z-35 rounded-full border-4"
              style={{
                left: `${((captureBurst.col + 0.5) / 15) * 100}%`,
                top: `${((captureBurst.row + 0.5) / 15) * 100}%`,
                width: '10%',
                height: '10%',
                marginLeft: '-5%',
                marginTop: '-5%',
                borderColor: theme.accentPrimary,
                backgroundColor: `${theme.houses[captureBurst.color].base}66`,
              }}
            />
          )}
        </AnimatePresence>

        {/* Interactive Sculpted 3D-Style Pawns Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {renderedTokens.map((token) => {
            const house = theme.houses[token.color];
            const leftPct = ((token.col + 0.5 + token.dx) / 15) * 100;
            const topPct = ((token.row + 0.5 + token.dy) / 15) * 100;
            const scaleFactor = token.stackCount > 1 && token.progress !== -1 ? 0.84 : 1;

            return (
              <motion.div
                key={token.key}
                initial={false}
                animate={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  y: token.isHopping ? -12 : token.isHovered ? -5 : 0,
                  scale: token.isHopping
                    ? 1.22
                    : token.isHovered
                      ? 1.22
                      : token.isMovable
                        ? 1.14
                        : scaleFactor,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 460,
                  damping: 26,
                  mass: 0.55,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  zIndex: token.isHopping ? 45 : token.isHovered ? 42 : token.isMovable ? 36 : 20,
                  width: '7.8%',
                  height: '7.8%',
                }}
              >
                <button
                  type="button"
                  disabled={!token.isMovable}
                  onMouseEnter={() => token.isMovable && onHoverToken(token.tokenId)}
                  onMouseLeave={() => onHoverToken(null)}
                  onClick={() => token.isMovable && onSelectToken(token.tokenId)}
                  aria-label={`${house.name} token ${token.tokenId + 1}${token.isShielded ? ' (shielded)' : ''}${token.isMovable ? ' — tap to move' : ''}`}
                  className={`relative w-full h-full flex items-center justify-center rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    token.isMovable
                      ? 'pointer-events-auto cursor-pointer'
                      : 'pointer-events-none cursor-default'
                  }`}
                >
                  {token.isMovable && (
                    <span
                      className="absolute -inset-3.5 min-w-[44px] min-h-[44px] rounded-full"
                      aria-hidden="true"
                    />
                  )}

                  {/* Shielded Pawn Protection Aura */}
                  {token.isShielded && (
                    <span
                      aria-hidden="true"
                      className="absolute -inset-1 rounded-full border-2"
                      style={{
                        borderColor: '#34D399',
                        boxShadow: '0 0 12px rgba(52, 211, 153, 0.8)',
                      }}
                    />
                  )}

                  {/* Pulsing Antique Brass Halo on Movable Tokens */}
                  {token.isMovable && (
                    <motion.span
                      animate={{ scale: [1, 1.52, 1], opacity: [0.95, 0.25, 0.95] }}
                      transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute -inset-1.5 rounded-full border-[2.5px]"
                      style={{
                        borderColor: theme.accentPrimary,
                        boxShadow: `0 0 16px ${theme.accentPrimary}`,
                      }}
                    />
                  )}

                  {/* Sculpted Skinned Royal Pawn SVG */}
                  <svg
                    viewBox="0 0 44 48"
                    className="w-full h-full drop-shadow-[0_4px_4px_rgba(0,0,0,0.58)]"
                    aria-hidden="true"
                  >
                    <ellipse cx="22" cy="43" rx="14" ry="4" fill="rgba(0,0,0,0.34)" />
                    <path
                      d={pawnBodyPath}
                      fill={house.dark}
                      stroke={pawnSkin.rimStroke}
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                    />
                    <circle cx="22" cy="18" r="10.8" fill={house.base} />
                    <ellipse
                      cx="22"
                      cy="35.5"
                      rx="9.5"
                      ry="3.2"
                      fill={house.base}
                      stroke={pawnSkin.collarColor}
                      strokeWidth="1.4"
                      strokeOpacity="0.92"
                    />
                    <ellipse
                      cx="18.2"
                      cy="13.8"
                      rx="4.2"
                      ry="2.6"
                      transform="rotate(-24 18.2 13.8)"
                      fill={house.light}
                      fillOpacity="0.78"
                    />
                    <text
                      x="22"
                      y="22"
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="800"
                      fill={house.text}
                    >
                      {token.progress === 56
                        ? '♛'
                        : token.isMovable
                          ? String(token.tokenId + 1)
                          : pawnSkin.motif === 'diamond'
                            ? '♦'
                            : pawnSkin.motif === 'lotus'
                              ? '❀'
                              : pawnSkin.motif === 'shield'
                                ? '⛨'
                                : pawnSkin.motif === 'star'
                                  ? '★'
                                  : house.symbol}
                    </text>
                  </svg>
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Transient On-Board Callout Banner */}
        <AnimatePresence>
          {boardCallout && (
            <motion.div
              key={boardCallout.id}
              initial={{ opacity: 0, y: 12, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.92 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 px-4 py-2 rounded-2xl border shadow-2xl font-display text-sm sm:text-base font-bold tracking-wide whitespace-nowrap"
              style={{
                backgroundColor:
                  boardCallout.accent === 'capture' ? '#7F1D1D' : theme.boardFrame,
                borderColor:
                  boardCallout.accent === 'capture' ? '#FCA5A5' : theme.accentPrimary,
                color: '#FFFDF8',
              }}
            >
              {boardCallout.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Finished Crown Counter Badge */}
        {gameState.winnerOrder.length > 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-40">
            <div
              className="px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold shadow-lg"
              style={{
                backgroundColor: theme.boardFrame,
                border: `1.5px solid ${theme.accentPrimary}`,
                color: theme.accentPrimary,
              }}
            >
              <Crown className="w-4 h-4" />
              <span>Match Complete</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
