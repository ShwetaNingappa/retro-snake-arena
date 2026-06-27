class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    // We will initialize AudioContext lazily on user gesture
    if (typeof window !== 'undefined') {
      const savedMuted = localStorage.getItem('snake_xenzia_muted');
      this.muted = savedMuted === 'true';
    }
  }

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem('snake_xenzia_muted', String(muted));
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playBeep(freq: number, duration: number, type: OscillatorType = 'square') {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type; // square gives that nice authentic 8-bit / Nokia sound
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      // Simple volume envelope to avoid clicks
      gainNode.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn('Audio failed to play:', e);
    }
  }

  // Authentic sounds
  playKey() {
    this.playBeep(1200, 0.05, 'sine');
  }

  playFood() {
    // Quick double beep for food
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      
      const now = this.ctx.currentTime;
      
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      const gain2 = this.ctx.createGain();

      osc1.type = 'square';
      osc1.frequency.setValueAtTime(880, now);
      gain1.gain.setValueAtTime(0.08, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc1.connect(gain1);
      gain1.connect(this.ctx.destination);

      osc2.type = 'square';
      osc2.frequency.setValueAtTime(1320, now + 0.07);
      gain2.gain.setValueAtTime(0.08, now + 0.07);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc2.connect(gain2);
      gain2.connect(this.ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.06);
      osc2.start(now + 0.07);
      osc2.stop(now + 0.15);
    } catch (e) {
      console.warn('Food sound failed:', e);
    }
  }

  playGameOver() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Decreasing sad pitch
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.6);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.6);
    } catch (e) {
      console.warn('Game over sound failed:', e);
    }
  }

  playLevelUp() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const scale = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      scale.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.08, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.1 + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.15);
      });
    } catch (e) {
      console.warn('Level up sound failed:', e);
    }
  }

  playStartup() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Famous Nokia chime or similar rapid beautiful retro arpeggio
      // E5, D5, F#4, G#4, C#5, B4, D4, E4, B4, A4, C#4, E4, A4
      const notes = [
        { f: 659.25, d: 0.12 }, // E5
        { f: 587.33, d: 0.12 }, // D5
        { f: 369.99, d: 0.24 }, // F#4
        { f: 415.30, d: 0.24 }, // G#4
        { f: 554.37, d: 0.12 }, // C#5
        { f: 493.88, d: 0.12 }, // B4
        { f: 293.66, d: 0.24 }, // D4
        { f: 329.63, d: 0.24 }, // E4
        { f: 493.88, d: 0.12 }, // B4
        { f: 440.00, d: 0.12 }, // A4
        { f: 277.18, d: 0.24 }, // C#4
        { f: 329.63, d: 0.24 }, // E4
        { f: 440.00, d: 0.48 }, // A4
      ];

      let time = now;
      notes.forEach((note) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.f, time);
        gain.gain.setValueAtTime(0.08, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + note.d);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(time);
        osc.stop(time + note.d);
        time += note.d * 0.95; // slight overlap/gaps
      });
    } catch (e) {
      console.warn('Startup sound failed:', e);
    }
  }

  playBonusSpawn() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // High pitched bubbly alert: 3 fast ascending notes
      const notes = [1200, 1500, 1800];
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.08, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.12);
      });
    } catch (e) {
      console.warn('Bonus spawn sound failed:', e);
    }
  }

  playBonusCollect() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Retro success arpeggio: C6 -> E6 -> G6 -> C7 very fast
      const notes = [1046.50, 1318.51, 1567.98, 2093.00];
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.1, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.15);
      });
    } catch (e) {
      console.warn('Bonus collect sound failed:', e);
    }
  }
}

export const sound = new SoundManager();
