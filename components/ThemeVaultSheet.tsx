'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Coins, Crown, Dices, Lock, Palette, Trophy, X } from 'lucide-react';
import { BoardTheme, THEME_LIST, ThemeId } from '@/lib/themes';
import {
  DICE_SKIN_LIST,
  DiceSkin,
  DiceSkinId,
  PAWN_SKIN_LIST,
  PawnSkin,
  PawnSkinId,
} from '@/lib/cosmetics';
import { PlayerProfile } from '@/lib/storage-sync';

interface ThemeVaultSheetProps {
  open: boolean;
  profile: PlayerProfile;
  theme: BoardTheme;
  onUnlockTheme: (themeId: ThemeId) => void;
  onEquipTheme: (themeId: ThemeId) => void;
  onUnlockDiceSkin: (skinId: DiceSkinId) => void;
  onEquipDiceSkin: (skinId: DiceSkinId) => void;
  onUnlockPawnSkin: (skinId: PawnSkinId) => void;
  onEquipPawnSkin: (skinId: PawnSkinId) => void;
  onClose: () => void;
}

type VaultTab = 'boards' | 'dice' | 'pawns';

const MiniBoardPreview: React.FC<{ item: BoardTheme }> = ({ item }) => (
  <svg
    viewBox="0 0 90 90"
    className="w-16 h-16 rounded-xl shrink-0 border"
    style={{ borderColor: item.boardFrameBorder }}
    aria-hidden="true"
  >
    <rect width="90" height="90" fill={item.boardFrame} />
    <rect x="6" y="6" width="78" height="78" rx="4" fill={item.tileBg} />
    <rect x="6" y="6" width="30" height="30" fill={item.houses.red.base} />
    <rect x="54" y="6" width="30" height="30" fill={item.houses.green.base} />
    <rect x="54" y="54" width="30" height="30" fill={item.houses.yellow.base} />
    <rect x="6" y="54" width="30" height="30" fill={item.houses.blue.base} />
    <rect x="11" y="11" width="20" height="20" rx="3" fill={item.tileBg} />
    <rect x="59" y="11" width="20" height="20" rx="3" fill={item.tileBg} />
    <rect x="59" y="59" width="20" height="20" rx="3" fill={item.tileBg} />
    <rect x="11" y="59" width="20" height="20" rx="3" fill={item.tileBg} />
    <polygon points="36,36 54,36 45,45" fill={item.houses.green.base} />
    <polygon points="54,36 54,54 45,45" fill={item.houses.yellow.base} />
    <polygon points="36,54 54,54 45,45" fill={item.houses.blue.base} />
    <polygon points="36,36 36,54 45,45" fill={item.houses.red.base} />
    <circle cx="45" cy="45" r="5" fill={item.accentPrimary} />
  </svg>
);

const MiniDicePreview: React.FC<{ skin: DiceSkin }> = ({ skin }) => (
  <div
    className="w-16 h-16 rounded-2xl shrink-0 flex items-center justify-center p-2 shadow-lg"
    style={{
      background: skin.faceGradient,
      border: `2px solid ${skin.borderColor}`,
      boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.45), 0 6px 14px rgba(0,0,0,0.4)',
    }}
    aria-hidden="true"
  >
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {[
        [28, 24],
        [72, 24],
        [28, 50],
        [72, 50],
        [28, 76],
        [72, 76],
      ].map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy + 2} r="9.2" fill={skin.pipShadow} />
          <circle cx={cx} cy={cy} r="9" fill={skin.accentPipColor} />
        </g>
      ))}
    </svg>
  </div>
);

const MiniPawnPreview: React.FC<{ skin: PawnSkin; theme: BoardTheme }> = ({ skin, theme }) => {
  const house = theme.houses.red;
  return (
    <div
      className="w-16 h-16 rounded-2xl shrink-0 flex items-center justify-center border bg-black/35"
      style={{ borderColor: `${skin.collarColor}66` }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 44 48" className="w-11 h-12 drop-shadow-[0_4px_4px_rgba(0,0,0,0.55)]">
        <ellipse cx="22" cy="43" rx="13" ry="3.5" fill="rgba(0,0,0,0.4)" />
        {skin.motif === 'diamond' ? (
          <path
            d="M22 3 L35 17 L29 38 C28.5 41 25.5 42.5 22 42.5 C18.5 42.5 15.5 41 15 38 L9 17 Z"
            fill={house.dark}
            stroke={skin.rimStroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        ) : skin.motif === 'shield' ? (
          <path
            d="M11 7 L33 7 L34 22 C34 31 28 38 22 42.5 C16 38 10 31 10 22 Z"
            fill={house.dark}
            stroke={skin.rimStroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M22 4 C13.5 4 9 11 9 18 C9 25 14 29 11 38 C10.3 40.5 13 42.5 22 42.5 C31 42.5 33.7 40.5 33 38 C30 29 35 25 35 18 C35 11 30.5 4 22 4 Z"
            fill={house.dark}
            stroke={skin.rimStroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        )}
        <circle cx="22" cy="18" r="10.2" fill={house.base} />
        <ellipse
          cx="22"
          cy="35.5"
          rx="9.5"
          ry="3"
          fill={house.base}
          stroke={skin.collarColor}
          strokeWidth="1.6"
        />
        <text x="22" y="22.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={house.text}>
          {skin.motif === 'diamond'
            ? '♦'
            : skin.motif === 'lotus'
              ? '❀'
              : skin.motif === 'shield'
                ? '⛨'
                : skin.motif === 'star'
                  ? '★'
                  : '♛'}
        </text>
      </svg>
    </div>
  );
};

export const ThemeVaultSheet: React.FC<ThemeVaultSheetProps> = ({
  open,
  profile,
  theme,
  onUnlockTheme,
  onEquipTheme,
  onUnlockDiceSkin,
  onEquipDiceSkin,
  onUnlockPawnSkin,
  onEquipPawnSkin,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<VaultTab>('boards');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-5 pt-4 pb-3 space-y-3 border-b border-white/10 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Palette className="w-5 h-5 shrink-0" style={{ color: theme.accentPrimary }} />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight truncate">
                  Royal Cosmetic Vault
                </h2>
                <p className="text-xs truncate" style={{ color: theme.textMuted }}>
                  Customize your boards, 3D dice, and sculpted pawns
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div
                className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums"
                style={{ color: theme.accentPrimary }}
              >
                <Coins className="w-4 h-4" />
                <span>{profile.coins.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cosmetic vault"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Segmented Vault Category Switcher */}
          <div className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 rounded-xl bg-black/30">
            <button
              type="button"
              onClick={() => setActiveTab('boards')}
              className="min-h-[44px] px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'boards' ? theme.accentPrimary : 'transparent',
                color: activeTab === 'boards' ? theme.accentText : theme.textMuted,
              }}
            >
              <Palette className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span>Boards</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {profile.unlockedThemes.length}/{THEME_LIST.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dice')}
              className="min-h-[44px] px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'dice' ? theme.accentPrimary : 'transparent',
                color: activeTab === 'dice' ? theme.accentText : theme.textMuted,
              }}
            >
              <Dices className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span>Dice</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {profile.unlockedDiceSkins.length}/{DICE_SKIN_LIST.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pawns')}
              className="min-h-[44px] px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'pawns' ? theme.accentPrimary : 'transparent',
                color: activeTab === 'pawns' ? theme.accentText : theme.textMuted,
              }}
            >
              <Crown className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span>Pawns</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {profile.unlockedPawnSkins.length}/{PAWN_SKIN_LIST.length}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Item Catalog */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {activeTab === 'boards' &&
            THEME_LIST.map((item) => {
              const isUnlocked = profile.unlockedThemes.includes(item.id);
              const isEquipped = profile.equippedTheme === item.id;
              const canAfford = profile.coins >= item.costCoins;
              const meetsWinUnlock =
                item.requiredWins !== undefined && profile.wins >= item.requiredWins;
              const canUnlock = !isUnlocked && (canAfford || meetsWinUnlock);

              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 p-3.5 rounded-2xl border transition-colors"
                  style={{
                    backgroundColor: isEquipped
                      ? 'rgba(200, 155, 60, 0.13)'
                      : 'rgba(255,255,255,0.03)',
                    borderColor: isEquipped
                      ? `${theme.accentPrimary}88`
                      : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <MiniBoardPreview item={item} />

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold truncate">{item.name}</h3>
                    <p className="text-xs" style={{ color: theme.accentPrimary }}>
                      {item.subtitle}
                    </p>
                    <p
                      className="mt-1 text-xs leading-relaxed line-clamp-2"
                      style={{ color: theme.textMuted }}
                    >
                      {item.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isEquipped ? (
                      <div
                        className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.09)',
                          color: theme.accentPrimary,
                        }}
                      >
                        <Check className="w-4 h-4" />
                        <span>Active</span>
                      </div>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipTheme(item.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
                        style={{
                          backgroundColor: theme.accentPrimary,
                          color: theme.accentText,
                        }}
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canUnlock}
                        onClick={() => canUnlock && onUnlockTheme(item.id)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: canUnlock
                            ? theme.accentPrimary
                            : 'rgba(255,255,255,0.08)',
                          color: canUnlock ? theme.accentText : theme.textMuted,
                        }}
                      >
                        {meetsWinUnlock ? (
                          <>
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Claim</span>
                          </>
                        ) : (
                          <>
                            {canAfford ? (
                              <Coins className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                            <span className="font-mono tabular-nums">{item.costCoins}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {activeTab === 'dice' &&
            DICE_SKIN_LIST.map((skin) => {
              const isUnlocked = profile.unlockedDiceSkins.includes(skin.id);
              const isEquipped = profile.equippedDiceSkin === skin.id;
              const canAfford = profile.coins >= skin.costCoins;

              return (
                <div
                  key={skin.id}
                  className="flex items-center gap-4 p-3.5 rounded-2xl border transition-colors"
                  style={{
                    backgroundColor: isEquipped
                      ? 'rgba(200, 155, 60, 0.13)'
                      : 'rgba(255,255,255,0.03)',
                    borderColor: isEquipped
                      ? `${theme.accentPrimary}88`
                      : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <MiniDicePreview skin={skin} />

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold truncate">{skin.name}</h3>
                    <p className="text-xs" style={{ color: theme.accentPrimary }}>
                      {skin.subtitle}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: theme.textMuted }}>
                      Applied to all six faces of your 3D physics die.
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isEquipped ? (
                      <div
                        className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.09)',
                          color: theme.accentPrimary,
                        }}
                      >
                        <Check className="w-4 h-4" />
                        <span>Active</span>
                      </div>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipDiceSkin(skin.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
                        style={{
                          backgroundColor: theme.accentPrimary,
                          color: theme.accentText,
                        }}
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => canAfford && onUnlockDiceSkin(skin.id)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: canAfford
                            ? theme.accentPrimary
                            : 'rgba(255,255,255,0.08)',
                          color: canAfford ? theme.accentText : theme.textMuted,
                        }}
                      >
                        {canAfford ? (
                          <Coins className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span className="font-mono tabular-nums">{skin.costCoins}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {activeTab === 'pawns' &&
            PAWN_SKIN_LIST.map((skin) => {
              const isUnlocked = profile.unlockedPawnSkins.includes(skin.id);
              const isEquipped = profile.equippedPawnSkin === skin.id;
              const canAfford = profile.coins >= skin.costCoins;

              return (
                <div
                  key={skin.id}
                  className="flex items-center gap-4 p-3.5 rounded-2xl border transition-colors"
                  style={{
                    backgroundColor: isEquipped
                      ? 'rgba(200, 155, 60, 0.13)'
                      : 'rgba(255,255,255,0.03)',
                    borderColor: isEquipped
                      ? `${theme.accentPrimary}88`
                      : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <MiniPawnPreview skin={skin} theme={theme} />

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold truncate">{skin.name}</h3>
                    <p className="text-xs" style={{ color: theme.accentPrimary }}>
                      {skin.subtitle}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: theme.textMuted }}>
                      Sculpted silhouette and gilded crest across your tabletop.
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isEquipped ? (
                      <div
                        className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.09)',
                          color: theme.accentPrimary,
                        }}
                      >
                        <Check className="w-4 h-4" />
                        <span>Active</span>
                      </div>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipPawnSkin(skin.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
                        style={{
                          backgroundColor: theme.accentPrimary,
                          color: theme.accentText,
                        }}
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => canAfford && onUnlockPawnSkin(skin.id)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: canAfford
                            ? theme.accentPrimary
                            : 'rgba(255,255,255,0.08)',
                          color: canAfford ? theme.accentText : theme.textMuted,
                        }}
                      >
                        {canAfford ? (
                          <Coins className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span className="font-mono tabular-nums">{skin.costCoins}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </motion.div>
    </div>
  );
};
