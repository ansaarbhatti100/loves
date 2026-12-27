/**
 * Lightweight zero-dependency romantic music engine.
 * Plays an optional user-provided MP3 (via upload or /audio/music.mp3),
 * or falls back seamlessly to a warm synthesized music-box/piano progression.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private loopTimer: number | null = null;
  private step = 0;
  private customAudio: HTMLAudioElement | null = null;
  private customUrl: string | null = null;

  // Warm romantic arpeggio progression (Fmaj7 - Dm7 - Bbmaj7 - C7)
  private readonly notes = [
    349.23, 440.0, 523.25, 659.25, 523.25, 440.0,
    293.66, 349.23, 440.0, 523.25, 440.0, 349.23,
    233.08, 293.66, 349.23, 440.0, 349.23, 293.66,
    261.63, 329.63, 392.0, 523.25, 392.0, 329.63,
  ];

  public get playing(): boolean {
    return this.isPlaying;
  }

  public setCustomTrack(url: string): void {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    this.customUrl = url;
    if (this.isPlaying) {
      this.stopSynth();
      this.startCustomAudio();
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  public start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    if (this.customUrl) {
      this.startCustomAudio();
    } else {
      this.startSynth();
    }
  }

  public stop(): void {
    this.isPlaying = false;
    this.stopSynth();
    if (this.customAudio) {
      this.customAudio.pause();
    }
  }

  private startCustomAudio(): void {
    if (!this.customUrl) return;
    if (!this.customAudio) {
      this.customAudio = new Audio(this.customUrl);
      this.customAudio.loop = true;
      this.customAudio.volume = 0.55;
    }
    this.customAudio.play().catch(() => {
      // Fallback to synth if audio fails
      this.startSynth();
    });
  }

  private startSynth(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.loopTimer !== null) return;

    const tickNote = () => {
      if (!this.isPlaying || !this.ctx || this.customUrl) return;
      const freq = this.notes[this.step % this.notes.length];
      this.playSoftBell(freq, 0.06, 1.35);
      if (this.step % 6 === 0) {
        this.playSoftBell(freq * 0.5, 0.045, 2.1);
      }
      this.step += 1;
    };

    tickNote();
    this.loopTimer = window.setInterval(tickNote, 430);
  }

  private stopSynth(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private playSoftBell(freq: number, volume: number, duration: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.15, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  public playPop(high = false): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.playSoftBell(high ? 698.46 : 493.88, 0.05, 0.28);
  }
}
