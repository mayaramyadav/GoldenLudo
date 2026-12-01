'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Crown, Flame, RefreshCw, Trophy, X } from 'lucide-react';
import { BOARD_THEMES, BoardTheme } from '@/lib/themes';
import { LeaderboardRow, PlayerProfile } from '@/lib/storage-sync';
import { PlayerAvatar } from './PlayerAvatar';

interface LeaderboardSheetProps {
  open: boolean;
  loading: boolean;
  entries: LeaderboardRow[];
  profile: PlayerProfile;
  isSignedIn: boolean;
  theme: BoardTheme;
  onRefresh: () => void;
  onSignIn: () => void;
  onClose: () => void;
}

type SortTab = 'trophies' | 'wins' | 'winRate';

export const LeaderboardSheet: React.FC<LeaderboardSheetProps> = ({
  open,
  loading,
  entries,
  profile,
  isSignedIn,
  theme,
  onRefresh,
  onSignIn,
  onClose,
}) => {
  const [sortBy, setSortBy] = useState<SortTab>('trophies');

  const sorted = useMemo(() => {
    const list = [...entries];
    // Include current player locally if not yet in fetched list so they can compare standing
    if (!list.some((e) => e.uid === profile.uid) && profile.gamesPlayed > 0) {
      list.push({
        uid: profile.uid,
        displayName: profile.displayName,
        avatarId: profile.avatarId,
        avatarUrl: profile.avatarUrl,
        trophies: profile.trophies,
        wins: profile.wins,
        gamesPlayed: profile.gamesPlayed,
        streak: profile.streak,
        equippedTheme: profile.equippedTheme,
      });
    }
    list.sort((a, b) => {
      if (sortBy === 'wins') return b.wins - a.wins || b.trophies - a.trophies;
      if (sortBy === 'winRate') {
        const ra = a.gamesPlayed > 0 ? a.wins / a.gamesPlayed : 0;
        const rb = b.gamesPlayed > 0 ? b.wins / b.gamesPlayed : 0;
        return rb - ra || b.wins - a.wins;
      }
      return b.trophies - a.trophies || b.wins - a.wins;
    });
    return list;
  }, [entries, profile, sortBy]);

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
        className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border overflow-hidden shadow-2xl pb-safe"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
      >
        {/* Drag handle on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5" style={{ color: theme.accentPrimary }} />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">Global Leaderboard</h2>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                Ranked across live and synced cross-device matches
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh leaderboard"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="px-5 py-3 flex items-center gap-1.5 overflow-x-auto border-b border-white/10">
          {(
            [
              { id: 'trophies', label: 'Top Trophies' },
              { id: 'wins', label: 'Most Wins' },
              { id: 'winRate', label: 'Win Rate' },
            ] as { id: SortTab; label: string }[]
          ).map((tab) => {
            const active = sortBy === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortBy(tab.id)}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: active ? theme.accentPrimary : 'rgba(255,255,255,0.06)',
                  color: active ? theme.accentText : theme.textMuted,
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sign-In Nudge for Guests */}
        {!isSignedIn && (
          <div className="mx-5 mt-3 px-4 py-3 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
              Sign in with Google to publish your rank globally and sync across devices.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.accentText,
              }}
            >
              Sign In
            </button>
          </div>
        )}

        {/* Standings List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
          {loading && sorted.length === 0 ? (
            <div className="py-12 text-center text-sm" style={{ color: theme.textMuted }}>
              Loading global standings…
            </div>
          ) : sorted.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Crown className="w-8 h-8 mx-auto opacity-60" style={{ color: theme.accentPrimary }} />
              <p className="text-sm font-medium">No ranked challengers yet</p>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                Complete your first match and sign in to claim the #1 throne.
              </p>
            </div>
          ) : (
            sorted.map((row, idx) => {
              const isMe = row.uid === profile.uid;
              const winPct =
                row.gamesPlayed > 0 ? Math.round((row.wins / row.gamesPlayed) * 100) : 0;
              const rowTheme = BOARD_THEMES[row.equippedTheme] || BOARD_THEMES['royal-heritage'];

              return (
                <div
                  key={row.uid}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border transition-colors"
                  style={{
                    backgroundColor: isMe ? 'rgba(200, 155, 60, 0.14)' : 'rgba(255,255,255,0.03)',
                    borderColor: isMe ? `${theme.accentPrimary}66` : 'rgba(255,255,255,0.06)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 text-center font-mono text-sm font-bold tabular-nums shrink-0"
                      style={{
                        color: idx === 0 ? theme.accentPrimary : theme.textMuted,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <PlayerAvatar
                      name={row.displayName}
                      avatarId={row.avatarId}
                      avatarUrl={row.avatarUrl}
                      size="sm"
                      accentColor={theme.accentPrimary}
                      ringColor={isMe ? theme.accentPrimary : undefined}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate">
                          {row.displayName}
                          {isMe ? ' (You)' : ''}
                        </span>
                      </div>
                      <div
                        className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums"
                        style={{ color: theme.textMuted }}
                      >
                        <span>{row.wins}W</span>
                        <span aria-hidden="true">·</span>
                        <span>{winPct}% win</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{rowTheme.name}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className="font-mono text-sm font-bold tabular-nums"
                      style={{ color: theme.accentPrimary }}
                    >
                      {row.trophies.toLocaleString()}
                    </div>
                    <div
                      className="flex items-center justify-end gap-1 text-[11px] font-mono tabular-nums"
                      style={{ color: theme.textMuted }}
                    >
                      <Flame className="w-3 h-3" />
                      <span>{row.streak}d</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.div>
    </div>
  );
};
