'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Crown, Dices, Shield, Swords, X } from 'lucide-react';
import { BoardTheme } from '@/lib/themes';

interface RulesModalProps {
  open: boolean;
  theme: BoardTheme;
  onClose: () => void;
}

const RULES_ITEMS = [
  {
    icon: Dices,
    title: 'Roll a 6 to Deploy',
    desc: 'Roll a 6 to move a piece out of your home yard onto your colored start square—and earn a bonus roll. Three 6s in a row forfeits the turn.',
  },
  {
    icon: Swords,
    title: 'Capture for Bonus Rolls',
    desc: 'Land directly on an opponent piece on an unprotected tile to send it back to their yard and earn an instant extra roll.',
  },
  {
    icon: Shield,
    title: 'Star Tiles Are Safe Havens',
    desc: 'The 4 colored start squares and 4 antique brass star tiles protect all pieces from capture. Colored home lanes are also safe.',
  },
  {
    icon: Crown,
    title: 'Crown All Tokens to Win',
    desc: 'Reach the center crown with an exact roll to finish a piece (+1 bonus roll). First player to crown all tokens wins (4 in Classic, 2 in Quick Rush).',
  },
];

export const RulesModal: React.FC<RulesModalProps> = ({ open, theme, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-bold">How to Play Loodu Royale</h2>
            <p className="text-xs" style={{ color: theme.textMuted }}>
              Tap glowing tokens on the board or use quick-move buttons below the die
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {RULES_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/4 border border-white/8"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${theme.accentPrimary}20`,
                    color: theme.accentPrimary,
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl text-sm font-bold active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: theme.accentPrimary,
              color: theme.accentText,
            }}
          >
            Back to Table
          </button>
        </div>
      </motion.div>
    </div>
  );
};
