// Procedural Web Audio API synthesizer — zero external audio files.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainRoofGain: GainNode | null = null;
  private rainLeafGain: GainNode | null = null;
  private streamGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainRoofSource: AudioBufferSourceNode | null = null;
  private rainLeafSource: AudioBufferSourceNode | null = null;
  private streamSource: AudioBufferSourceNode | null = null;
  private rumbleSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private rainActive = false;
  private unlocked = false;
  private frogTimer = 3.5;
  private lastGongTime = 0;

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.unlocked = true;
      if (this.rainActive) {
        this.startRainLoop();
      }
      this.startAmbientBeds();
    } catch {
      // Ignore Web Audio failures in restricted environments
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.65, this.ctx.currentTime, 0.08);
    }
  }

  public setRainIntensity(intensity: number): void {
    const clamped = Math.max(0, Math.min(1, intensity));
    this.rainActive = clamped > 0.02;
    if (!this.ctx || !this.masterGain) return;
    if (this.rainActive && !this.rainSource) {
      this.startRainLoop();
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(clamped * 0.2, this.ctx.currentTime, 0.35);
    }
  }

  /**
   * Spatial night village ambience updated periodically from VillageScene:
   * - rain on corrugated tin / tile roof (bright metallic patter) vs foliage (soft hush)
   * - distant rushing stream
   * - quiet night frogs / mountain crickets
   * - faint low distant earth rumble during tense moments (nature tension only!)
   */
  public updateVillageAmbience(params: {
    rainIntensity: number;
    roofProximity: number; // 0..1 near building eaves
    streamDist: number;    // meters
    darkFactor: number;    // 0..1.6
    tensionLevel: number;  // 0..1
    dt: number;
  }): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (!this.streamSource) this.startAmbientBeds();
    if (!this.rainSource && params.rainIntensity > 0.02) this.startRainLoop();

    const now = this.ctx.currentTime;
    const rain = Math.max(0, Math.min(1.2, params.rainIntensity));
    const roofTarget = rain * (0.04 + Math.min(1, params.roofProximity) * 0.14);
    const leafTarget = rain * (0.09 + (1 - Math.min(1, params.roofProximity)) * 0.07);
    const streamProx = Math.max(0, 1 - params.streamDist / 38);
    const streamTarget = streamProx * streamProx * (0.14 + rain * 0.12);
    const rumbleTarget = Math.max(0, Math.min(1, params.tensionLevel)) * 0.09;

    this.rainRoofGain?.gain.setTargetAtTime(roofTarget, now, 0.45);
    this.rainLeafGain?.gain.setTargetAtTime(leafTarget, now, 0.45);
    this.streamGain?.gain.setTargetAtTime(streamTarget, now, 0.5);
    this.rumbleGain?.gain.setTargetAtTime(rumbleTarget, now, 0.8);

    // Subtle night frogs / crickets chirp when dark and rain isn't roaring
    if (params.darkFactor > 0.6 && rain < 0.72) {
      this.frogTimer -= params.dt;
      if (this.frogTimer <= 0) {
        this.frogTimer = 2.8 + Math.random() * 5.2;
        if (Math.random() < 0.55) {
          this.playNightFrog();
        } else {
          this.playNightCricket();
        }
      }
    }

    // Rare faint village gong / warning bell echo across misty valley during tense night
    if (params.tensionLevel > 0.55 && now - this.lastGongTime > 28) {
      this.lastGongTime = now;
      if (Math.random() < 0.4) {
        this.playDistantGong();
      }
    }
  }

  private createNoiseBuffer(seconds: number, mode: 'pink' | 'brown' | 'white'): AudioBuffer {
    const sampleRate = this.ctx!.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx!.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (mode === 'white') {
        data[i] = white * 0.45;
      } else if (mode === 'brown') {
        brown = (brown + 0.045 * white) / 1.045;
        data[i] = brown * 2.6;
      } else {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.16) * 0.8;
      }
    }
    return buffer;
  }

  private startRainLoop(): void {
    if (!this.ctx || !this.masterGain || this.rainSource) return;
    const pinkBuf = this.createNoiseBuffer(2.4, 'pink');

    const source = this.ctx.createBufferSource();
    source.buffer = pinkBuf;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.55;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start();

    this.rainSource = source;
    this.rainGain = gain;
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.masterGain || this.streamSource) return;

    // Rain on tin/tile roof (crisp high-mid hiss + subtle drop peaks)
    const roofBuf = this.createNoiseBuffer(2.0, 'white');
    const roofSrc = this.ctx.createBufferSource();
    roofSrc.buffer = roofBuf;
    roofSrc.loop = true;
    const roofFilter = this.ctx.createBiquadFilter();
    roofFilter.type = 'bandpass';
    roofFilter.frequency.value = 2650;
    roofFilter.Q.value = 1.25;
    const roofGain = this.ctx.createGain();
    roofGain.gain.value = 0;
    roofSrc.connect(roofFilter);
    roofFilter.connect(roofGain);
    roofGain.connect(this.masterGain);
    roofSrc.start();
    this.rainRoofSource = roofSrc;
    this.rainRoofGain = roofGain;

    // Rain pattering softly through foliage/banana leaves
    const leafBuf = this.createNoiseBuffer(2.5, 'pink');
    const leafSrc = this.ctx.createBufferSource();
    leafSrc.buffer = leafBuf;
    leafSrc.loop = true;
    const leafFilter = this.ctx.createBiquadFilter();
    leafFilter.type = 'bandpass';
    leafFilter.frequency.value = 680;
    leafFilter.Q.value = 0.6;
    const leafGain = this.ctx.createGain();
    leafGain.gain.value = 0;
    leafSrc.connect(leafFilter);
    leafFilter.connect(leafGain);
    leafGain.connect(this.masterGain);
    leafSrc.start();
    this.rainLeafSource = leafSrc;
    this.rainLeafGain = leafGain;

    // Distant rushing mountain stream bed
    const streamBuf = this.createNoiseBuffer(3.0, 'pink');
    const streamSrc = this.ctx.createBufferSource();
    streamSrc.buffer = streamBuf;
    streamSrc.loop = true;
    const streamFilter = this.ctx.createBiquadFilter();
    streamFilter.type = 'lowpass';
    streamFilter.frequency.value = 540;
    const streamGain = this.ctx.createGain();
    streamGain.gain.value = 0;
    streamSrc.connect(streamFilter);
    streamFilter.connect(streamGain);
    streamGain.connect(this.masterGain);
    streamSrc.start();
    this.streamSource = streamSrc;
    this.streamGain = streamGain;

    // Faint distant earth rumble (very subtle natural weight)
    const rumbleBuf = this.createNoiseBuffer(3.2, 'brown');
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = rumbleBuf;
    rumbleSrc.loop = true;
    const rumbleFilter = this.ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 92;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0;
    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    rumbleSrc.start();
    this.rumbleSource = rumbleSrc;
    this.rumbleGain = rumbleGain;
  }

  private playNightFrog(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const count = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 195 + Math.random() * 65;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.22;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, t + 0.14);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = baseFreq * 1.5;
      bp.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.032, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    }
  }

  private playNightCricket(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = 3900 + Math.random() * 600;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.011, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  public playDistantGong(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [148, 222, 310];
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 3.2);
      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.08 : idx === 1 ? 0.036 : 0.018;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 3.5);
    });
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const length = this.ctx.sampleRate * 2.2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(170, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 2.0);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.2);
  }

  public playLandslide(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Heavy low-frequency earth rumble
    const length = Math.floor(this.ctx.sampleRate * 2.4);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.06 * white) / 1.06;
      const crackle = Math.random() > 0.992 ? white * 0.9 : 0;
      data[i] = Math.max(-1, Math.min(1, brown * 3.4 + crackle));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.linearRampToValueAtTime(620, now + 0.55);
    lp.frequency.exponentialRampToValueAtTime(110, now + 2.3);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.85, now + 0.35);
    g.gain.setValueAtTime(0.75, now + 1.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.35);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.4);
  }

  public playElectricZap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    osc.frequency.setValueAtTime(760, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.55);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    // Crackle noise overlay
    const len = Math.floor(this.ctx.sampleRate * 0.55);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() > 0.7 ? (Math.random() * 2 - 1) : 0) * Math.exp(-i / (len * 0.4));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;

    const ng = this.ctx.createGain();
    ng.gain.value = 0.4;

    osc.connect(g);
    g.connect(this.masterGain);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.6);
    noise.start(now);
    noise.stop(now + 0.55);
  }

  public playSuccess(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + idx * 0.08;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playWarning(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [196, 155.56].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + idx * 0.14;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playGentleHint(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + idx * 0.09;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public dispose(): void {
    try {
      this.rainSource?.stop();
      this.rainSource?.disconnect();
      this.rainRoofSource?.stop();
      this.rainRoofSource?.disconnect();
      this.rainLeafSource?.stop();
      this.rainLeafSource?.disconnect();
      this.streamSource?.stop();
      this.streamSource?.disconnect();
      this.rumbleSource?.stop();
      this.rumbleSource?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.rainSource = null;
    this.rainRoofSource = null;
    this.rainLeafSource = null;
    this.streamSource = null;
    this.rumbleSource = null;
    this.ctx = null;
    this.unlocked = false;
  }
}

export const soundEngine = new SoundEngine();
