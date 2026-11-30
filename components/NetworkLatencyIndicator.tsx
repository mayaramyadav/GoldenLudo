'use client';

import React from 'react';
import { Signal, SignalHigh, SignalLow, SignalMedium, WifiOff } from 'lucide-react';
import { NetworkLatencyState, NetworkQuality } from '@/hooks/use-network-latency';

interface NetworkLatencyIndicatorProps {
  latency: NetworkLatencyState;
  variant?: 'inline' | 'hud';
  showQualityLabel?: boolean;
  mutedColor?: string;
  className?: string;
}

const QUALITY_STYLES: Record<
  NetworkQuality,
  { color: string; borderColor: string; bgColor: string }
> = {
  good: {
    color: '#34D399',
    borderColor: 'rgba(52, 211, 153, 0.28)',
    bgColor: 'rgba(16, 185, 129, 0.1)',
  },
  fair: {
    color: '#FBBF24',
    borderColor: 'rgba(251, 191, 36, 0.3)',
    bgColor: 'rgba(245, 158, 11, 0.1)',
  },
  poor: {
    color: '#F87171',
    borderColor: 'rgba(248, 113, 113, 0.34)',
    bgColor: 'rgba(239, 68, 68, 0.12)',
  },
  measuring: {
    color: '#B9A690',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    bgColor: 'rgba(255, 255, 255, 0.06)',
  },
  offline: {
    color: '#F59E0B',
    borderColor: 'rgba(245, 158, 11, 0.3)',
    bgColor: 'rgba(245, 158, 11, 0.1)',
  },
};

function LatencyIcon({
  quality,
  className,
  color,
}: {
  quality: NetworkQuality;
  className: string;
  color: string;
}) {
  switch (quality) {
    case 'good':
      return <SignalHigh className={className} style={{ color }} aria-hidden="true" />;
    case 'fair':
      return <SignalMedium className={className} style={{ color }} aria-hidden="true" />;
    case 'poor':
      return <SignalLow className={className} style={{ color }} aria-hidden="true" />;
    case 'offline':
      return <WifiOff className={className} style={{ color }} aria-hidden="true" />;
    case 'measuring':
      return <Signal className={className} style={{ color }} aria-hidden="true" />;
  }
}

export const NetworkLatencyIndicator: React.FC<NetworkLatencyIndicatorProps> = ({
  latency,
  variant = 'inline',
  showQualityLabel = true,
  mutedColor = '#B9A690',
  className = '',
}) => {
  const styleToken = QUALITY_STYLES[latency.quality];
  const pingText =
    latency.quality === 'offline'
      ? 'Offline'
      : latency.pingMs !== null
        ? `${latency.pingMs} ms`
        : '-- ms';

  const accessibleLabel =
    latency.quality === 'offline'
      ? 'Network offline'
      : latency.pingMs !== null
        ? `Network latency ${latency.pingMs} milliseconds, ${latency.qualityLabel} connection`
        : 'Measuring network latency';

  if (variant === 'hud') {
    return (
      <button
        type="button"
        onClick={latency.checkNow}
        aria-label={`${accessibleLabel}. Tap to refresh ping.`}
        title={`${accessibleLabel} · Tap to re-check`}
        className={`min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors hover:brightness-110 active:scale-[0.98] cursor-pointer ${className}`}
        style={{
          backgroundColor: styleToken.bgColor,
          borderColor: styleToken.borderColor,
          color: styleToken.color,
        }}
      >
        <LatencyIcon
          quality={latency.quality}
          className="w-3.5 h-3.5 shrink-0"
          color={styleToken.color}
        />
        <span className="font-mono font-bold tabular-nums">{pingText}</span>
        {showQualityLabel && latency.quality !== 'offline' && (
          <span
            className="hidden sm:inline text-[11px] font-medium"
            style={{ color: mutedColor }}
          >
            {latency.qualityLabel}
          </span>
        )}
      </button>
    );
  }

  return (
    <span
      role="status"
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 ${className}`}
    >
      <LatencyIcon
        quality={latency.quality}
        className="w-3.5 h-3.5 shrink-0"
        color={styleToken.color}
      />
      <span
        className="font-mono font-semibold tabular-nums"
        style={{ color: styleToken.color }}
      >
        {pingText}
      </span>
      {showQualityLabel && latency.quality !== 'offline' && (
        <>
          <span aria-hidden="true" style={{ color: mutedColor, opacity: 0.5 }}>
            ·
          </span>
          <span style={{ color: mutedColor }}>{latency.qualityLabel}</span>
        </>
      )}
    </span>
  );
};
