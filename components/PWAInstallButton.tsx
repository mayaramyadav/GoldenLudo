'use client';

import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/use-pwa-install';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          install();
        }}
        aria-label="Install Loodu Royale app"
        title="Install App"
        className={`min-h-[44px] ${compact ? 'min-w-[44px] px-2.5 sm:px-3.5 justify-center' : 'px-3.5'} py-2 rounded-xl bg-[#C89B3C]/18 border border-[#C89B3C]/45 text-[#F7F0E3] text-xs font-semibold flex items-center gap-2 hover:bg-[#C89B3C]/28 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer`}
      >
        <Download className="w-4 h-4 text-[#C89B3C] shrink-0" />
        <span className={compact ? 'hidden sm:inline' : undefined}>
          {compact ? 'Install' : 'Install App'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Loodu Royale app"
          title="Install App"
          className={`min-h-[44px] ${compact ? 'min-w-[44px] px-2.5 sm:px-3.5 justify-center' : 'px-3.5'} py-2 rounded-xl bg-[#C89B3C]/18 border border-[#C89B3C]/45 text-[#F7F0E3] text-xs font-semibold flex items-center gap-2 hover:bg-[#C89B3C]/28 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer`}
        >
          <Share className="w-4 h-4 text-[#C89B3C] shrink-0" />
          <span className={compact ? 'hidden sm:inline' : undefined}>
            {compact ? 'Install' : 'Install App'}
          </span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#241812] border border-[#C89B3C]/35 p-6 text-[#F7F0E3] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">Add Loodu Royale</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#B9A690] hover:text-[#F7F0E3]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-[#B9A690] leading-relaxed">
                1. Tap the <strong className="text-[#F7F0E3]">Share</strong> button in your browser toolbar.
                <br />
                2. Scroll down and select <strong className="text-[#F7F0E3]">Add to Home Screen</strong> for full-screen offline play.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#C89B3C] text-[#1A120E] text-sm font-semibold hover:brightness-110 active:scale-[0.98] transition-transform"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
