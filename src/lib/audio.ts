import type { SoundChannelId, SoundLevels } from '../types';

export interface SoundPreset {
  id: 'deep-work' | 'rainy-cafe' | 'night-study' | 'silent';
  label: string;
  description: string;
  levels: SoundLevels;
}

export const SOUND_PRESETS: SoundPreset[] = [
  {
    id: 'deep-work',
    label: 'Deep Work',
    description: 'Warm brown noise + soft drone',
    levels: { rain: 0, brown: 0.55, fireplace: 0, cafe: 0, lofi: 0.25 },
  },
  {
    id: 'rainy-cafe',
    label: 'Rainy Café',
    description: 'Window rain + café hum',
    levels: { rain: 0.5, brown: 0, fireplace: 0.15, cafe: 0.4, lofi: 0 },
  },
  {
    id: 'night-study',
    label: 'Night Study',
    description: 'Rain + fireplace crackle',
    levels: { rain: 0.35, brown: 0.2, fireplace: 0.55, cafe: 0, lofi: 0.2 },
  },
  {
    id: 'silent',
    label: 'Silent',
    description: 'Mute all channels',
    levels: { rain: 0, brown: 0, fireplace: 0, cafe: 0, lofi: 0 },
  },
];

export const DEFAULT_SOUND_LEVELS: SoundLevels = {
  rain: 0,
  brown: 0,
  fireplace: 0,
  cafe: 0,
  lofi: 0,
};

const CHANNEL_SCALES: Record<SoundChannelId, number> = {
  rain: 0.55,
  brown: 0.45,
  fireplace: 0.52,
  cafe: 0.48,
  lofi: 0.65,
};

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Partial<Record<SoundChannelId, GainNode>> = {};
  private initialized = false;
  private muted = false;
  private crackleTimer: number | null = null;
  private crackleBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'white' | 'pink' | 'brown'): AudioBuffer {
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 3.2;
      }
    }

    return buffer;
  }

  private getCrackleBuffer(ctx: AudioContext): AudioBuffer {
    if (this.crackleBuffer) return this.crackleBuffer;
    const popBuf = ctx.createBuffer(1, 512, ctx.sampleRate);
    const data = popBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 65);
    }
    this.crackleBuffer = popBuf;
    return popBuf;
  }

  private initChannels() {
    if (this.initialized) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.8;
    this.masterGain.connect(ctx.destination);

    // 1. Rain — bandpass pink noise with gentle modulation
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.createNoiseBuffer(ctx, 'pink');
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1200;
    rainFilter.Q.value = 0.6;
    const rainHigh = ctx.createBiquadFilter();
    rainHigh.type = 'lowpass';
    rainHigh.frequency.value = 3400;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainHigh);
    rainHigh.connect(rainGain);
    rainGain.connect(this.masterGain);
    rainSrc.start();
    this.channelGains.rain = rainGain;

    // 2. Brown Noise — deep warm low-pass
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = this.createNoiseBuffer(ctx, 'brown');
    brownSrc.loop = true;
    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = 'lowpass';
    brownFilter.frequency.value = 320;
    brownSrc.connect(brownFilter);
    brownFilter.connect(brownGain);
    brownGain.connect(this.masterGain);
    brownSrc.start();
    this.channelGains.brown = brownGain;

    // 3. Fireplace — warm rumble + subtle crackle impulses
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = this.createNoiseBuffer(ctx, 'brown');
    fireSrc.loop = true;
    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = 'lowpass';
    fireFilter.frequency.value = 210;
    const fireSubGain = ctx.createGain();
    fireSubGain.gain.value = 0.6;
    fireSrc.connect(fireFilter);
    fireFilter.connect(fireSubGain);
    fireSubGain.connect(fireGain);
    fireGain.connect(this.masterGain);
    fireSrc.start();
    this.channelGains.fireplace = fireGain;

    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
    }

    this.crackleTimer = window.setInterval(() => {
      if (!this.ctx || !this.channelGains.fireplace || this.muted) return;
      if (this.channelGains.fireplace.gain.value < 0.03) return;
      if (Math.random() > 0.45) return;

      const now = this.ctx.currentTime;
      const pop = this.ctx.createBufferSource();
      pop.buffer = this.getCrackleBuffer(this.ctx);
      const popFilter = this.ctx.createBiquadFilter();
      popFilter.type = 'bandpass';
      popFilter.frequency.value = 1800 + Math.random() * 2200;
      const popGain = this.ctx.createGain();
      popGain.gain.setValueAtTime(0.18 + Math.random() * 0.25, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      pop.connect(popFilter);
      popFilter.connect(popGain);
      popGain.connect(fireGain);
      pop.start(now);
    }, 180);

    // 4. Café Hum — soft warm dual-band modulated noise
    const cafeGain = ctx.createGain();
    cafeGain.gain.value = 0;
    const cafeSrc = ctx.createBufferSource();
    cafeSrc.buffer = this.createNoiseBuffer(ctx, 'pink');
    cafeSrc.loop = true;
    const cafeFilter = ctx.createBiquadFilter();
    cafeFilter.type = 'bandpass';
    cafeFilter.frequency.value = 520;
    cafeFilter.Q.value = 1.2;
    const cafeLfo = ctx.createOscillator();
    const cafeLfoGain = ctx.createGain();
    cafeLfo.frequency.value = 0.25;
    cafeLfoGain.gain.value = 130;
    cafeLfo.connect(cafeLfoGain);
    cafeLfoGain.connect(cafeFilter.frequency);
    cafeLfo.start();
    cafeSrc.connect(cafeFilter);
    cafeFilter.connect(cafeGain);
    cafeGain.connect(this.masterGain);
    cafeSrc.start();
    this.channelGains.cafe = cafeGain;

    // 5. Lo-Fi Drone — soft warm Fmaj7 chord pad with gentle filter sweep
    const lofiGain = ctx.createGain();
    lofiGain.gain.value = 0;
    const lofiFilter = ctx.createBiquadFilter();
    lofiFilter.type = 'lowpass';
    lofiFilter.frequency.value = 460;
    const lofiLfo = ctx.createOscillator();
    const lofiLfoGain = ctx.createGain();
    lofiLfo.frequency.value = 0.08;
    lofiLfoGain.gain.value = 140;
    lofiLfo.connect(lofiLfoGain);
    lofiLfoGain.connect(lofiFilter.frequency);
    lofiLfo.start();

    const freqs = [174.61, 220.0, 261.63, 329.63]; // Fmaj7
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = 0.035;
      osc.connect(g);
      g.connect(lofiFilter);
      osc.start();
    });
    lofiFilter.connect(lofiGain);
    lofiGain.connect(this.masterGain);
    this.channelGains.lofi = lofiGain;

    this.initialized = true;
  }

  public syncLevels(levels: SoundLevels, muted: boolean) {
    this.muted = muted;
    const hasAnyActive = Object.values(levels).some((v) => v > 0.001);
    if (!this.initialized && !hasAnyActive) return;

    this.initChannels();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.8, now, 0.08);

    (Object.keys(levels) as SoundChannelId[]).forEach((id) => {
      const gain = this.channelGains[id];
      if (!gain) return;
      const clamped = Math.min(1, Math.max(0, levels[id] ?? 0));
      gain.gain.setTargetAtTime(clamped * CHANNEL_SCALES[id], now, 0.08);
    });
  }

  public playChime(type: 'focusEnd' | 'breakEnd' = 'focusEnd') {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = this.ctx.currentTime;
    const notes = type === 'focusEnd' ? [523.25, 659.25, 783.99] : [440, 554.37];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 1.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 1.45);
    });
  }

  public dispose() {
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    this.masterGain = null;
    this.channelGains = {};
    this.crackleBuffer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

export const ambientAudio = new AmbientAudioEngine();