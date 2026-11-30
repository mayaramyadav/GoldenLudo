'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Bot, Check, Copy, Play, Share2, Users } from 'lucide-react';
import { BoardTheme } from '@/lib/themes';
import { GameRoomDoc } from '@/lib/multiplayer';
import { GAME_MODE_META, getSeatsForCount, getTeamForColor } from '@/lib/ludo-engine';
import { PlayerAvatar } from './PlayerAvatar';
import { NetworkLatencyIndicator } from './NetworkLatencyIndicator';
import { NetworkLatencyState } from '@/hooks/use-network-latency';

interface OnlineLobbyProps {
  room: GameRoomDoc;
  myUid: string;
  theme: BoardTheme;
  latency: NetworkLatencyState;
  starting: boolean;
  onStartMatch: (fillWithBots: boolean) => void;
  onLeave: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  room,
  myUid,
  theme,
  latency,
  starting,
  onStartMatch,
  onLeave,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [fillWithBots, setFillWithBots] = useState(true);
  const [copied, setCopied] = useState(false);

  const isHost = room.hostUid === myUid;
  const isTeamMode = room.mode === 'team';
  const modeMeta = GAME_MODE_META[room.mode] || GAME_MODE_META.classic;
  const seatColors = getSeatsForCount(room.maxPlayers);
  const canStart = isHost && (room.players.length >= 2 || fillWithBots || isTeamMode);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${room.code}`
      : `/?room=${room.code}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareInvite = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Loodu Royale match',
          text: `Join my Loodu Royale table (${modeMeta.name}) with room code ${room.code}!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy link
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="min-h-dvh w-full flex flex-col items-center justify-center px-3.5 py-4 sm:p-6 pt-safe pb-safe"
      style={{ background: theme.arenaGradient, color: theme.textPrimary }}
    >
      <motion.div
        initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-lg rounded-3xl border p-5 sm:p-6 space-y-5 shadow-2xl"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
        }}
      >
        {/* Top Row */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[44px] px-3 rounded-xl bg-white/8 hover:bg-white/14 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Leave</span>
          </button>

          <div className="text-right">
            <div className="text-xs font-semibold" style={{ color: theme.accentPrimary }}>
              {room.visibility === 'public' ? 'Public Quick Match' : 'Private Friend Table'}
            </div>
            <div className="text-xs" style={{ color: theme.textMuted }}>
              {modeMeta.name} · {room.maxPlayers} Seats
            </div>
          </div>
        </div>

        {/* Shareable 6-Character Room Code Box */}
        <motion.div
          initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.1 : 0.24,
            delay: prefersReducedMotion ? 0 : 0.06,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="rounded-2xl p-4 bg-black/30 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div>
            <div className="text-xs" style={{ color: theme.textMuted }}>
              Room Code
            </div>
            <div
              className="mt-0.5 font-mono text-2xl sm:text-3xl font-bold tracking-[0.22em] tabular-nums"
              style={{ color: theme.accentPrimary }}
            >
              {room.code}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareInvite}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.accentText,
              }}
            >
              <Share2 className="w-4 h-4" />
              <span>Share Link</span>
            </button>
          </div>
        </motion.div>

        {/* Live Seated Players */}
        <motion.div
          initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.1 : 0.24,
            delay: prefersReducedMotion ? 0 : 0.11,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: theme.textMuted }}>
            <span className="flex items-center gap-1.5 font-medium">
              <Users className="w-4 h-4" />
              <span>
                Seated Players ({room.players.length}/{room.maxPlayers})
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline">
                {isTeamMode ? 'Team A (R+Y) vs Team B (G+B)' : 'Synced live'}
              </span>
              <span aria-hidden="true" className="hidden sm:inline opacity-45">
                ·
              </span>
              <NetworkLatencyIndicator
                latency={latency}
                variant="inline"
                mutedColor={theme.textMuted}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {seatColors.map((color) => {
              const seat = room.players.find((p) => p.color === color);
              const house = theme.houses[color];
              const teamLabel = isTeamMode ? `Team ${getTeamForColor(color)}` : null;
              return (
                <div
                  key={color}
                  className="px-3.5 py-3 rounded-2xl border flex items-center gap-3"
                  style={{
                    backgroundColor: seat ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
                    borderColor: seat ? `${house.base}88` : 'rgba(255,255,255,0.08)',
                  }}
                >
                  {seat ? (
                    <PlayerAvatar
                      name={seat.name}
                      avatarId={seat.avatarId}
                      avatarUrl={seat.avatarUrl}
                      size="md"
                      ringColor={house.base}
                      accentColor={theme.accentPrimary}
                      cornerBadge={isTeamMode ? getTeamForColor(color) : house.symbol}
                      cornerBadgeBg={house.base}
                      cornerBadgeColor={house.text}
                    />
                  ) : (
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        color: theme.textMuted,
                      }}
                    >
                      {isTeamMode ? getTeamForColor(color) : house.symbol}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {seat ? seat.name : 'Open Seat'}
                    </div>
                    <div className="text-xs" style={{ color: theme.textMuted }}>
                      {seat
                        ? seat.uid === room.hostUid
                          ? `${teamLabel ? `${teamLabel} · ` : `${house.name} · `}Host`
                          : seat.uid === myUid
                            ? `${teamLabel ? `${teamLabel} · ` : `${house.name} · `}You`
                            : `${teamLabel ? `${teamLabel} · ` : `${house.name} · `}Ready`
                        : fillWithBots || isTeamMode
                          ? `${teamLabel ? `${teamLabel} · ` : ''}AI Bot fills seat`
                          : 'Waiting for player…'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Host Launch Controls */}
        {isHost ? (
          <div className="space-y-3 pt-1">
            {room.players.length < room.maxPlayers && !isTeamMode && (
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-black/25 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Bot className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                  <div>
                    <div className="text-xs font-semibold">Fill empty seats with AI Bots</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      Launch right away without waiting for all seats
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={fillWithBots}
                  onChange={(e) => setFillWithBots(e.target.checked)}
                  className="w-5 h-5 accent-[#C89B3C]"
                />
              </label>
            )}

            <button
              type="button"
              disabled={!canStart || starting}
              onClick={() => onStartMatch(isTeamMode ? true : fillWithBots)}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-45 cursor-pointer"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.accentText,
              }}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{starting ? 'Starting Match…' : `Start ${modeMeta.shortName} Match`}</span>
            </button>
          </div>
        ) : (
          <div
            className="text-center py-3 px-4 rounded-2xl bg-black/25 text-xs"
            style={{ color: theme.textMuted }}
          >
            Waiting for the room host to start the match…
          </div>
        )}
      </motion.div>
    </div>
  );
};
