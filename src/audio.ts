// Cheerful procedural sound effects synthesized with Web Audio API.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playBell();
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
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

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playBell(): void {
    this.tone(1568, 1568, 0.14, 'sine', 0.08, 0);
    this.tone(2093, 2093, 0.18, 'triangle', 0.07, 0.05);
  }

  public playClimb(): void {
    this.tone(360, 740, 0.16, 'triangle', 0.11, 0);
    this.tone(1318, 1568, 0.12, 'sine', 0.06, 0.05);
  }

  public playDive(): void {
    this.tone(680, 310, 0.16, 'triangle', 0.11, 0);
    this.tone(987, 784, 0.1, 'sine', 0.05, 0.04);
  }

  public playDash(): void {
    this.tone(440, 880, 0.18, 'sawtooth', 0.05, 0);
    this.tone(1174, 1568, 0.16, 'sine', 0.07, 0.06);
    this.tone(1760, 1760, 0.14, 'triangle', 0.06, 0.11);
  }

  public playSlow(): void {
    this.tone(520, 340, 0.18, 'sine', 0.09, 0);
    this.tone(392, 294, 0.16, 'triangle', 0.07, 0.07);
  }

  public playDrop(): void {
    this.tone(720, 260, 0.22, 'sine', 0.09, 0);
    this.tone(1046, 880, 0.09, 'triangle', 0.05, 0);
  }

  public playChimneyScore(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.18, 'triangle', 0.11, i * 0.065);
    });
  }

  public playMiss(): void {
    this.tone(240, 140, 0.16, 'sine', 0.07, 0);
  }

  public playBonk(): void {
    this.tone(190, 75, 0.26, 'sawtooth', 0.12, 0);
    this.tone(140, 90, 0.22, 'square', 0.07, 0.05);
  }

  public playTickUrgent(): void {
    this.tone(880, 880, 0.06, 'sine', 0.05, 0);
  }

  public playWin(): void {
    // Cheerful festive fanfare
    const melody = [
      { f: 523.25, d: 0.14, t: 0 },
      { f: 659.25, d: 0.14, t: 0.12 },
      { f: 783.99, d: 0.14, t: 0.24 },
      { f: 1046.5, d: 0.28, t: 0.36 },
      { f: 880, d: 0.14, t: 0.56 },
      { f: 1046.5, d: 0.42, t: 0.7 },
    ];
    for (const m of melody) {
      this.tone(m.f, m.f, m.d, 'triangle', 0.12, m.t);
    }
  }

  public playLose(): void {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.96, 0.24, 'triangle', 0.09, i * 0.18);
    });
  }
}

export const sound = new SoundEngine();
