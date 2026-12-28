class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) this.ctx = new Ctx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private beep(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Audio unavailable (e.g. headless/RDP without sound device)
    }
  }

  private delayed(ms: number, fn: () => void): void {
    window.setTimeout(() => {
      if (!this.muted) fn();
    }, ms);
  }

  bubblePop(kind: 'cp' | 'crisis' | 'boom'): void {
    if (kind === 'cp') this.beep(520, 0.11, 'sine', 0.07, 880);
    else if (kind === 'boom') this.beep(440, 0.14, 'triangle', 0.08, 760);
    else this.beep(320, 0.12, 'sawtooth', 0.05, 520);
  }

  gavel(): void {
    this.beep(160, 0.14, 'triangle', 0.12, 70);
    this.delayed(120, () => this.beep(130, 0.16, 'triangle', 0.1, 60));
  }

  alert(): void {
    this.beep(660, 0.14, 'square', 0.05, 440);
    this.delayed(140, () => this.beep(440, 0.18, 'square', 0.05, 330));
  }

  combo(positive: boolean): void {
    if (positive) {
      this.beep(440, 0.12, 'triangle', 0.07);
      this.delayed(90, () => this.beep(554, 0.12, 'triangle', 0.07));
      this.delayed(180, () => this.beep(659, 0.22, 'triangle', 0.09));
    } else {
      this.beep(310, 0.18, 'sawtooth', 0.06, 220);
      this.delayed(160, () => this.beep(210, 0.28, 'sawtooth', 0.07, 140));
    }
  }

  seatTick(forCensure: boolean): void {
    this.beep(forCensure ? 240 : 480, 0.035, 'square', 0.025);
  }
}

export const sfx = new SoundEngine();
