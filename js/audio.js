window.LGZ = window.LGZ || {};

LGZ.Sound = {
  ctx: null,
  masterGain: null,
  compressor: null,
  ambientSrc: null,
  ambientFilter: null,
  ambientGain: null,
  muted: false,
  musicOn: true,
  ambientOn: true,
  volume: 0.75,
  musicTimer: null,
  loopGen: 0,
  bgPaused: false,
  _lastWakeWall: 0,
  _lastWakeCtxTime: -1,
  _zombieStrikes: 0,
  wakeBound: false,
  layers: { qin: true, flute: true, bells: true, drums: true },
  mood: 'tense',      // 'peace' | 'tense' | 'chaos' | 'summit'
  ritualLaw: 60,
  seasonIdx: 0,       // 0春 1夏 2秋 3冬
  weather: 'clear',   // 'clear' | 'rain' | 'storm' | 'snow' | 'drought'
  inBattle: false,
  celebrationTimer: 0,
  hujiaBurstTimer: 0,
  themeIdx: 0,        // 0: 山河行, 1: 牧野思, 2: 滄浪歌, 3: 秦風無衣, 4: 塞上胡笳
  step: 0,
  phraseCount: 0,
  section: 0,         // 0: 呈示, 1: 變奏, 2: 答句, 3: 留白
  transposeMul: 1.0,
  activeMotif: null,

  THEMES: [
    {
      name: '山河行',
      moods: ['peace', 'tense'],
      qin:   [0, -1, 2, 3, 4, -1, 3, 2, 1, -1, 2, 0, -1, 3, 2, -1],
      flute: [-1, -1, -1, 4, -1, -1, 5, -1, 3, -1, -1, 2, -1, -1, 0, -1],
      bells: [0, -1, -1, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1]
    },
    {
      name: '牧野思',
      moods: ['peace', 'tense'],
      qin:   [2, -1, 4, 3, 2, 0, -1, 1, 2, -1, 3, 5, 4, -1, 2, -1],
      flute: [4, -1, -1, -1, 2, -1, -1, -1, 5, -1, -1, 3, -1, -1, 2, -1],
      bells: [2, -1, -1, -1, -1, -1, 0, -1, -1, -1, -1, -1, 4, -1, -1, -1]
    },
    {
      name: '滄浪歌',
      moods: ['peace'],
      qin:   [4, 3, -1, 2, 0, -1, 1, 2, 3, -1, 2, 1, 0, -1, -1, 2],
      flute: [-1, -1, 5, -1, -1, 3, -1, -1, 4, -1, -1, 2, -1, 0, -1, -1],
      bells: [0, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1]
    },
    {
      name: '秦風・無衣',
      moods: ['tense', 'chaos'],
      qin:   [0, 0, 2, -1, 3, 2, 0, -1, 4, 3, 2, -1, 3, 2, 1, 0],
      flute: [-1, -1, 3, -1, 4, -1, -1, 2, 5, -1, 3, -1, 2, -1, 0, -1],
      bells: [0, -1, -1, -1, 3, -1, -1, -1, 0, -1, -1, -1, 2, -1, -1, -1]
    },
    {
      name: '塞上胡笳',
      moods: ['chaos'],
      qin:   [0, -1, 1, 2, -1, 3, 2, 1, 0, -1, 4, 3, 2, -1, 1, 0],
      flute: [2, -1, -1, 4, 3, -1, 1, -1, 5, -1, 3, 2, -1, 1, -1, 0],
      bells: [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1]
    }
  ],

  SUMMIT_MOTIF: {
    name: '王庭雅頌',
    qin:   [0, -1, 3, -1, 4, -1, 5, -1, 4, -1, 3, -1, 2, -1, 0, -1],
    flute: [3, -1, -1, -1, 5, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, -1],
    bells: [0, -1, -1, -1, 3, -1, -1, -1, 4, -1, -1, -1, 0, -1, -1, -1]
  },

  NIGHT_MOTIF: {
    name: '長夜嘆',
    qin:   [0, -1, -1, 1, -1, -1, 0, -1, 3, -1, -1, 2, -1, -1, 0, -1],
    flute: [-1, -1, 4, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, 1, -1, -1],
    bells: [0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 0, -1, -1, -1]
  },

  stopMusicLoop() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.loopGen++;
  },

  rebuildContext() {
    this.stopMusicLoop();
    if (this.ambientSrc) {
      try { this.ambientSrc.stop(); } catch (e) {}
      try { this.ambientSrc.disconnect(); } catch (e) {}
    }
    if (this.ctx) {
      try { this.ctx.onstatechange = null; } catch (e) {}
      try { if (this.ctx.state !== 'closed') this.ctx.close(); } catch (e) {}
    }
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.ambientSrc = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this._lastWakeCtxTime = -1;
    this._zombieStrikes = 0;
    return this.ensure();
  },

  suspendForBackground() {
    this.bgPaused = true;
    this.stopMusicLoop();
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.03);
      } catch (e) {}
    }
    if (this.ctx && this.ctx.state === 'running') {
      try { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
  },

  resumeFromBackground(isUserGesture) {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.bgPaused = false;
    if (this.muted) return;

    if (this.ctx) {
      if (this.ctx.state === 'closed') {
        this.rebuildContext();
      } else if (isUserGesture && this.ctx.state === 'running') {
        const nowWall = Date.now();
        const ct = this.ctx.currentTime;
        if (this._lastWakeWall > 0 && nowWall - this._lastWakeWall > 450 && Math.abs(ct - this._lastWakeCtxTime) < 0.001) {
          this._zombieStrikes++;
        } else {
          this._zombieStrikes = 0;
        }
        this._lastWakeWall = nowWall;
        this._lastWakeCtxTime = ct;
        if (this._zombieStrikes >= 2) {
          this.rebuildContext();
        }
      }
    }

    if (!this.ctx && (this.musicOn || this.ambientOn)) this.ensure();
    if (!this.ctx) return;

    const finalizeWake = () => {
      if (this.bgPaused || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
      if (this.ctx && this.masterGain) {
        try {
          const now = this.ctx.currentTime;
          const targetVol = this.muted ? 0 : this.volume;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(targetVol, now, 0.08);
        } catch (e) {}
      }
      this.updateAmbientBed();
      if (this.musicOn && !this.musicTimer) this.startMusic();
    };

    if (this.ctx.state !== 'running') {
      const prevState = this.ctx.state;
      try {
        const p = this.ctx.resume();
        if (p && p.then) {
          p.then(() => {
            if (this.ctx && this.ctx.state !== 'running' && isUserGesture && prevState === 'interrupted') {
              this.rebuildContext();
            }
            finalizeWake();
          }).catch(() => {
            if (isUserGesture) {
              this.rebuildContext();
              finalizeWake();
            }
          });
        } else {
          finalizeWake();
        }
      } catch (e) {
        if (isUserGesture) {
          this.rebuildContext();
          finalizeWake();
        }
      }
    } else {
      finalizeWake();
    }
  },

  ensure() {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.ambientSrc = null;
      this.ambientFilter = null;
      this.ambientGain = null;
    }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.008;
        this.compressor.release.value = 0.18;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = (this.muted || this.bgPaused) ? 0 : this.volume;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.ctx.onstatechange = () => {
          if (this.bgPaused || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
          if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') && !this.muted && (this.musicOn || this.ambientOn)) {
            try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
          }
        };
        this.initAmbientBed();
      }
    }
    if (this.ctx && this.ctx.state !== 'running' && !this.bgPaused) {
      try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    if (!this.wakeBound) {
      this.wakeBound = true;
      const onGesture = () => this.resumeFromBackground(true);
      const onVisible = () => this.resumeFromBackground(false);
      window.addEventListener('pointerdown', onGesture, { passive: true });
      window.addEventListener('touchend', onGesture, { passive: true });
      window.addEventListener('keydown', onGesture, { passive: true });
      window.addEventListener('focus', onVisible, { passive: true });
      window.addEventListener('pageshow', onVisible, { passive: true });
      window.addEventListener('pagehide', () => this.suspendForBackground(), { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.suspendForBackground();
        else if (document.visibilityState === 'visible') this.resumeFromBackground(false);
      });
    }
    return this.ctx;
  },

  getOut() {
    const c = this.ensure();
    return (c && this.masterGain) ? this.masterGain : (c ? c.destination : null);
  },

  /* ==================== PROCEDURAL WEATHER AMBIENT BED ==================== */
  initAmbientBed() {
    if (!this.ctx || !this.masterGain || this.ambientSrc) return;
    try {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.04;
        b6 = w * 0.115926;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 600;
      const g = this.ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.ambientSrc = src;
      this.ambientFilter = flt;
      this.ambientGain = g;
      this._lastAmbientKey = null;
      this.updateAmbientBed();
    } catch (e) {}
  },

  updateAmbientBed() {
    if (!this.ctx || !this.ambientGain || !this.ambientFilter) return;
    const active = !this.muted && this.ambientOn;
    const w = typeof this.weather === 'string' ? this.weather : (this.weather && this.weather.id) || 'clear';
    const key = `${active ? 1 : 0}|${w}|${this.seasonIdx}`;
    if (this._lastAmbientKey === key) return;
    this._lastAmbientKey = key;
    const t = this.ctx.currentTime;
    let targetGain = 0.0001;
    let targetFreq = 600;
    let targetType = 'lowpass';
    let targetQ = 0.8;
    if (active) {
      if (w === 'storm') {
        targetGain = 0.038; targetFreq = 1480; targetType = 'lowpass'; targetQ = 0.7;
      } else if (w === 'rain') {
        targetGain = 0.024; targetFreq = 1080; targetType = 'lowpass'; targetQ = 0.7;
      } else if (w === 'snow') {
        targetGain = 0.020; targetFreq = 380; targetType = 'bandpass'; targetQ = 1.4;
      } else if (w === 'drought') {
        targetGain = 0.016; targetFreq = 820; targetType = 'bandpass'; targetQ = 2.0;
      } else if (w === 'dry') {
        targetGain = 0.009; targetFreq = 700; targetType = 'bandpass'; targetQ = 1.2;
      } else if (this.seasonIdx === 3) {
        targetGain = 0.013; targetFreq = 420; targetType = 'lowpass'; targetQ = 0.9;
      } else if (this.seasonIdx === 2) {
        targetGain = 0.009; targetFreq = 560; targetType = 'lowpass'; targetQ = 0.8;
      } else {
        targetGain = 0.005; targetFreq = 620; targetType = 'lowpass'; targetQ = 0.7;
      }
    }
    try {
      if (this.ambientFilter.type !== targetType) this.ambientFilter.type = targetType;
      this.ambientFilter.Q.setTargetAtTime(targetQ, t, 0.35);
      this.ambientGain.gain.setTargetAtTime(targetGain, t, 0.45);
      this.ambientFilter.frequency.setTargetAtTime(targetFreq, t, 0.45);
    } catch (e) {}
  },

  setVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return this.volume;
    this.volume = Math.max(0, Math.min(1, n));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
    return this.volume;
  },

  toggleAmbient() {
    this.ambientOn = !this.ambientOn;
    if (this.ambientOn) this.ensure();
    this.updateAmbientBed();
    return this.ambientOn;
  },

  /* ==================== UI SFX ==================== */
  click() {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(320, c.currentTime + 0.045);
    g.gain.setValueAtTime(0.055, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.05);
    o.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(); o.stop(c.currentTime + 0.055);
  },

  chime() {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    [523.25, 659.25].forEach((freq, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      const t = c.currentTime + i * 0.07;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g); g.connect(out);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
      o.start(t); o.stop(t + 0.3);
    });
  },

  gong() {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(164.81, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(110, c.currentTime + 0.6);
    g.gain.setValueAtTime(0.11, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.65);
    o.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(); o.stop(c.currentTime + 0.68);
  },

  /* ==================== MODULAR ACOUSTIC INSTRUMENTS ==================== */
  getWeatherFilterMul() {
    const w = typeof this.weather === 'string' ? this.weather : (this.weather && this.weather.id) || 'clear';
    if (w === 'snow') return 0.72;
    if (w === 'rain' || w === 'storm') return 0.82;
    return 1.0;
  },

  playQin(freq, vol, dur, delaySec, detuneCents) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    const fMul = this.getWeatherFilterMul();
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    const flt = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.setValueAtTime(freq * 0.992, t);
    o1.frequency.exponentialRampToValueAtTime(freq, t + 0.045);
    o2.frequency.setValueAtTime(freq * 2.0, t);
    if (detuneCents) { o1.detune.setValueAtTime(detuneCents, t); o2.detune.setValueAtTime(detuneCents, t); }
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(freq * 3.6 * fMul, t);
    flt.frequency.exponentialRampToValueAtTime(freq * 1.05 * fMul, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    g2.gain.value = 0.22;
    o1.connect(flt); o2.connect(g2); g2.connect(flt);
    flt.connect(g); g.connect(out);
    o1.onended = () => { try { o1.disconnect(); o2.disconnect(); g2.disconnect(); flt.disconnect(); g.disconnect(); } catch (e) {} };
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
  },

  playFlute(freq, vol, dur, delaySec, detuneCents) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    const fMul = this.getWeatherFilterMul();
    const o = c.createOscillator(), vib = c.createOscillator();
    const vibG = c.createGain(), flt = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (detuneCents) o.detune.setValueAtTime(detuneCents, t);
    vib.type = 'sine'; vib.frequency.setValueAtTime(4.8, t);
    vibG.gain.setValueAtTime(freq * 0.0085, t);
    vib.connect(vibG); vibG.connect(o.frequency);
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(freq * 2.1 * fMul, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.28);
    g.gain.setValueAtTime(vol * 0.82, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); vib.disconnect(); vibG.disconnect(); flt.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.06); vib.stop(t + dur + 0.06);
  },

  // Steppe Hujia / Bone Reed Horn (胡笳：低禮法與蠻族入侵專屬音色)
  playHujia(freq, vol, dur, delaySec) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    const o = c.createOscillator(), vib = c.createOscillator();
    const vibG = c.createGain(), flt = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq * 0.90, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.16);
    o.frequency.setValueAtTime(freq, t + dur * 0.65);
    o.frequency.exponentialRampToValueAtTime(freq * 0.95, t + dur);
    vib.type = 'sine'; vib.frequency.setValueAtTime(6.2, t);
    vibG.gain.setValueAtTime(freq * 0.015, t);
    vib.connect(vibG); vibG.connect(o.frequency);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq * 1.9, t);
    flt.Q.value = 3.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.14);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); vib.disconnect(); vibG.disconnect(); flt.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.06); vib.stop(t + dur + 0.06);
  },

  // Deep War Horn (號角)
  playHorn(freq, vol, dur, delaySec) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    const o = c.createOscillator(), flt = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.18);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(freq * 3.0, t);
    flt.frequency.exponentialRampToValueAtTime(freq * 1.4, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); flt.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(t); o.stop(t + dur + 0.06);
  },

  playBell(freq, vol, dur, delaySec) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    [1.0, 2.76].forEach((ratio, idx) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq * ratio, t);
      const v = idx === 0 ? vol : vol * 0.20;
      const d = idx === 0 ? dur : dur * 0.45;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0004, t + d);
      o.connect(g); g.connect(out);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
      o.start(t); o.stop(t + d + 0.05);
    });
  },

  playDrum(freq, vol, isWood, delaySec) {
    if (this.muted) return;
    const c = this.ensure(), out = this.getOut(); if (!c || !out || c.state !== 'running') return;
    const t = c.currentTime + (delaySec || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = isWood ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(isWood ? freq * 0.78 : freq * 0.48, t + (isWood ? 0.06 : 0.34));
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + (isWood ? 0.07 : 0.38));
    o.connect(g); g.connect(out);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(t); o.stop(t + (isWood ? 0.08 : 0.40));
  },

  /* ==================== GENERATIVE THEME-AND-VARIATIONS ENGINE ==================== */
  setContext(mood, seasonIdx, inBattle, ritualLaw, weather) {
    const prevSummit = this.mood === 'summit';
    const prevNight = !prevSummit && this.ritualLaw < 20;
    this.mood = mood || 'tense';
    this.seasonIdx = seasonIdx || 0;
    this.inBattle = !!inBattle;
    if (ritualLaw !== undefined && ritualLaw !== null) this.ritualLaw = ritualLaw;
    if (weather !== undefined && weather !== null) this.weather = weather;
    const nowSummit = this.mood === 'summit';
    const nowNight = !nowSummit && this.ritualLaw < 20;
    if (this.activeMotif && (prevSummit !== nowSummit || prevNight !== nowNight)) {
      this.buildPhraseVariation();
    }
    this.updateAmbientBed();
  },

  triggerCue(kind) {
    if (this.muted) return;
    const c = this.ensure(); if (!c || c.state !== 'running') return;
    if (kind === 'victory') {
      this.celebrationTimer = 16;
      [261.63, 329.63, 392.00, 523.25, 659.25].forEach((f, i) => {
        this.playBell(f, 0.042, 1.8, i * 0.11);
      });
    } else if (kind === 'war') {
      this.playHorn(110, 0.075, 1.35, 0);
      this.playHorn(164.81, 0.045, 1.1, 0.18);
      this.playDrum(74, 0.085, false, 0.05);
      this.playDrum(82, 0.070, false, 0.32);
      this.playDrum(68, 0.095, false, 0.56);
    } else if (kind === 'barbarian') {
      this.hujiaBurstTimer = 32; // Short 2-phrase (~18s) steppe burst, then subsides
      this.playHujia(293.66, 0.065, 1.15, 0);
      this.playHujia(277.18, 0.055, 0.95, 0.55);
      [0, 0.18, 0.34, 0.56, 0.72].forEach((d, i) => {
        this.playDrum(i % 2 === 0 ? 78 : 118, 0.065, false, d);
      });
    } else if (kind === 'tragedy') {
      this.playBell(130.81, 0.065, 3.2, 0);
      this.playFlute(329.63, 0.036, 1.1, 0.15);
      this.playFlute(261.63, 0.032, 1.5, 0.95);
    } else if (kind === 'temple') {
      // Solemn ceremonial Bianzhong bronze bell triad for 宗廟大祭
      this.playBell(196.00, 0.062, 3.2, 0);
      this.playBell(261.63, 0.054, 2.9, 0.34);
      this.playBell(392.00, 0.048, 3.4, 0.72);
      this.playBell(293.66, 0.030, 2.6, 1.15);
    } else if (kind === 'eerie_summit') {
      // Detuned ceremonial bronze bell resonance for 聊齋幽饗
      this.playBell(146.83, 0.058, 4.2, 0);
      this.playBell(151.20, 0.042, 4.0, 0.06);
      this.playBell(207.65, 0.038, 3.6, 0.55);
      this.playFlute(277.18, 0.022, 2.4, 0.85, -18);
    }
  },

  setTheme(idx) {
    this.themeIdx = ((idx % this.THEMES.length) + this.THEMES.length) % this.THEMES.length;
    this.section = 0;
    this.step = 0;
    this.phraseCount = 0;
    this.buildPhraseVariation();
  },

  pickThemeForMood() {
    const effMood = this.ritualLaw < 40 ? 'chaos' : (this.ritualLaw >= 60 ? 'peace' : 'tense');
    const cands = [];
    this.THEMES.forEach((th, idx) => {
      if (th.moods && th.moods.includes(effMood)) cands.push(idx);
    });
    if (!cands.length) return (this.themeIdx + 1) % this.THEMES.length;
    const nexts = cands.filter(i => i !== this.themeIdx);
    const pool = nexts.length ? nexts : cands;
    return pool[Math.floor(Math.random() * pool.length)];
  },

  getRitualEraTag() {
    if (this.mood === 'summit') return '王庭雅頌';
    if (this.hujiaBurstTimer > 0 && this.ritualLaw >= 20) return '胡塵急拍';
    if (this.ritualLaw >= 80) return '禮樂悠然';
    if (this.ritualLaw >= 60) return '清雅平穩';
    if (this.ritualLaw >= 40) return '禮崩走音';
    if (this.ritualLaw >= 20) return '亂世蕭瑟';
    return '文明永夜';
  },

  getCurrentThemeName() {
    if (this.mood === 'summit') return this.SUMMIT_MOTIF.name;
    if (this.ritualLaw < 20) return this.NIGHT_MOTIF.name;
    const secLbl = ['呈示', '變奏', '答句', '留白'][this.section] || '';
    return `${this.THEMES[this.themeIdx].name}·${secLbl}`;
  },

  getStatusText() {
    const sNames = ['春', '夏', '秋', '冬'];
    const w = typeof this.weather === 'string' ? this.weather : (this.weather && this.weather.id) || 'clear';
    const wMap = { clear: '和暢', dry: '亢陽', rain: '霪雨', storm: '豪雨', snow: '暴雪', drought: '大旱' };
    return `${this.getRitualEraTag()} · ${sNames[this.seasonIdx % 4]}${wMap[w] || '晴'}${this.inBattle ? ' · 戰時' : ''}`;
  },

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.musicOn) {
      this.bgPaused = false;
      this.ensure();
      this.startMusic();
    } else {
      this.stopMusicLoop();
    }
    this.updateAmbientBed();
    return this.musicOn;
  },

  toggleLayer(key) {
    if (this.layers[key] !== undefined) this.layers[key] = !this.layers[key];
    return this.layers[key];
  },

  getStepMs() {
    if (this.mood === 'summit') return 820;
    if (this.ritualLaw < 20) return this.inBattle ? 860 : 980; // 《長夜嘆》 slow mournful pulse
    if (this.hujiaBurstTimer > 0) return this.inBattle ? 535 : 575; // Short situational Hu gallop burst
    let ms = 760;
    if (this.ritualLaw >= 80) ms = 860;
    else if (this.ritualLaw >= 60) ms = 760;
    else if (this.ritualLaw >= 40) ms = 685;
    else ms = 720; // 20-39 steady-state: desolate slow-medium pulse (no endless gallop)
    if (this.inBattle) ms -= 65;
    const w = typeof this.weather === 'string' ? this.weather : (this.weather && this.weather.id) || 'clear';
    if (w === 'snow' || this.seasonIdx === 3) ms += 55;
    return Math.max(500, Math.min(1020, ms));
  },

  buildPhraseVariation() {
    const isNight = this.mood !== 'summit' && this.ritualLaw < 20;
    const base = this.mood === 'summit' ? this.SUMMIT_MOTIF : (isNight ? this.NIGHT_MOTIF : this.THEMES[this.themeIdx]);
    const qin = [...base.qin];
    const flute = [...base.flute];
    const bells = [...base.bells];

    if (this.mood !== 'summit' && !isNight) {
      if (this.hujiaBurstTimer > 0) {
        // Situational Hu burst: dramatic nomadic modal shift
        this.transposeMul = [1.0, 1.0595, 0.9439][Math.floor(Math.random() * 3)];
      } else if (this.section === 1) {
        this.transposeMul = 1.0;
        for (let i = 0; i < 16; i++) {
          if (qin[i] >= 0 && Math.random() < 0.25) qin[i] = (qin[i] + (Math.random() < 0.5 ? 1 : 5)) % 6;
          else if (qin[i] === -1 && Math.random() < 0.14) qin[i] = Math.floor(Math.random() * 5);
        }
      } else if (this.section === 2) {
        // Keep steady original key in High/Peace eras (>=60); reserve whole-tone shift for Chaos (<40) or Hu burst
        this.transposeMul = (this.ritualLaw < 40 || this.hujiaBurstTimer > 0)
          ? (Math.random() < 0.5 ? 1.122 : 0.891)
          : 1.0;
        for (let i = 0; i < 16; i++) {
          if (i % 4 !== 0 && Math.random() < 0.35) qin[i] = -1;
          if (flute[i] === -1 && i % 4 === 2 && Math.random() < 0.55) flute[i] = (base.qin[i] >= 0 ? base.qin[i] : 2);
        }
      } else if (this.section === 3) {
        this.transposeMul = 1.0;
        for (let i = 0; i < 16; i++) {
          qin[i] = (i % 4 === 0) ? (base.qin[i] >= 0 ? base.qin[i] : 0) : -1;
          flute[i] = (i === 2 || i === 10) ? (base.flute[i] >= 0 ? base.flute[i] : 3) : -1;
          bells[i] = (i === 0 || i === 8) ? (i === 0 ? 0 : 3) : -1;
        }
      } else {
        this.transposeMul = 1.0;
      }
    } else {
      this.transposeMul = 1.0;
    }

    this.activeMotif = { qin, flute, bells };
  },

  getScale() {
    const bases = {
      high:   [261.63, 293.66, 329.63, 392.00, 440.00, 523.25], // Pure Gong Pentatonic (宮調雅樂)
      peace:  [220.00, 246.94, 293.66, 329.63, 392.00, 440.00], // Balanced Pentatonic
      tense:  [196.00, 220.00, 261.63, 277.18, 329.63, 392.00], // With Bian-Zhi dissonance (#4)
      chaos:  [174.61, 185.00, 220.00, 261.63, 277.18, 329.63], // Steppe/Exotic b2 + aug2 scale
      night:  [146.83, 164.81, 174.61, 220.00, 233.08, 293.66], // 《長夜嘆》 D Aeolian / Phrygian low elegy
      summit: [261.63, 329.63, 392.00, 440.00, 523.25, 659.25]
    };
    let key = 'peace';
    if (this.mood === 'summit' || this.celebrationTimer > 0) key = 'summit';
    else if (this.ritualLaw < 20) key = 'night';
    else if (this.ritualLaw < 40) key = 'chaos';
    else if (this.ritualLaw < 60 || this.inBattle) key = 'tense';
    else if (this.ritualLaw >= 80) key = 'high';

    const sc = bases[key] || bases.peace;
    const sMul = (key === 'summit' || key === 'night') ? 1.0 : [1.02, 1.05, 0.94, 0.89][this.seasonIdx % 4];
    return sc.map(f => f * sMul * this.transposeMul);
  },

  tickStep(gen) {
    if (!this.musicOn || this.bgPaused || gen !== this.loopGen) return;
    const nextMs = this.getStepMs();
    this.musicTimer = setTimeout(() => this.tickStep(gen), nextMs);

    if (this.muted) return;
    const c = this.ensure();
    if (!c || c.state !== 'running') return;

    if (this.celebrationTimer > 0) this.celebrationTimer--;
    if (this.hujiaBurstTimer > 0) this.hujiaBurstTimer--;
    if (!this.activeMotif) this.buildPhraseVariation();

    const motif = this.activeMotif;
    const sc = this.getScale();
    const s = this.step % 16;
    const isNight = this.mood !== 'summit' && this.ritualLaw < 20;
    const isHuBurst = this.mood !== 'summit' && !isNight && this.hujiaBurstTimer > 0;
    const isChaos = this.mood !== 'summit' && this.ritualLaw >= 20 && this.ritualLaw < 40;
    const isTense = this.mood !== 'summit' && this.ritualLaw >= 40 && this.ritualLaw < 60;
    const isHigh = this.mood !== 'summit' && this.ritualLaw >= 80;

    // Subtle detune / micro-dissonance when Ritual Law is middling-low (40-59)
    const detune = isTense && Math.random() < 0.28 ? (Math.random() < 0.5 ? -14 : 14) : 0;

    // 1) Guqin Layer
    if (this.layers.qin && motif.qin[s] >= 0) {
      const deg = motif.qin[s];
      const oct = (isNight || isChaos || (!isHigh && this.section === 2)) ? 0.75 : 1.0;
      const vol = isNight ? 0.024 : (this.section === 3 ? 0.024 : 0.028);
      this.playQin(sc[deg] * (isNight ? 1.0 : oct), vol, isNight ? 2.6 : (this.section === 3 ? 2.1 : 1.5), 0, detune);
      if (isHigh && s % 4 === 0 && Math.random() < 0.5) {
        // High-ritual delicate Guqin harmonic overtone
        this.playQin(sc[(deg + 3) % 6] * 2.0, vol * 0.36, 1.5, 0.16, 0);
      } else if (!isNight && this.section === 1 && s % 4 === 0 && Math.random() < 0.45) {
        this.playQin(sc[(deg + 2) % 6] * 1.0, vol * 0.55, 1.1, 0.14, detune);
      }
    }

    // 2) Flute / Xiao OR Situational Steppe Hujia Layer
    if (this.layers.flute && motif.flute[s] >= 0) {
      // In High Ritual era (>=80), Xiao steps back so Guqin + Bells lead, entering softly only on Section 3 (留白) & first half of Section 2
      const fluteOn = isNight || isHuBurst || this.mood === 'summit'
        || (isHigh ? (this.section === 3 || (this.section === 2 && s < 8)) : (this.section >= 1));
      if (fluteOn) {
        const deg = motif.flute[s];
        // Harmonious pure 5th (1.498) in Spring for High/Summit/Peace; reserve 1.45 micro-tension strictly for Tense era (40-59)
        let regMul = 1.0;
        if (isHigh || this.mood === 'summit') {
          regMul = this.seasonIdx === 0 ? 1.498 : 1.0;
        } else if (!isNight && !isChaos) {
          regMul = this.seasonIdx === 0 ? (isTense ? 1.45 : 1.498) : (this.seasonIdx === 3 ? 0.75 : 1.0);
        }
        if (isHuBurst) {
          this.playHujia(sc[deg] * 1.0, 0.026, 1.45, 0);
        } else if (isChaos && (s === 0 || s === 8) && this.section === 1) {
          // Occasional lone distant Hujia sigh in 20-39 desolate era (non-repetitive)
          this.playHujia(sc[deg] * 1.0, 0.018, 2.0, 0);
        } else {
          const fluteVol = isNight ? 0.022 : (isHigh ? 0.013 : (this.section === 2 ? 0.020 : 0.016));
          this.playFlute(sc[deg] * regMul, fluteVol, isNight ? 2.8 : 2.1, 0, detune);
        }
      }
    }

    // 3) Bronze Bells Layer (lone funeral toll in Eternal Night, retires in 20-39 Chaos, shines at >= 80 or Summit)
    if (this.layers.bells && !isChaos && !isHuBurst && motif.bells[s] >= 0) {
      const bellOn = isNight || this.mood === 'summit' || this.celebrationTimer > 0 || isHigh || this.ritualLaw >= 60 || (this.section === 3 && s === 0);
      if (bellOn) {
        const deg = motif.bells[s];
        const oct = (this.mood === 'summit' || this.celebrationTimer > 0 || isHigh) ? 1.0 : 0.5;
        this.playBell(sc[deg] * oct, isNight ? 0.024 : ((this.mood === 'summit' || this.celebrationTimer > 0) ? 0.028 : 0.019), isNight ? 3.8 : 2.5, 0);
        if (isHigh && s === 0) {
          // Pure 5th ceremonial bell resonance
          this.playBell(sc[deg] * 1.498, 0.012, 2.2, 0.12);
        }
      }
    }

    // 4) Dynamic Drums / Woodblock / Situational Steppe Hoofbeat Layer
    if (this.layers.drums && this.mood !== 'summit' && !isHigh && this.section !== 3) {
      if (isHuBurst) {
        // Short galloping barbarian burst (only during barbarian invasion/clash, never endless loop)
        if (s % 4 === 0) this.playDrum(72, 0.042, false, 0);
        else if (s % 4 === 2) this.playDrum(116, 0.024, false, 0);
        else if (s % 4 === 3 && Math.random() < 0.65) this.playDrum(96, 0.020, false, 0);
      } else if (this.inBattle) {
        if (s % 4 === 0) this.playDrum(78, 0.040, false, 0);
        else if (s % 4 === 2) this.playDrum(112, 0.022, false, 0);
      } else if (isTense) {
        if (s % 8 === 0) this.playDrum(92, 0.022, false, 0);
        else if (s % 8 === 4) this.playDrum(420, 0.013, true, 0);
      }
    }

    this.step++;
    if (this.step % 16 === 0) {
      this.phraseCount++;
      this.section = (this.section + 1) % 4;
      if (this.section === 0 && this.phraseCount % 8 === 0 && this.mood !== 'summit') {
        this.themeIdx = this.pickThemeForMood();
      }
      this.buildPhraseVariation();
    }
  },

  startMusic() {
    if (!this.musicOn || this.bgPaused || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
    this.ensure();
    if (!this.activeMotif) this.buildPhraseVariation();
    this.stopMusicLoop();
    this.tickStep(this.loopGen);
  }
};
