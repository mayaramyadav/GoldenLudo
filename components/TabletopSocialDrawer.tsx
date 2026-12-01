'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MessageSquare, Send, Smile, X } from 'lucide-react';
import { BoardTheme } from '@/lib/themes';
import { QUICK_CHAT_PHRASES, ROYAL_STICKERS } from '@/lib/cosmetics';
import { RoomChatMessage } from '@/lib/multiplayer';

interface TabletopSocialDrawerProps {
  open: boolean;
  isOnlineMatch: boolean;
  myUid: string;
  messages: RoomChatMessage[];
  theme: BoardTheme;
  onSendSticker: (emote: string, label: string) => void;
  onSendChat: (text: string) => void;
  onClose: () => void;
}

type SocialTab = 'stickers' | 'chat';

export const TabletopSocialDrawer: React.FC<TabletopSocialDrawerProps> = ({
  open,
  isOnlineMatch,
  myUid,
  messages,
  theme,
  onSendSticker,
  onSendChat,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<SocialTab>('stickers');
  const [draft, setDraft] = useState('');
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && tab === 'chat') {
      feedEndRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }, [messages.length, open, prefersReducedMotion, tab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, 80);
    if (!cleaned) return;
    onSendChat(cleaned);
    setDraft('');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="social-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.16 }}
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            key="social-drawer-panel"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { x: 40, y: 24, opacity: 0 }
            }
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { x: 40, y: 24, opacity: 0 }
            }
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Tabletop stickers and chat"
            className="w-full sm:w-[360px] max-h-[78dvh] sm:max-h-dvh flex flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-3xl border-t sm:border-t-0 sm:border-l shadow-2xl overflow-hidden pb-safe"
            style={{
              backgroundColor: `${theme.panelBg}F6`,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header + Segmented Tabs */}
            <div className="px-4 pt-3 pb-3 border-b border-white/10 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold leading-tight">Tabletop Lounge</h2>
                  <p className="text-[11px]" style={{ color: theme.textMuted }}>
                    {isOnlineMatch ? 'Synced live with all seated players' : 'Local table reactions & notes'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close tabletop lounge"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/30">
                <button
                  type="button"
                  onClick={() => setTab('stickers')}
                  className="min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: tab === 'stickers' ? theme.accentPrimary : 'transparent',
                    color: tab === 'stickers' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <Smile className="w-4 h-4" />
                  <span>Stickers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('chat')}
                  className="min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: tab === 'chat' ? theme.accentPrimary : 'transparent',
                    color: tab === 'chat' ? theme.accentText : theme.textMuted,
                  }}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Live Chat</span>
                  {messages.length > 0 && (
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">
                      ({messages.length})
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Body */}
            {tab === 'stickers' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  {ROYAL_STICKERS.map((sticker) => (
                    <motion.button
                      key={sticker.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        onSendSticker(sticker.emote, sticker.label);
                        onClose();
                      }}
                      className="min-h-[84px] p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors hover:bg-white/10 cursor-pointer"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.04)',
                        borderColor: `${sticker.accent}55`,
                      }}
                    >
                      <span className="text-3xl leading-none drop-shadow">{sticker.emote}</span>
                      <span className="text-xs font-bold">{sticker.label}</span>
                    </motion.button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold" style={{ color: theme.textMuted }}>
                    Quick Callouts
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CHAT_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => {
                          onSendChat(phrase);
                          setTab('chat');
                        }}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col">
                {/* Scrollable Message Feed */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
                  {messages.length === 0 ? (
                    <div
                      className="h-full min-h-[140px] flex flex-col items-center justify-center text-center px-4 text-xs"
                      style={{ color: theme.textMuted }}
                    >
                      <MessageSquare className="w-6 h-6 mb-2 opacity-40" />
                      <p>No table messages yet. Tap a quick phrase below or say hello!</p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderUid === myUid;
                      const house = theme.houses[msg.senderColor] || theme.houses.red;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 mb-0.5 text-[10px]" style={{ color: theme.textMuted }}>
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block"
                              style={{ backgroundColor: house.base }}
                            />
                            <span className="font-semibold">
                              {isMine ? 'You' : msg.senderName}
                            </span>
                          </div>
                          <div
                            className="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed break-words border"
                            style={{
                              backgroundColor: isMine
                                ? `${theme.accentPrimary}26`
                                : 'rgba(255,255,255,0.06)',
                              borderColor: isMine
                                ? `${theme.accentPrimary}66`
                                : 'rgba(255,255,255,0.09)',
                            }}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={feedEndRef} />
                </div>

                {/* One-Tap Quick Phrases Row */}
                <div className="px-3 pt-2 pb-1.5 border-t border-white/8 flex gap-1.5 overflow-x-auto shrink-0">
                  {QUICK_CHAT_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => onSendChat(phrase)}
                      className="min-h-[40px] px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>

                {/* Custom Message Input */}
                <form
                  onSubmit={handleSubmit}
                  className="px-3 pb-3 pt-1.5 flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    maxLength={80}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Send a quick note (80 chars max)…"
                    aria-label="Chat message"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-black/35 border border-white/14 text-xs text-[#F7F0E3] placeholder:text-white/35 focus:outline-none focus:border-[#C89B3C]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-transform active:scale-[0.95] disabled:opacity-40 cursor-pointer"
                    style={{
                      backgroundColor: theme.accentPrimary,
                      color: theme.accentText,
                    }}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
