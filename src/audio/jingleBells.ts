// Pure Web Audio API warm Christmas Jingle Bells synthesizer + gift unwrapping chimes.
// Zero external MP3 dependencies so audio loads instantly with zero 404s.

type NoteTuple = [freq: number, beats: number];

// Frequencies (Hz) in warm F major / C major celesta register (G4 = 392)
const NOTE = {
  REST: 0,
  C3: 130.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
};

// Classic Jingle Bells Chorus + Verse melody in F major (cozy, bright, warm)
const MELODY: NoteTuple[] = [
  // Chorus: Jingle bells, jingle bells, jingle all the way
  [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 2],
  [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 2],
  [NOTE.A4, 1], [NOTE.C5, 1], [NOTE.F4, 1.5], [NOTE.G4, 0.5],
  [NOTE.A4, 4],
  // Oh what fun it is to ride
  [NOTE.Bb4, 1], [NOTE.Bb4, 1], [NOTE.Bb4, 1.5], [NOTE.Bb4, 0.5],
  [NOTE.Bb4, 1], [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 0.5], [NOTE.A4, 0.5],
  [NOTE.A4, 1], [NOTE.G4, 1], [NOTE.G4, 1], [NOTE.A4, 1],
  [NOTE.G4, 2], [NOTE.C5, 2],
  // Second half chorus
  [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 2],
  [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 2],
  [NOTE.A4, 1], [NOTE.C5, 1], [NOTE.F4, 1.5], [NOTE.G4, 0.5],
  [NOTE.A4, 4],
  [NOTE.Bb4, 1], [NOTE.Bb4, 1], [NOTE.Bb4, 1.5], [NOTE.Bb4, 0.5],
  [NOTE.Bb4, 1], [NOTE.A4, 1], [NOTE.A4, 1], [NOTE.A4, 0.5], [NOTE.A4, 0.5],
  [NOTE.C5, 1], [NOTE.C5, 1], [NOTE.Bb4, 1], [NOTE.G4, 1],
  [NOTE.F4, 4],
  // Gentle music-box verse: Dashing through the snow
  [NOTE.C4, 1], [NOTE.A4, 1], [NOTE.G4, 1], [NOTE.F4, 1],
  [NOTE.C4, 3], [NOTE.C4, 1],
  [NOTE.C4, 1], [NOTE.A4, 1], [NOTE.G4, 1], [NOTE.F4, 1],
  [NOTE.D4, 4],
  [NOTE.D4, 1], [NOTE.Bb4, 1], [NOTE.A4, 1], [NOTE.G4, 1],
  [NOTE.E4, 3], [NOTE.E4, 1],
  [NOTE.C5, 1], [NOTE.C5, 1], [NOTE.Bb4, 1], [NOTE.G4, 1],
  [NOTE.A4, 4],
  [NOTE.C4, 1], [NOTE.A4, 1], [NOTE.G4, 1], [NOTE.F4, 1],
  [NOTE.C4, 4],
  [NOTE.C4, 1], [NOTE.A4, 1], [NOTE.G4, 1], [NOTE.F4, 1],
  [NOTE.D4, 3], [NOTE.D4, 1],
  [NOTE.D4, 1], [NOTE.Bb4, 1], [NOTE.A4, 1], [NOTE.G4, 1],
  [NOTE.C5, 1], [NOTE.C5, 1], [NOTE.C5, 1], [NOTE.C5, 1],
  [NOTE.D5, 1], [NOTE.C5, 1], [NOTE.Bb4, 1], [NOTE.G4, 1],
  [NOTE.F4, 4],
];

// Soft warm chord accompaniment (1 chord per 4 beats)
const CHORDS: number[][] = [
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.G3, NOTE.Bb3, NOTE.D4],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  // Verse
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.F3, NOTE.A3, NOTE.C4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.Bb3, NOTE.D4, NOTE.F4],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.C3, NOTE.G3, NOTE.Bb3],
  [NOTE.F3, NOTE.A3, NOTE.C4],
];

class JingleBellsEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timer: number | null = null;
  private isPlaying = false;
  private isMuted = false;
  private nextNoteTime = 0;
  private noteIndex = 0;
  private beatCursor = 0;
  private lastChordBar = -1;
  private lastBellBeat = -1;

  private readonly bpm = 122;
  private readonly beatSec = 60 / 122;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.34;
      this.masterGain.connect(this.ctx.destination);

      // Build soft filtered-noise buffer for subtle sleigh bell shimmer
      const len = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private scheduleMusicBoxNote(freq: number, start: number, dur: number): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || freq <= 0) return;

    // Warm celesta fundamental
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);

    // Subtle bell overtone
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, start);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, start);
    g1.gain.linearRampToValueAtTime(0.32, start + 0.015);
    g1.gain.exponentialRampToValueAtTime(0.001, start + Math.min(dur * 1.4, 2.2));

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, start);
    g2.gain.linearRampToValueAtTime(0.075, start + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.001, start + Math.min(dur * 0.75, 0.9));

    osc1.connect(g1).connect(out);
    osc2.connect(g2).connect(out);
    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + Math.min(dur * 1.45, 2.3));
    osc2.stop(start + Math.min(dur * 0.8, 0.95));
  }

  private scheduleChord(freqs: number[], start: number): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.connect(out);

    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, start + this.beatSec * 4.1);
      osc.connect(gain).connect(filter);
      osc.start(start);
      osc.stop(start + this.beatSec * 4.2);
    });
  }

  private scheduleSleighBell(start: number, accent: boolean): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = accent ? 6800 : 5400;
    bp.Q.value = 4.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.055 : 0.03, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.12);

    src.connect(bp).connect(gain).connect(out);
    src.start(start);
  }

  private scheduler(): void {
    if (!this.isPlaying || !this.ctx) return;
    const lookahead = 0.22;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const [freq, beats] = MELODY[this.noteIndex % MELODY.length];
      const dur = beats * this.beatSec;

      const bar = Math.floor(this.beatCursor / 4);
      if (bar !== this.lastChordBar) {
        this.lastChordBar = bar;
        this.scheduleChord(CHORDS[bar % CHORDS.length], this.nextNoteTime);
      }

      const wholeBeat = Math.floor(this.beatCursor);
      if (wholeBeat !== this.lastBellBeat) {
        this.lastBellBeat = wholeBeat;
        this.scheduleSleighBell(this.nextNoteTime, wholeBeat % 2 === 0);
      }

      this.scheduleMusicBoxNote(freq, this.nextNoteTime, dur);

      this.nextNoteTime += dur;
      this.beatCursor += beats;
      this.noteIndex = (this.noteIndex + 1) % MELODY.length;

      if (this.noteIndex === 0) {
        this.beatCursor = 0;
        this.lastChordBar = -1;
        this.lastBellBeat = -1;
      }
    }
  }

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.nextNoteTime = ctx.currentTime + 0.08;
      this.timer = window.setInterval(() => this.scheduler(), 65);
    }
    return true;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, now, 0.06);
    }
    if (!muted && !this.isPlaying) {
      this.start();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public playOpenChime(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.F5, NOTE.G5];
    notes.forEach((f, i) => {
      this.scheduleMusicBoxNote(f, now + i * 0.085, 0.9);
    });
  }

  public playSoftChime(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    this.scheduleMusicBoxNote(NOTE.C5, now, 0.65);
    this.scheduleMusicBoxNote(NOTE.F5, now + 0.07, 0.85);
  }

  /**
   * Gentle formant-filtered Web Audio API cat meow synthesizer (zero external MP3s).
   */
  public playMeow(style: 'happy' | 'curious' | 'sleepy' = 'happy'): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const dur = style === 'sleepy' ? 0.56 : style === 'curious' ? 0.44 : 0.52;
    const startF = style === 'sleepy' ? 390 : style === 'curious' ? 500 : 540;
    const peakF = style === 'sleepy' ? 470 : style === 'curious' ? 760 : 720;
    const endF = style === 'sleepy' ? 310 : style === 'curious' ? 610 : 410;
    const peakGain = style === 'sleepy' ? 0.19 : 0.34;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(peakF, now + dur * 0.28);
    osc.frequency.exponentialRampToValueAtTime(endF, now + dur);

    osc2.frequency.setValueAtTime(startF * 2.01, now);
    osc2.frequency.exponentialRampToValueAtTime(peakF * 2.0, now + dur * 0.28);
    osc2.frequency.exponentialRampToValueAtTime(endF * 1.98, now + dur);

    // Sweeping vocal formant filter ("m-e-o-w")
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(style === 'sleepy' ? 1120 : 1820, now + dur * 0.3);
    filter.frequency.exponentialRampToValueAtTime(style === 'sleepy' ? 780 : 940, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + dur * 0.12);
    gain.gain.setValueAtTime(peakGain * 0.9, now + dur * 0.38);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const jingleBells = new JingleBellsEngine();
