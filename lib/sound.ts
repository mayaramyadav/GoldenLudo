'use client';

export type SoundThemeId = 'royal-harpsichord' | 'classic-wood' | 'brass-bell';

export interface SoundThemePreset {
  id: SoundThemeId;
  name: string;
  tagline: string;
  accentLabel: string;
}

export const DEFAULT_SOUND_THEME: SoundThemeId = 'classic-wood';

export const VALID_SOUND_THEMES: SoundThemeId[] = [
  'royal-harpsichord',
  'classic-wood',
  'brass-bell',
];

export const SOUND_THEMES: SoundThemePreset[] = [
  {
    id: 'royal-harpsichord',
    name: 'Royal Harpsichord',
    tagline: 'Plucked baroque strings & gilded courtly arpeggios',
    accentLabel: 'Baroque',
  },
  {
    id: 'classic-wood',
    name: 'Classic Wood',
    tagline: 'Carved walnut clicks, warm marimba hops & wooden dice cup',
    accentLabel: 'Tabletop',
  },
  {
    id: 'brass-bell',
    name: 'Brass & Bell',
    tagline: 'Resonant ceremonial chimes, temple bells & heraldic horns',
    accentLabel: 'Ceremonial',
  },
];

export function sanitizeSoundTheme(raw?: unknown): SoundThemeId {
  if (typeof raw === 'string' && VALID_SOUND_THEMES.includes(raw as SoundThemeId)) {
    return raw as SoundThemeId;
  }
  return DEFAULT_SOUND_THEME;
}

const MUTE_KEY = 'loodu_royale_muted';
const SOUND_THEME_KEY = 'loodu_royale_sound_theme';

class TabletopSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private theme: SoundThemeId = DEFAULT_SOUND_THEME;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = window.localStorage.getItem(MUTE_KEY) === 'true';
      this.theme = sanitizeSoundTheme(window.localStorage.getItem(SOUND_THEME_KEY));
    }
  }

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined' || this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MUTE_KEY, String(val));
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.playTap();
    return this.muted;
  }

  public getTheme(): SoundThemeId {
    return this.theme;
  }

  public setTheme(next: SoundThemeId): SoundThemeId {
    const safe = sanitizeSoundTheme(next);
    this.theme = safe;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SOUND_THEME_KEY, safe);
    }
    return safe;
  }

  /** Plucked harpsichord voice: sawtooth + octave shimmer through falling low-pass filter */
  private triggerHarpsichordNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    amplitude = 0.09
  ): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.6, startTime);
    filter.frequency.setValueAtTime(Math.min(5400, freq * 6.5), startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(420, freq * 1.45),
      startTime + duration
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(amplitude, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.setValueAtTime(freq, startTime);

    const oscOctave = ctx.createOscillator();
    oscOctave.type = 'triangle';
    oscOctave.frequency.setValueAtTime(freq * 2, startTime);
    const octaveGain = ctx.createGain();
    octaveGain.gain.setValueAtTime(0.32, startTime);

    oscMain.connect(filter);
    oscOctave.connect(octaveGain);
    octaveGain.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    oscMain.start(startTime);
    oscOctave.start(startTime);
    oscMain.stop(startTime + duration + 0.025);
    oscOctave.stop(startTime + duration + 0.025);
  }

  /** Resonant bell partial voice: fundamental + harmonic + 2.756x metallic overtone */
  private triggerBellNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    amplitude = 0.1
  ): void {
    const partials: Array<{ ratio: number; weight: number; decayScale: number }> = [
      { ratio: 1, weight: 1, decayScale: 1 },
      { ratio: 2, weight: 0.42, decayScale: 0.72 },
      { ratio: 2.756, weight: 0.24, decayScale: 0.5 },
    ];

    partials.forEach(({ ratio, weight, decayScale }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, startTime);
      const d = Math.max(0.06, duration * decayScale);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(amplitude * weight, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + d + 0.02);
    });
  }

  /** Warm brass horn voice: detuned sawtooth through mellow swelling filter */
  private triggerBrassNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    amplitude = 0.095
  ): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.4, startTime);
    filter.frequency.setValueAtTime(Math.max(380, freq * 1.6), startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.min(3600, freq * 4.2),
      startTime + Math.min(0.06, duration * 0.28)
    );
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(460, freq * 1.9),
      startTime + duration
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(amplitude, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    const oscWarm = ctx.createOscillator();
    oscWarm.type = 'triangle';
    oscWarm.frequency.setValueAtTime(freq * 1.003, startTime);

    osc.connect(filter);
    oscWarm.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    osc.start(startTime);
    oscWarm.start(startTime);
    osc.stop(startTime + duration + 0.03);
    oscWarm.stop(startTime + duration + 0.03);
  }

  /** Signature 3-note audio preview for the chosen Sound Theme */
  public playThemePreview(themeOverride?: SoundThemeId): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const preset = themeOverride ? sanitizeSoundTheme(themeOverride) : this.theme;
    const now = ctx.currentTime;

    if (preset === 'royal-harpsichord') {
      // Baroque D-major harpsichord flourish
      [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.075, 0.34, 0.095);
      });
      return;
    }

    if (preset === 'brass-bell') {
      // Heraldic brass fifth + bright ceremonial bell strike
      this.triggerBrassNote(ctx, 392.0, now, 0.28, 0.09);
      this.triggerBrassNote(ctx, 587.33, now + 0.09, 0.36, 0.095);
      this.triggerBellNote(ctx, 1174.66, now + 0.19, 0.48, 0.09);
      return;
    }

    // Classic Wood: warm marimba-walnut triad
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t + 0.16);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  /** Button click / UI tap */
  public playTap(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(ctx, 783.99, now, 0.085, 0.07);
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 1046.5, now, 0.095, 0.06);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Dice cup rattle & settle */
  public playDiceRoll(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clacks = [0, 0.055, 0.115, 0.18, 0.26, 0.34];

    if (this.theme === 'royal-harpsichord') {
      const notes = [440, 493.88, 554.37, 587.33, 659.25, 739.99];
      clacks.forEach((offset, idx) => {
        this.triggerHarpsichordNote(
          ctx,
          notes[idx % notes.length],
          now + offset,
          idx === clacks.length - 1 ? 0.16 : 0.075,
          idx === clacks.length - 1 ? 0.095 : 0.06
        );
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      const chimes = [523.25, 659.25, 587.33, 783.99, 698.46, 880];
      clacks.forEach((offset, idx) => {
        this.triggerBellNote(
          ctx,
          chimes[idx % chimes.length],
          now + offset,
          idx === clacks.length - 1 ? 0.19 : 0.08,
          idx === clacks.length - 1 ? 0.085 : 0.05
        );
      });
      return;
    }

    clacks.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 260 + ((idx * 73) % 190);
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.04);
      const amp = idx === clacks.length - 1 ? 0.16 : 0.09;
      gain.gain.setValueAtTime(amp, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  /** Golden chime when rolling a 6 */
  public playSixBonus(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      [587.33, 739.99, 880].forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.065, 0.3, 0.095);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 783.99, now, 0.34, 0.095);
      this.triggerBellNote(ctx, 1174.66, now + 0.08, 0.42, 0.1);
      return;
    }

    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.13, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.26);
    });
  }

  /** Ascending token hop */
  public playTokenHop(stepIndex: number): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      const baroqueScale = [523.25, 587.33, 659.25, 739.99, 783.99, 880, 987.77];
      const freq = baroqueScale[Math.min(stepIndex, baroqueScale.length - 1)];
      this.triggerHarpsichordNote(ctx, freq, now, 0.12, 0.078);
      return;
    }

    if (this.theme === 'brass-bell') {
      const bellScale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
      const freq = bellScale[Math.min(stepIndex, bellScale.length - 1)];
      this.triggerBellNote(ctx, freq, now, 0.14, 0.07);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const pitch = 380 + Math.min(stepIndex, 6) * 48;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.18, now + 0.04);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Safe star harmonic shimmer */
  public playSafeStar(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.05, 0.3, 0.075);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      [659.25, 880, 1318.51].forEach((freq, i) => {
        this.triggerBellNote(ctx, freq, now + i * 0.06, 0.38, 0.075);
      });
      return;
    }

    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.09, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  /** Opponent capture impact & retreat cue */
  public playCapture(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      // Dramatic baroque descending minor arpeggio
      [622.25, 523.25, 440, 311.13].forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.055, 0.26, 0.1);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      // Low brass blast + gong-like toll
      this.triggerBrassNote(ctx, 196, now, 0.32, 0.13);
      this.triggerBrassNote(ctx, 146.83, now + 0.07, 0.36, 0.12);
      this.triggerBellNote(ctx, 329.63, now + 0.04, 0.42, 0.08);
      return;
    }

    // Impact thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(175, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.19);

    // Retreat slide
    const slide = ctx.createOscillator();
    const slideGain = ctx.createGain();
    slide.type = 'sawtooth';
    slide.frequency.setValueAtTime(640, now + 0.06);
    slide.frequency.exponentialRampToValueAtTime(190, now + 0.32);
    slideGain.gain.setValueAtTime(0.07, now + 0.06);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    slide.connect(slideGain);
    slideGain.connect(ctx.destination);
    slide.start(now + 0.06);
    slide.stop(now + 0.35);
  }

  /** Chord when crowning a token home */
  public playHomeCrown(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.06, 0.4, 0.095);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        this.triggerBrassNote(ctx, freq, now + i * 0.075, 0.36, 0.09);
      });
      this.triggerBellNote(ctx, 1046.5, now + 0.22, 0.52, 0.1);
      return;
    }

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.12, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.38);
    });
  }

  /** Celebratory fanfare on victory */
  public playVictoryFanfare(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { f: 523.25, t: 0, d: 0.18 },
      { f: 659.25, t: 0.14, d: 0.18 },
      { f: 783.99, t: 0.28, d: 0.2 },
      { f: 1046.5, t: 0.44, d: 0.6 },
    ];

    if (this.theme === 'royal-harpsichord') {
      notes.forEach(({ f, t, d }) => {
        this.triggerHarpsichordNote(ctx, f, now + t, d + 0.15, 0.1);
      });
      this.triggerHarpsichordNote(ctx, 1318.51, now + 0.52, 0.62, 0.08);
      return;
    }

    if (this.theme === 'brass-bell') {
      notes.forEach(({ f, t, d }) => {
        this.triggerBrassNote(ctx, f, now + t, d + 0.06, 0.1);
      });
      this.triggerBellNote(ctx, 1046.5, now + 0.44, 0.72, 0.1);
      this.triggerBellNote(ctx, 1567.98, now + 0.54, 0.64, 0.07);
      return;
    }

    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.15, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + d + 0.02);
    });
  }

  /** Grand Royal Heritage fanfare with golden firework bursts for 3+ win streaks */
  public playRoyalStreakFanfare(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const melody = [
      { f: 523.25, t: 0, d: 0.16 },
      { f: 659.25, t: 0.12, d: 0.16 },
      { f: 783.99, t: 0.24, d: 0.18 },
      { f: 1046.5, t: 0.38, d: 0.3 },
      { f: 783.99, t: 0.62, d: 0.16 },
      { f: 1046.5, t: 0.74, d: 0.8 },
      { f: 1318.51, t: 0.74, d: 0.8 },
      { f: 1567.98, t: 0.78, d: 0.76 },
    ];

    if (this.theme === 'royal-harpsichord') {
      melody.forEach(({ f, t, d }) => {
        this.triggerHarpsichordNote(ctx, f, now + t, d, 0.09);
      });
    } else if (this.theme === 'brass-bell') {
      melody.forEach(({ f, t, d }, idx) => {
        if (idx >= 5) {
          this.triggerBellNote(ctx, f, now + t, d, 0.085);
        } else {
          this.triggerBrassNote(ctx, f, now + t, d, 0.095);
        }
      });
    } else {
      melody.forEach(({ f, t, d }, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx >= 5 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f, now + t);
        const amp = idx >= 5 ? 0.11 : 0.085;
        gain.gain.setValueAtTime(amp, now + t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + d + 0.03);
      });
    }

    // Subtle warm firework shell pops & champagne sparkle chimes
    const burstTimes = [0.42, 0.88, 1.32];
    burstTimes.forEach((offset, idx) => {
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(160 + idx * 24, now + offset);
      pop.frequency.exponentialRampToValueAtTime(48, now + offset + 0.12);
      popGain.gain.setValueAtTime(0.14, now + offset);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      pop.start(now + offset);
      pop.stop(now + offset + 0.15);

      [1760, 2093, 2637].forEach((freq, sIdx) => {
        const spark = ctx.createOscillator();
        const sparkGain = ctx.createGain();
        spark.type = 'sine';
        const st = now + offset + 0.05 + sIdx * 0.045;
        spark.frequency.setValueAtTime(freq + idx * 90, st);
        sparkGain.gain.setValueAtTime(0.04, st);
        sparkGain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        spark.connect(sparkGain);
        sparkGain.connect(ctx.destination);
        spark.start(st);
        spark.stop(st + 0.24);
      });
    });
  }

  /** Ascending golden coronation fanfare when crossing a new Trophy Tier threshold */
  public playTierPromotionFanfare(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const arpeggio = [
      { f: 523.25, t: 0, d: 0.18, amp: 0.11 },
      { f: 659.25, t: 0.09, d: 0.18, amp: 0.11 },
      { f: 783.99, t: 0.18, d: 0.2, amp: 0.12 },
      { f: 987.77, t: 0.27, d: 0.22, amp: 0.12 },
      { f: 1046.5, t: 0.38, d: 0.72, amp: 0.12 },
      { f: 1318.51, t: 0.4, d: 0.7, amp: 0.085 },
      { f: 1567.98, t: 0.44, d: 0.68, amp: 0.075 },
      { f: 2093.0, t: 0.52, d: 0.55, amp: 0.05 },
    ];

    if (this.theme === 'royal-harpsichord') {
      arpeggio.forEach(({ f, t, d, amp }) => {
        this.triggerHarpsichordNote(ctx, f, now + t, d, amp * 0.85);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      arpeggio.forEach(({ f, t, d, amp }, idx) => {
        if (idx < 4) {
          this.triggerBrassNote(ctx, f, now + t, d, amp * 0.85);
        } else {
          this.triggerBellNote(ctx, f, now + t, d, amp * 0.85);
        }
      });
      return;
    }

    arpeggio.forEach(({ f, t, d, amp }, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 5 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(amp, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + d + 0.03);
    });
  }

  /** Subtle pop when an emote arrives */
  public playEmotePop(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(ctx, 880, now, 0.11, 0.065);
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 987.77, now, 0.15, 0.065);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Crisp clock tick for final 5 seconds of an online turn */
  public playTimerTick(urgent = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(
        ctx,
        urgent ? 1046.5 : 783.99,
        now,
        0.07,
        urgent ? 0.07 : 0.045
      );
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(
        ctx,
        urgent ? 1318.51 : 987.77,
        now,
        0.09,
        urgent ? 0.065 : 0.04
      );
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 660, now);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 620 : 480, now + 0.045);
    gain.gain.setValueAtTime(urgent ? 0.08 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Peg click during Daily Spin Wheel rotation */
  public playWheelTick(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(ctx, 932.33, now, 0.055, 0.065);
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 1396.91, now, 0.07, 0.055);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /** Shimmering relic activation for Shield, Boost, or Reroll power-ups */
  public playPowerUp(kind: 'shield' | 'boost' | 'reroll'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord =
      kind === 'shield'
        ? [440, 554.37, 659.25]
        : kind === 'boost'
          ? [523.25, 783.99, 1046.5]
          : [587.33, 739.99, 880];

    if (this.theme === 'royal-harpsichord') {
      chord.forEach((freq, i) => {
        this.triggerHarpsichordNote(ctx, freq, now + i * 0.05, 0.28, 0.09);
      });
      return;
    }

    if (this.theme === 'brass-bell') {
      chord.forEach((freq, i) => {
        this.triggerBellNote(ctx, freq * 1.25, now + i * 0.055, 0.34, 0.08);
      });
      return;
    }

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.11, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.26);
    });
  }

  /** Metallic deflection clang when a Shield absorbs an opponent capture */
  public playShieldBlock(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 1174.66, now, 0.3, 0.1);
      this.triggerBellNote(ctx, 739.99, now + 0.045, 0.28, 0.09);
      return;
    }

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(ctx, 987.77, now, 0.2, 0.095);
      this.triggerHarpsichordNote(ctx, 659.25, now + 0.04, 0.22, 0.085);
      return;
    }

    [980, 620].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + idx * 0.04 + 0.16);
      gain.gain.setValueAtTime(0.12, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.2);
    });
  }

  /** Gentle chat arrival chime */
  public playChatPing(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.theme === 'royal-harpsichord') {
      this.triggerHarpsichordNote(ctx, 783.99, now, 0.12, 0.06);
      this.triggerHarpsichordNote(ctx, 1046.5, now + 0.05, 0.14, 0.055);
      return;
    }

    if (this.theme === 'brass-bell') {
      this.triggerBellNote(ctx, 1046.5, now, 0.18, 0.06);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.065);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const soundEngine = new TabletopSoundEngine();
