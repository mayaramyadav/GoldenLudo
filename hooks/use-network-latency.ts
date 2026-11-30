'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type NetworkQuality = 'good' | 'fair' | 'poor' | 'measuring' | 'offline';

export interface NetworkLatencyState {
  pingMs: number | null;
  quality: NetworkQuality;
  qualityLabel: string;
  isChecking: boolean;
  isOnline: boolean;
  lastUpdatedAt: number | null;
  checkNow: () => void;
}

const MULTIPLAYER_POLL_MS = 3500;
const IDLE_POLL_MS = 10000;
const REQUEST_TIMEOUT_MS = 4500;

export function classifyLatency(
  pingMs: number | null,
  isOnline: boolean,
  consecutiveFailures: number
): { quality: NetworkQuality; qualityLabel: string } {
  if (!isOnline || consecutiveFailures >= 2) {
    return { quality: 'offline', qualityLabel: 'Offline' };
  }
  if (pingMs === null) {
    return { quality: 'measuring', qualityLabel: 'Checking' };
  }
  if (pingMs <= 80) {
    return { quality: 'good', qualityLabel: 'Good' };
  }
  if (pingMs <= 180) {
    return { quality: 'fair', qualityLabel: 'Fair' };
  }
  return { quality: 'poor', qualityLabel: 'Poor' };
}

export function useNetworkLatency(
  isOnline: boolean,
  isMultiplayerActive: boolean
): NetworkLatencyState {
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const inFlightControllerRef = useRef<AbortController | null>(null);
  const smoothedPingRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const measureOnce = useCallback(async () => {
    if (!isOnline || typeof window === 'undefined') {
      smoothedPingRef.current = null;
      return;
    }

    // Abort any stale probe before starting a fresh one
    if (inFlightControllerRef.current) {
      inFlightControllerRef.current.abort();
      inFlightControllerRef.current = null;
    }

    const controller = new AbortController();
    inFlightControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    if (mountedRef.current) {
      setIsChecking(true);
    }

    const startedAt = performance.now();
    try {
      const response = await fetch(`/api/ping?t=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Ping status ${response.status}`);
      }

      const rawRtt = Math.max(1, Math.round(performance.now() - startedAt));
      const prev = smoothedPingRef.current;
      const smoothed =
        prev === null ? rawRtt : Math.max(1, Math.round(rawRtt * 0.65 + prev * 0.35));
      smoothedPingRef.current = smoothed;

      if (mountedRef.current) {
        setPingMs(smoothed);
        setConsecutiveFailures(0);
        setLastUpdatedAt(Date.now());
      }
    } catch {
      if (mountedRef.current && !controller.signal.aborted) {
        setConsecutiveFailures((prev) => prev + 1);
      } else if (mountedRef.current && controller.signal.aborted && inFlightControllerRef.current === controller) {
        // Timed out (not cancelled by unmount/new probe)
        setConsecutiveFailures((prev) => prev + 1);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (inFlightControllerRef.current === controller) {
        inFlightControllerRef.current = null;
      }
      if (mountedRef.current) {
        setIsChecking(false);
      }
    }
  }, [isOnline]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (inFlightControllerRef.current) {
        inFlightControllerRef.current.abort();
        inFlightControllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOnline) {
      smoothedPingRef.current = null;
      return;
    }

    const pollInterval = isMultiplayerActive ? MULTIPLAYER_POLL_MS : IDLE_POLL_MS;
    const initialTimer = window.setTimeout(() => {
      if (document.visibilityState !== 'hidden') {
        void measureOnce();
      }
    }, 0);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        void measureOnce();
      }
    }, pollInterval);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void measureOnce();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isOnline, isMultiplayerActive, measureOnce]);

  const effectivePing = isOnline && consecutiveFailures < 2 ? pingMs : null;
  const { quality, qualityLabel } = classifyLatency(
    effectivePing,
    isOnline,
    consecutiveFailures
  );

  return {
    pingMs: effectivePing,
    quality,
    qualityLabel,
    isChecking,
    isOnline: isOnline && consecutiveFailures < 2,
    lastUpdatedAt,
    checkNow: () => {
      void measureOnce();
    },
  };
}
