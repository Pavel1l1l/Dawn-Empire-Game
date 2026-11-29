// Web Audio API synthesizer for warm tactical feedback & atmospheric grand-strategy music

type SoundChannel =
  | 'click'
  | 'order'
  | 'navalOrder'
  | 'battleStart'
  | 'capture'
  | 'provinceLost'
  | 'milestone'
  | 'warDeclared'
  | 'alertSiren'
  | 'victoryFanfare'
  | 'defeatToll';

const CHANNEL_COOLDOWNS_MS: Record<SoundChannel, number> = {
  click: 35,
  order: 75,
  navalOrder: 110,
  battleStart: 1200,
  capture: 550,
  provinceLost: 700,
  milestone: 450,
  warDeclared: 900,
  alertSiren: 1400,
  victoryFanfare: 1500,
  defeatToll: 1500,
};

const STORAGE_SFX_KEY = 'dawn_empires_sfx_volume';
const STORAGE_MUSIC_KEY = 'dawn_empires_music_volume';
const STORAGE_MUTED_KEY = 'dawn_empires_muted';

interface MusicBar {
  bass: number;
  chord: number[];
  motif: number[];
  pulse?: number[];
}

// 4 Rotating Grand-Strategy Themes (32 bars total) — uplifting, maritime, industrial, heroic
const MUSIC_THEMES: Array<{
  barDuration: number;
  bars: MusicBar[];
}> = [
  // Theme 1: Dawn Horizon (C Major / Lydian — bright, hopeful, commanding)
  {
    barDuration: 2.8,
    bars: [
      { bass: 65.41, chord: [130.81, 196.0, 246.94, 329.63], motif: [392.0, 523.25, 659.25, 587.33], pulse: [196.0, 261.63] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], motif: [493.88, 587.33, 659.25, 587.33], pulse: [246.94, 293.66] },
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], motif: [523.25, 659.25, 783.99, 659.25], pulse: [261.63, 329.63] },
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], motif: [440.0, 523.25, 659.25, 523.25], pulse: [220.0, 261.63] },
      { bass: 73.42, chord: [146.83, 220.0, 261.63, 329.63], motif: [440.0, 587.33, 659.25, 523.25], pulse: [220.0, 293.66] },
      { bass: 98.0, chord: [196.0, 261.63, 293.66, 392.0], motif: [523.25, 587.33, 783.99, 659.25], pulse: [246.94, 392.0] },
      { bass: 87.31, chord: [174.61, 220.0, 293.66, 349.23], motif: [523.25, 659.25, 587.33, 440.0], pulse: [220.0, 293.66] },
      { bass: 65.41, chord: [130.81, 196.0, 261.63, 392.0], motif: [523.25, 659.25, 783.99, 523.25], pulse: [196.0, 329.63] },
    ],
  },
  // Theme 2: Maritime Armada (G Major — adventurous naval breeze & brass cadence)
  {
    barDuration: 2.7,
    bars: [
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 369.99], motif: [392.0, 493.88, 587.33, 739.99], pulse: [196.0, 293.66] },
      { bass: 73.42, chord: [146.83, 220.0, 293.66, 369.99], motif: [587.33, 659.25, 739.99, 587.33], pulse: [220.0, 293.66] },
      { bass: 82.41, chord: [164.81, 246.94, 293.66, 392.0], motif: [493.88, 587.33, 659.25, 493.88], pulse: [246.94, 329.63] },
      { bass: 65.41, chord: [130.81, 196.0, 246.94, 329.63], motif: [523.25, 587.33, 659.25, 783.99], pulse: [196.0, 261.63] },
      { bass: 98.0, chord: [196.0, 246.94, 329.66, 392.0], motif: [587.33, 739.99, 783.99, 659.25], pulse: [246.94, 293.66] },
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], motif: [523.25, 659.25, 587.33, 493.88], pulse: [220.0, 329.63] },
      { bass: 73.42, chord: [146.83, 220.0, 261.63, 369.99], motif: [440.0, 587.33, 659.25, 739.99], pulse: [220.0, 293.66] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], motif: [587.33, 659.25, 783.99, 587.33], pulse: [196.0, 293.66] },
    ],
  },
  // Theme 3: Grand Cartography (F Major / Mixolydian — confident industrial tempo)
  {
    barDuration: 2.6,
    bars: [
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], motif: [349.23, 440.0, 523.25, 659.25], pulse: [174.61, 261.63] },
      { bass: 65.41, chord: [130.81, 196.0, 261.63, 349.23], motif: [523.25, 587.33, 659.25, 523.25], pulse: [196.0, 261.63] },
      { bass: 58.27, chord: [116.54, 174.61, 220.0, 293.66], motif: [440.0, 523.25, 587.33, 698.46], pulse: [174.61, 233.08] },
      { bass: 65.41, chord: [130.81, 196.0, 233.08, 329.63], motif: [523.25, 587.33, 523.25, 392.0], pulse: [196.0, 261.63] },
      { bass: 73.42, chord: [146.83, 220.0, 261.63, 349.23], motif: [440.0, 523.25, 698.46, 587.33], pulse: [220.0, 293.66] },
      { bass: 58.27, chord: [116.54, 174.61, 261.63, 329.63], motif: [466.16, 523.25, 587.33, 659.25], pulse: [174.61, 261.63] },
      { bass: 98.0, chord: [196.0, 233.08, 293.66, 392.0], motif: [587.33, 659.25, 587.33, 523.25], pulse: [196.0, 293.66] },
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 349.23], motif: [440.0, 523.25, 698.46, 523.25], pulse: [174.61, 261.63] },
    ],
  },
  // Theme 4: Continental Accord (D Major — triumphant diplomatic & wartime brass)
  {
    barDuration: 2.8,
    bars: [
      { bass: 73.42, chord: [146.83, 220.0, 293.66, 369.99], motif: [440.0, 587.33, 739.99, 659.25], pulse: [146.83, 220.0] },
      { bass: 110.0, chord: [220.0, 277.18, 329.63, 440.0], motif: [554.37, 659.25, 739.99, 554.37], pulse: [220.0, 329.63] },
      { bass: 123.47, chord: [246.94, 293.66, 369.99, 440.0], motif: [587.33, 739.99, 880.0, 739.99], pulse: [246.94, 369.99] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 369.99], motif: [493.88, 587.33, 739.99, 587.33], pulse: [196.0, 293.66] },
      { bass: 82.41, chord: [164.81, 246.94, 329.63, 392.0], motif: [493.88, 659.25, 783.99, 659.25], pulse: [246.94, 329.63] },
      { bass: 110.0, chord: [220.0, 277.18, 329.63, 392.0], motif: [554.37, 659.25, 880.0, 739.99], pulse: [220.0, 329.63] },
      { bass: 98.0, chord: [196.0, 246.94, 329.63, 369.99], motif: [587.33, 739.99, 659.25, 587.33], pulse: [196.0, 293.66] },
      { bass: 73.42, chord: [146.83, 220.0, 293.66, 369.99], motif: [587.33, 739.99, 880.0, 587.33], pulse: [146.83, 220.0] },
    ],
  },
];

const TOTAL_MUSIC_BARS = MUSIC_THEMES.reduce((sum, theme) => sum + theme.bars.length, 0);

function readStoredFloat(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : fallback;
  } catch {
    return fallback;
  }
}

function readStoredBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

class SoundEffects {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed: Partial<Record<SoundChannel, number>> = {};

  private _muted: boolean = readStoredBool(STORAGE_MUTED_KEY, false);
  private _sfxVolume: number = readStoredFloat(STORAGE_SFX_KEY, 0.78);
  private _musicVolume: number = readStoredFloat(STORAGE_MUSIC_KEY, 0.42);

  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextBarTime = 0;
  private musicStarted = false;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    try {
      window.localStorage.setItem(STORAGE_MUTED_KEY, String(val));
    } catch {
      // ignore storage failures
    }
    this.syncGains();
    if (!val && this._musicVolume > 0.01) {
      this.startMusic();
    }
  }

  public get sfxVolume(): number {
    return this._sfxVolume;
  }

  public setSfxVolume(val: number): void {
    this._sfxVolume = Math.max(0, Math.min(1, val));
    try {
      window.localStorage.setItem(STORAGE_SFX_KEY, String(this._sfxVolume));
    } catch {
      // ignore
    }
    this.syncGains();
  }

  public get musicVolume(): number {
    return this._musicVolume;
  }

  public setMusicVolume(val: number): void {
    this._musicVolume = Math.max(0, Math.min(1, val));
    try {
      window.localStorage.setItem(STORAGE_MUSIC_KEY, String(this._musicVolume));
    } catch {
      // ignore
    }
    this.syncGains();
    if (!this._muted && this._musicVolume > 0.01) {
      this.startMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.ctx.destination);
        this.musicGain.connect(this.ctx.destination);
        this.syncGains();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private syncGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sfxTarget = this._muted ? 0 : this._sfxVolume;
    const musicTarget = this._muted ? 0 : this._musicVolume * 0.42;
    if (this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.03);
    }
    if (this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.12);
    }
  }

  public warmUp(): void {
    if (typeof window === 'undefined') return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            this.syncGains();
            if (!this._muted && this._musicVolume > 0.01) {
              this.startMusic();
            }
          })
          .catch(() => {});
      } else if (!this._muted && this._musicVolume > 0.01) {
        this.startMusic();
      }
    } catch {
      // Ignore audio errors in restricted sandboxes
    }
  }

  public startMusic(): void {
    if (typeof window === 'undefined' || this.musicStarted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicStarted = true;
    this.nextBarTime = Math.max(ctx.currentTime + 0.08, this.nextBarTime);

    const scheduleAhead = () => {
      if (!this.ctx || !this.musicGain) return;
      if (this._muted || this._musicVolume <= 0.01 || this.ctx.state !== 'running') {
        this.nextBarTime = this.ctx.currentTime + 0.15;
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        this.nextBarTime = this.ctx.currentTime + 0.2;
        return;
      }

      if (this.nextBarTime < this.ctx.currentTime - 0.1) {
        this.nextBarTime = this.ctx.currentTime + 0.08;
      }

      while (this.nextBarTime < this.ctx.currentTime + 2.2) {
        const { theme, bar } = this.getBarAtStep(this.musicStep);
        const barDuration = theme.barDuration;
        this.scheduleMusicBar(this.ctx, this.musicGain, this.nextBarTime, barDuration, bar);
        this.nextBarTime += barDuration;
        this.musicStep = (this.musicStep + 1) % TOTAL_MUSIC_BARS;
      }
    };

    scheduleAhead();
    this.musicTimer = window.setInterval(scheduleAhead, 800);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicStarted = false;
  }

  private getBarAtStep(step: number): { theme: (typeof MUSIC_THEMES)[number]; bar: MusicBar } {
    let idx = step % TOTAL_MUSIC_BARS;
    for (const theme of MUSIC_THEMES) {
      if (idx < theme.bars.length) {
        return { theme, bar: theme.bars[idx] };
      }
      idx -= theme.bars.length;
    }
    return { theme: MUSIC_THEMES[0], bar: MUSIC_THEMES[0].bars[0] };
  }

  private scheduleMusicBar(
    ctx: AudioContext,
    dest: GainNode,
    startTime: number,
    duration: number,
    bar: MusicBar
  ): void {
    // Warm cello/horn bass foundation
    this.scheduleFilteredVoice(ctx, dest, {
      startTime,
      duration: duration + 0.25,
      freq: bar.bass,
      type: 'triangle',
      peakGain: 0.125,
      filterFreq: 240,
      attack: 0.32,
      release: 0.75,
    });

    // Bright orchestral string/brass pad chord
    bar.chord.forEach((freq, idx) => {
      this.scheduleFilteredVoice(ctx, dest, {
        startTime: startTime + idx * 0.045,
        duration: duration + 0.2,
        freq,
        type: idx % 2 === 0 ? 'sine' : 'triangle',
        peakGain: 0.046,
        filterFreq: 760,
        attack: 0.42,
        release: 0.9,
      });
    });

    // Rhythmic mid-bar pulse for forward strategic momentum
    if (bar.pulse) {
      bar.pulse.forEach((freq, idx) => {
        const pulseStart = startTime + (idx === 0 ? 0.32 : duration * 0.54);
        this.scheduleFilteredVoice(ctx, dest, {
          startTime: pulseStart,
          duration: duration * 0.42,
          freq,
          type: 'triangle',
          peakGain: 0.032,
          filterFreq: 560,
          attack: 0.06,
          release: 0.45,
        });
      });
    }

    // Crisp melodic figure across 4 beats
    const beatStep = (duration - 0.35) / Math.max(1, bar.motif.length);
    bar.motif.forEach((freq, idx) => {
      const noteStart = startTime + 0.18 + idx * beatStep;
      this.scheduleFilteredVoice(ctx, dest, {
        startTime: noteStart,
        duration: Math.min(1.05, beatStep * 1.35),
        freq,
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        peakGain: 0.046,
        filterFreq: 1650,
        attack: 0.035,
        release: 0.58,
      });
    });
  }

  private scheduleFilteredVoice(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      startTime: number;
      duration: number;
      freq: number;
      type: OscillatorType;
      peakGain: number;
      filterFreq: number;
      attack: number;
      release: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, opts.startTime);

    const endTime = opts.startTime + opts.duration;
    const attackEnd = Math.min(opts.startTime + opts.attack, endTime - 0.05);
    const releaseStart = Math.max(attackEnd, endTime - opts.release);

    gain.gain.setValueAtTime(0.0001, opts.startTime);
    gain.gain.linearRampToValueAtTime(opts.peakGain, attackEnd);
    gain.gain.setValueAtTime(opts.peakGain, releaseStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(opts.startTime);
    osc.stop(endTime + 0.03);
  }

  private canPlay(channel: SoundChannel): boolean {
    if (this._muted || this._sfxVolume <= 0.01 || typeof window === 'undefined') return false;
    const now = performance.now();
    const prev = this.lastPlayed[channel] ?? 0;
    if (now - prev < CHANNEL_COOLDOWNS_MS[channel]) {
      return false;
    }
    this.lastPlayed[channel] = now;
    return true;
  }

  private withReadyContext(
    channel: SoundChannel,
    render: (ctx: AudioContext, dest: GainNode, now: number) => void
  ): void {
    if (!this.canPlay(channel)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain) return;

      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (!this._muted && ctx.state === 'running' && this.sfxGain) {
              this.syncGains();
              if (!this.musicStarted && this._musicVolume > 0.01) {
                this.startMusic();
              }
              render(ctx, this.sfxGain, ctx.currentTime);
            }
          })
          .catch(() => {});
        return;
      }

      if (!this.musicStarted && this._musicVolume > 0.01) {
        this.startMusic();
      }
      render(ctx, this.sfxGain, ctx.currentTime);
    } catch {
      // Ignore audio errors in restricted sandboxes
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    filterFreq: number,
    peakGain: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private scheduleTone(
    ctx: AudioContext,
    dest: AudioNode,
    options: {
      startTime: number;
      duration: number;
      freqStart: number;
      freqEnd?: number;
      type: OscillatorType;
      peakGain: number;
      filterFreq?: number;
      attack?: number;
    }
  ): void {
    const {
      startTime,
      duration,
      freqStart,
      freqEnd = freqStart,
      type,
      peakGain,
      filterFreq,
      attack = 0.008,
    } = options;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public click(): void {
    this.withReadyContext('click', (ctx, dest, now) => {
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.042,
        freqStart: 680,
        freqEnd: 340,
        type: 'triangle',
        peakGain: 0.06,
        filterFreq: 1700,
        attack: 0.004,
      });
    });
  }

  public order(): void {
    this.withReadyContext('order', (ctx, dest, now) => {
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.075,
        freqStart: 329.63,
        type: 'triangle',
        peakGain: 0.065,
        filterFreq: 1450,
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.052,
        duration: 0.12,
        freqStart: 440,
        type: 'sine',
        peakGain: 0.075,
      });
    });
  }

  public navalOrder(): void {
    this.withReadyContext('navalOrder', (ctx, dest, now) => {
      // Deep maritime brass horn + crisp sonar ping
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.24,
        freqStart: 146.83,
        freqEnd: 164.81,
        type: 'triangle',
        peakGain: 0.085,
        filterFreq: 540,
        attack: 0.025,
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.09,
        duration: 0.22,
        freqStart: 587.33,
        type: 'sine',
        peakGain: 0.065,
        filterFreq: 1900,
        attack: 0.01,
      });
    });
  }

  public battleStart(): void {
    this.withReadyContext('battleStart', (ctx, dest, now) => {
      // Distant artillery cannon thump + muffled percussion burst
      this.scheduleNoiseBurst(ctx, dest, now, 0.28, 340, 0.095);
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.24,
        freqStart: 112,
        freqEnd: 38,
        type: 'triangle',
        peakGain: 0.11,
        filterFreq: 260,
        attack: 0.006,
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.06,
        duration: 0.18,
        freqStart: 146.83,
        freqEnd: 73.42,
        type: 'sine',
        peakGain: 0.055,
        filterFreq: 320,
      });
    });
  }

  public capture(): void {
    this.withReadyContext('capture', (ctx, dest, now) => {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, dest, {
          startTime: now + idx * 0.065,
          duration: idx === 3 ? 0.28 : 0.17,
          freqStart: freq,
          type: 'triangle',
          peakGain: 0.075,
          filterFreq: 2300,
        });
      });
    });
  }

  public provinceLost(): void {
    this.withReadyContext('provinceLost', (ctx, dest, now) => {
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.16,
        freqStart: 233.08,
        freqEnd: 207.65,
        type: 'triangle',
        peakGain: 0.08,
        filterFreq: 680,
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.11,
        duration: 0.26,
        freqStart: 174.61,
        freqEnd: 146.83,
        type: 'triangle',
        peakGain: 0.08,
        filterFreq: 520,
      });
    });
  }

  public milestone(): void {
    this.withReadyContext('milestone', (ctx, dest, now) => {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, dest, {
          startTime: now + idx * 0.055,
          duration: 0.24,
          freqStart: freq,
          type: idx === 0 ? 'sine' : 'triangle',
          peakGain: 0.068,
          filterFreq: 2400,
        });
      });
    });
  }

  public warDeclared(): void {
    this.withReadyContext('warDeclared', (ctx, dest, now) => {
      this.scheduleNoiseBurst(ctx, dest, now, 0.22, 260, 0.07);
      const notes = [196, 174.61, 130.81];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, dest, {
          startTime: now + idx * 0.11,
          duration: 0.26,
          freqStart: freq,
          type: 'sawtooth',
          peakGain: 0.065,
          filterFreq: 460,
          attack: 0.018,
        });
      });
    });
  }

  public alertSiren(): void {
    this.withReadyContext('alertSiren', (ctx, dest, now) => {
      this.scheduleTone(ctx, dest, {
        startTime: now,
        duration: 0.12,
        freqStart: 523.25,
        type: 'triangle',
        peakGain: 0.075,
        filterFreq: 1350,
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.115,
        duration: 0.18,
        freqStart: 392.0,
        type: 'triangle',
        peakGain: 0.075,
        filterFreq: 1100,
      });
    });
  }

  public victoryFanfare(): void {
    this.withReadyContext('victoryFanfare', (ctx, dest, now) => {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, dest, {
          startTime: now + idx * 0.09,
          duration: idx === 3 ? 0.45 : 0.18,
          freqStart: freq,
          type: 'triangle',
          peakGain: 0.085,
          filterFreq: 2600,
        });
      });
      this.scheduleTone(ctx, dest, {
        startTime: now + 0.27,
        duration: 0.45,
        freqStart: 392.0,
        type: 'sine',
        peakGain: 0.07,
      });
    });
  }

  public defeatToll(): void {
    this.withReadyContext('defeatToll', (ctx, dest, now) => {
      const notes = [220.0, 196.0, 146.83];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, dest, {
          startTime: now + idx * 0.17,
          duration: 0.36,
          freqStart: freq,
          type: 'triangle',
          peakGain: 0.085,
          filterFreq: 560,
          attack: 0.02,
        });
      });
    });
  }
}

export const soundFx = new SoundEffects();
