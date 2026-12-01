'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Crown, RotateCcw, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { BoardTheme, PlayerColor } from '@/lib/themes';
import { LegalMovePreview } from '@/lib/ludo-engine';
import { DICE_SKINS, DiceSkin } from '@/lib/cosmetics';
import type { AvatarSelectionId } from '@/lib/avatars';
import { PlayerAvatar } from './PlayerAvatar';

interface DiceTrayProps {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  activePlayerName: string;
  activeAvatarId?: AvatarSelectionId;
  activeAvatarUrl?: string;
  isMyTurn: boolean;
  isPassAndPlay?: boolean;
  waitingForTokenChoice: boolean;
  movePreviews: LegalMovePreview[];
  theme: BoardTheme;
  diceSkin?: DiceSkin;
  rerollCharges?: number;
  canUseReroll?: boolean;
  onUseReroll?: () => void;
  onRoll: () => void;
  onHoverToken: (tokenId: number | null) => void;
  onSelectToken: (tokenId: number) => void;
}

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

// Cube face size = 56px, half depth = 28px
const CUBE_HALF = 28;

// Exact 3D cube faces (opposite sides sum to 7)
const DIE_FACES: { face: number; transform: string }[] = [
  { face: 1, transform: `rotateY(0deg) translateZ(${CUBE_HALF}px)` },
  { face: 6, transform: `rotateY(180deg) translateZ(${CUBE_HALF}px)` },
  { face: 2, transform: `rotateY(90deg) translateZ(${CUBE_HALF}px)` },
  { face: 5, transform: `rotateY(-90deg) translateZ(${CUBE_HALF}px)` },
  { face: 3, transform: `rotateX(90deg) translateZ(${CUBE_HALF}px)` },
  { face: 4, transform: `rotateX(-90deg) translateZ(${CUBE_HALF}px)` },
];

// Inverse parent cube rotation to bring each face squarely forward (+Z)
const SETTLE_ROTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

const CORE_PLANES = ['rotateY(0deg)', 'rotateY(90deg)', 'rotateX(90deg)'];

const DieFaceSvg: React.FC<{ face: number; skin: DiceSkin }> = ({ face, skin }) => {
  const pips = PIP_LAYOUTS[face] || PIP_LAYOUTS[6];
  const isAccentFace = face === 6 || face === 1;

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full p-1" aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy + 1.5} r={face === 1 ? 13 : 8.8} fill={skin.pipShadow} />
          <circle
            cx={cx}
            cy={cy}
            r={face === 1 ? 12.5 : 8.5}
            fill={isAccentFace ? skin.accentPipColor : skin.pipColor}
          />
          <circle
            cx={cx - 2.2}
            cy={cy - 2.2}
            r={face === 1 ? 3 : 2}
            fill="rgba(255,255,255,0.22)"
          />
        </g>
      ))}
    </svg>
  );
};

export const DiceTray: React.FC<DiceTrayProps> = ({
  value,
  rolling,
  canRoll,
  activeColor,
  activePlayerName,
  activeAvatarId,
  activeAvatarUrl,
  isMyTurn,
  isPassAndPlay = false,
  waitingForTokenChoice,
  movePreviews,
  theme,
  diceSkin = DICE_SKINS['carved-ivory'],
  rerollCharges = 0,
  canUseReroll = false,
  onUseReroll,
  onRoll,
  onHoverToken,
  onSelectToken,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const house = theme.houses[activeColor];
  const settledFace = value ?? 6;
  const targetRot = SETTLE_ROTATION[settledFace] || SETTLE_ROTATION[6];
  const isSix = !rolling && value === 6;
  const showQuickMoves = waitingForTokenChoice && isMyTurn && movePreviews.length > 0;

  // Dynamic 3D tumble physics while rolling, spring-settled onto the exact face when done
  const cubeAnimate = rolling
    ? prefersReducedMotion
      ? {
          rotateX: targetRot.x,
          rotateY: targetRot.y,
          rotateZ: 0,
          scale: [1, 1.06, 1],
        }
      : {
          rotateX: [targetRot.x, targetRot.x + 225, targetRot.x + 495, targetRot.x + 720],
          rotateY: [targetRot.y, targetRot.y + 270, targetRot.y + 540, targetRot.y + 720],
          rotateZ: [0, 95, -80, 360],
          scale: [1, 1.12, 1.02, 1.1],
        }
    : canRoll && !prefersReducedMotion
      ? {
          rotateX: [targetRot.x - 10, targetRot.x + 8, targetRot.x - 10],
          rotateY: [targetRot.y - 12, targetRot.y + 12, targetRot.y - 12],
          rotateZ: 0,
          scale: 1,
        }
      : {
          rotateX: targetRot.x,
          rotateY: targetRot.y,
          rotateZ: 0,
          scale: 1,
        };

  const cubeTransition = rolling
    ? {
        duration: 0.42,
        repeat: Infinity,
        ease: 'linear' as const,
      }
    : canRoll && !prefersReducedMotion
      ? {
          duration: 2.6,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        }
      : {
          type: 'spring' as const,
          stiffness: isSix ? 280 : 320,
          damping: isSix ? 15 : 19,
          mass: 0.85,
        };

  return (
    <div className="space-y-2">
      {/* Smart One-Thumb Quick Move Choices + Optional Royal Reroll Power-Up */}
      {(showQuickMoves || (canUseReroll && onUseReroll)) && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-1.5 pb-0.5"
        >
          {showQuickMoves &&
            movePreviews.map((m) => {
              const previewHouse = theme.houses[m.controlColor] || house;
              return (
                <button
                  key={m.tokenId}
                  type="button"
                  onMouseEnter={() => onHoverToken(m.tokenId)}
                  onMouseLeave={() => onHoverToken(null)}
                  onFocus={() => onHoverToken(m.tokenId)}
                  onBlur={() => onHoverToken(null)}
                  onClick={() => onSelectToken(m.tokenId)}
                  className="shrink-0 sm:shrink sm:flex-1 min-w-[120px] min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-all cursor-pointer"
                  style={{
                    backgroundColor: m.capturesColor
                      ? 'rgba(185, 28, 28, 0.35)'
                      : m.powerUpType
                        ? 'rgba(30, 122, 85, 0.28)'
                        : m.isHomeFinish
                          ? `${theme.accentPrimary}28`
                          : theme.panelBg,
                    borderColor: m.capturesColor
                      ? '#F87171'
                      : m.powerUpType
                        ? '#34D399'
                        : m.isHomeFinish || m.isSafeStar
                          ? theme.accentPrimary
                          : theme.panelBorder,
                    color: theme.textPrimary,
                  }}
                >
                  {m.capturesColor ? (
                    <Swords className="w-3.5 h-3.5 text-red-300 shrink-0" />
                  ) : m.powerUpType === 'boost' ? (
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  ) : m.powerUpType === 'shield' ? (
                    <Shield className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : m.powerUpType === 'reroll' ? (
                    <RotateCcw className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  ) : m.isHomeFinish ? (
                    <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentPrimary }} />
                  ) : m.isSafeStar ? (
                    <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentPrimary }} />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: previewHouse.base, color: previewHouse.text }}
                    >
                      {m.tokenId + 1}
                    </span>
                  )}
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}

          {canUseReroll && onUseReroll && rerollCharges > 0 && (
            <button
              type="button"
              onClick={onUseReroll}
              className="shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-all cursor-pointer"
              style={{
                backgroundColor: 'rgba(37, 99, 235, 0.28)',
                borderColor: '#60A5FA',
                color: '#EFF6FF',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Reroll ({rerollCharges})</span>
            </button>
          )}
        </motion.div>
      )}

      {/* Full-Width Effortless Tap-to-Roll Deck */}
      <motion.button
        type="button"
        disabled={!canRoll}
        onClick={onRoll}
        whileTap={canRoll ? { scale: 0.985 } : undefined}
        aria-label={canRoll ? 'Roll dice' : `Dice showing ${settledFace}`}
        className="w-full text-left flex items-center justify-between gap-2.5 sm:gap-3.5 rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5 border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default cursor-pointer"
        style={{
          background: canRoll
            ? `linear-gradient(135deg, ${theme.panelBg} 0%, ${house.dark}55 100%)`
            : theme.panelBg,
          borderColor: canRoll ? theme.accentPrimary : theme.panelBorder,
          boxShadow: canRoll
            ? `0 0 0 1.5px ${theme.accentPrimary}66, 0 14px 32px rgba(0,0,0,0.48)`
            : '0 8px 24px rgba(0,0,0,0.34)',
        }}
      >
        {/* Active Turn Context */}
        <div className="min-w-0 flex-1">
          <div
            className="flex items-center gap-2 text-xs font-medium"
            style={{ color: theme.textMuted }}
          >
            <PlayerAvatar
              name={activePlayerName}
              avatarId={activeAvatarId}
              avatarUrl={activeAvatarUrl}
              size="xs"
              ringColor={house.base}
              accentColor={theme.accentPrimary}
              cornerBadge={house.symbol}
              cornerBadgeBg={house.base}
              cornerBadgeColor={house.text}
            />
            <span className="truncate">
              {isPassAndPlay
                ? `${activePlayerName}'s Turn · ${house.name}`
                : `${isMyTurn ? 'Your Turn' : `${activePlayerName}'s Turn`} · ${house.name}`}
            </span>
          </div>

          <p
            className="mt-1 text-sm sm:text-base font-bold truncate"
            style={{ color: theme.textPrimary }}
          >
            {rolling
              ? `Rolling ${diceSkin.name}…`
              : showQuickMoves
                ? `Rolled ${value} — Tap a glowing pawn or button above`
                : canRoll
                  ? isPassAndPlay
                    ? `Pass to ${activePlayerName} · Tap anywhere to roll`
                    : 'Tap anywhere here or press Space to roll'
                  : waitingForTokenChoice
                    ? `${activePlayerName} rolled ${value}…`
                    : `Waiting for ${activePlayerName}…`}
          </p>
        </div>

        {/* 3D Physics Die Stage */}
        <div
          className="relative w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] flex items-center justify-center shrink-0 select-none"
          style={{
            perspective: '420px',
            opacity: canRoll || rolling || value !== null ? 1 : 0.72,
          }}
        >
          {/* Radiant Gold Ring on Rolling a 6 or Ready Prompt */}
          {(isSix || (canRoll && !rolling)) && (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={
                isSix
                  ? { scale: [0.92, 1.24, 1.04], opacity: [0.75, 0.25, 0.5] }
                  : { scale: [0.96, 1.08, 0.96], opacity: [0.45, 0.75, 0.45] }
              }
              transition={{
                duration: isSix ? 0.55 : 1.8,
                repeat: isSix ? 0 : Infinity,
                ease: 'easeInOut',
              }}
              className="pointer-events-none absolute inset-0.5 rounded-2xl border-2"
              style={{
                borderColor: theme.accentPrimary,
                boxShadow: isSix
                  ? `0 0 26px ${theme.accentPrimary}AA`
                  : `0 0 14px ${theme.accentPrimary}55`,
              }}
            />
          )}

          {/* Dynamic Tabletop Ground Cast Shadow */}
          <motion.span
            aria-hidden="true"
            animate={
              rolling && !prefersReducedMotion
                ? {
                    scaleX: [1, 0.62, 0.88, 0.66, 1],
                    scaleY: [1, 0.62, 0.88, 0.66, 1],
                    opacity: [0.55, 0.2, 0.4, 0.24, 0.55],
                  }
                : {
                    scaleX: 1,
                    scaleY: 1,
                    opacity: 0.52,
                  }
            }
            transition={
              rolling
                ? { duration: 0.42, repeat: Infinity, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 280, damping: 20 }
            }
            className="pointer-events-none absolute bottom-1 w-12 h-3 rounded-full blur-[4px]"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
          />

          {/* Vertical Toss & Impact Bounce Physics Carrier */}
          <motion.div
            animate={
              rolling && !prefersReducedMotion
                ? {
                    y: [0, -14, -4, -11, 0],
                    x: [0, -3, 3.5, -2, 0],
                  }
                : { y: 0, x: 0 }
            }
            transition={
              rolling
                ? { duration: 0.42, repeat: Infinity, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 420, damping: 16, mass: 0.7 }
            }
            className="relative w-14 h-14 scale-[0.86] sm:scale-100"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* 3D Rotating Skinned Cube */}
            <motion.div
              animate={cubeAnimate}
              transition={cubeTransition}
              className="relative w-14 h-14"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {CORE_PLANES.map((planeTransform, i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[2px] rounded-lg"
                  style={{
                    transform: planeTransform,
                    backgroundColor: diceSkin.coreColor,
                  }}
                />
              ))}

              {DIE_FACES.map(({ face, transform }) => (
                <div
                  key={face}
                  className="absolute inset-0 rounded-[11px] flex items-center justify-center"
                  style={{
                    transform,
                    backfaceVisibility: 'hidden',
                    background: diceSkin.faceGradient,
                    border: `1px solid ${
                      face === 6 && isSix ? theme.accentPrimary : diceSkin.borderColor
                    }`,
                    boxShadow:
                      'inset 0 1.5px 2px rgba(255,255,255,0.45), inset 0 -2px 5px rgba(0,0,0,0.28)',
                  }}
                >
                  <DieFaceSvg face={face} skin={diceSkin} />
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Compact Roll Cue Badge */}
          {canRoll && !rolling && (
            <span
              className="pointer-events-none absolute -bottom-1.5 z-10 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider uppercase shadow-md"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.accentText,
              }}
            >
              Roll
            </span>
          )}
        </div>
      </motion.button>
    </div>
  );
};
