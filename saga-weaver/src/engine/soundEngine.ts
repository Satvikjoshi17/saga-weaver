class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    startDelay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    gainPeak = 0.12,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start();
    source.stop(ctx.currentTime + duration);
  }

  public playQuillScratch(): void {
    this.playNoise(0.07, 'bandpass', 2400, 0.09);
    this.playTone(900, 1400, 0.06, 'triangle', 0.05);
  }

  public playInkSplash(): void {
    this.playTone(280, 620, 0.11, 'sine', 0.14);
    this.playTone(540, 210, 0.14, 'triangle', 0.1, 0.04);
  }

  public playBounceBoing(): void {
    this.playTone(170, 520, 0.18, 'sine', 0.16);
    this.playTone(340, 680, 0.12, 'triangle', 0.08, 0.06);
  }

  public playIceFreeze(): void {
    this.playTone(880, 1320, 0.12, 'sine', 0.1);
    this.playTone(1174, 1760, 0.16, 'triangle', 0.09, 0.05);
  }

  public playSteamHiss(): void {
    this.playNoise(0.38, 'highpass', 1800, 0.14);
    this.playTone(420, 260, 0.2, 'sine', 0.05);
  }

  public playWallSmash(): void {
    this.playNoise(0.22, 'lowpass', 520, 0.22);
    this.playTone(140, 42, 0.22, 'sawtooth', 0.18);
  }

  public playBossScramble(): void {
    this.playTone(440, 180, 0.24, 'sawtooth', 0.12);
    this.playTone(310, 620, 0.22, 'square', 0.08, 0.08);
  }

  public playDamage(): void {
    this.playTone(190, 70, 0.18, 'sawtooth', 0.16);
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, idx === 3 ? 0.38 : 0.14, 'triangle', 0.14, idx * 0.11);
    });
  }
}

export const soundEngine = new SoundEngine();
