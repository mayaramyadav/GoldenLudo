'use client';

import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error?.message || 'An unexpected tabletop error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && parsed.operationType && parsed.error) {
        readable = `Cloud sync permission error during ${parsed.operationType}. You can continue playing offline or sign in again.`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Loodu Royale boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#1A120E] text-[#F7F0E3] p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#241812] border border-[#C89B3C]/30 p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#C89B3C]">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h2 className="font-display text-xl font-semibold">Table Interrupted</h2>
            </div>
            <p className="text-sm text-[#B9A690] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#C89B3C] text-[#1A120E] font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Tabletop
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
