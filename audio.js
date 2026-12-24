(() => {
  "use strict";

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // Bb Major Pentatonic: Bb4, C5, D5, F5, G5, Bb5
  const BB_PENTATONIC_MIDI = [70, 72, 74, 77, 79, 82];

  // Transposed to Bb Major (down 3 semitones from Db Major) for slowed warmth
  const CHORD_BANK = {
    Cm7:    { arp: [48, 55, 51, 60, 55, 51], color: 58, pad: [48, 55, 58, 63] },
    F7:     { arp: [53, 60, 57, 65, 60, 57], color: 63, pad: [53, 57, 60, 63] },
    Bbmaj7: { arp: [46, 53, 50, 58, 53, 50], color: 57, pad: [46, 53, 57, 62] },
    Gm7:    { arp: [43, 50, 46, 55, 50, 46], color: 53, pad: [43, 50, 53, 58] },
    D7:     { arp: [50, 57, 54, 62, 57, 54], color: 60, pad: [50, 54, 57, 60] },
    F6:     { arp: [53, 60, 57, 65, 60, 57], color: 62, pad: [53, 57, 60, 62] },
    Ebmaj7: { arp: [51, 58, 55, 63, 58, 55], color: 62, pad: [51, 55, 58, 62] }
  };

  // 24-bar waltz progression: A (8) -> B (8) -> C (8)
  const PROGRESSION = [
    "Cm7", "F7", "Bbmaj7", "Gm7", "Cm7", "F7", "Bbmaj7", "Gm7",
    "D7", "Gm7", "F6", "Bbmaj7", "D7", "Gm7", "Ebmaj7", "F7",
    "Bbmaj7", "D7", "Gm7", "Ebmaj7", "Bbmaj7", "D7", "Gm7", "Ebmaj7"
  ];

  // Sparse lyrical winter lullaby anchored on 6/8 beats 1 (step 0) and 4 (step 3)
  const MELODY_BARS = [
    { 0: [75, 2.6], 3: [74, 1.8], 5: [72, 1.2] },
    { 0: [74, 2.4], 3: [72, 2.4] },
    { 0: [70, 2.5], 3: [74, 1.8], 5: [77, 1.2] },
    { 0: [74, 4.2] },
    { 0: [75, 1.8], 2: [77, 1.1], 3: [79, 2.6] },
    { 0: [77, 2.4], 3: [75, 1.8], 5: [74, 1.2] },
    { 0: [74, 2.4], 3: [72, 2.4] },
    { 0: [70, 4.2] },

    { 0: [74, 2.4], 3: [78, 1.8], 5: [79, 1.2] },
    { 0: [79, 2.6], 3: [77, 2.4] },
    { 0: [74, 2.4], 3: [72, 1.8], 5: [74, 1.2] },
    { 0: [77, 4.2] },
    { 0: [78, 2.4], 3: [81, 1.8], 5: [79, 1.2] },
    { 0: [79, 2.6], 3: [74, 2.6] },
    { 0: [75, 2.4], 3: [74, 1.8], 5: [72, 1.2] },
    { 0: [72, 2.4], 3: [74, 2.4] },

    { 0: [77, 2.5], 3: [82, 1.9], 5: [81, 1.2] },
    { 0: [81, 2.5], 3: [78, 2.6] },
    { 0: [79, 2.4], 3: [77, 1.8], 5: [74, 1.2] },
    { 0: [75, 4.2] },
    { 0: [74, 2.4], 3: [77, 1.8], 5: [79, 1.2] },
    { 0: [78, 2.5], 3: [74, 2.6] },
    { 0: [79, 2.4], 3: [77, 1.8], 5: [75, 1.2] },
    { 0: [74, 2.4], 3: [72, 2.8] }
  ];

  const WALTZ_VELOCITIES = [1.0, 0.56, 0.65, 0.84, 0.55, 0.63];

  class PofAudioEngine {
    constructor(options = {}) {
      this.ctx = null;
      this.compressor = null;
      this.masterGain = null;
      this.bgmFadeGain = null;
      this.bgmDryGain = null;
      this.bgmWetGain = null;
      this.reverbNode = null;
      this.pianoFilter = null;
      this.boxGain = null;
      this.padFilter = null;
      this.padGain = null;
      this.sfxBus = null;
      this.sfxReverbSend = null;
      this.noiseBuf = null;
      this.rollGain = null;
      this.rollFilter = null;

      this.muted = false;
      this.unlocked = false;
      this.isNightMode = Boolean(options.isNightMode);
      this.snowmanCount = 0;

      this.schedulerId = null;
      this.nextStepTime = 0;
      this.barIndex = 0;
      this.stepIndex = 0;
      this.lastChimeIdx = -1;

      this._onVisibilityChange = this._handleVisibilityChange.bind(this);
      document.addEventListener("visibilitychange", this._onVisibilityChange);
    }

    get eighthDuration() {
      return this.isNightMode ? 0.468 : 0.42;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === "suspended" && document.visibilityState !== "hidden") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        const now = this.ctx.currentTime;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, now);
        this.compressor.knee.setValueAtTime(18, now);
        this.compressor.ratio.setValueAtTime(3.6, now);
        this.compressor.attack.setValueAtTime(0.012, now);
        this.compressor.release.setValueAtTime(0.24, now);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 0.84, now);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.bgmFadeGain = this.ctx.createGain();
        this.bgmFadeGain.gain.setValueAtTime(0.0001, now);
        this.bgmFadeGain.gain.linearRampToValueAtTime(1.0, now + 1.8);
        this.bgmFadeGain.connect(this.compressor);

        this.bgmDryGain = this.ctx.createGain();
        this.bgmDryGain.gain.setValueAtTime(0.62, now);
        this.bgmDryGain.connect(this.bgmFadeGain);

        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this._createStereoReverbIR(3.0);

        this.bgmWetGain = this.ctx.createGain();
        this.bgmWetGain.gain.setValueAtTime(0.4, now);
        this.reverbNode.connect(this.bgmWetGain);
        this.bgmWetGain.connect(this.bgmFadeGain);

        this.pianoFilter = this.ctx.createBiquadFilter();
        this.pianoFilter.type = "lowpass";
        this.pianoFilter.Q.setValueAtTime(0.65, now);
        this.pianoFilter.frequency.setValueAtTime(this._targetPianoCutoff(), now);
        this.pianoFilter.connect(this.bgmDryGain);
        this.pianoFilter.connect(this.reverbNode);

        this.boxGain = this.ctx.createGain();
        this.boxGain.gain.setValueAtTime(0.0001, now);
        this.boxGain.connect(this.bgmDryGain);
        this.boxGain.connect(this.reverbNode);

        this.padFilter = this.ctx.createBiquadFilter();
        this.padFilter.type = "lowpass";
        this.padFilter.Q.setValueAtTime(0.55, now);
        this.padFilter.frequency.setValueAtTime(this.isNightMode ? 540 : 650, now);

        this.padGain = this.ctx.createGain();
        this.padGain.gain.setValueAtTime(0.0001, now);
        this.padFilter.connect(this.padGain);
        this.padGain.connect(this.bgmDryGain);
        this.padGain.connect(this.reverbNode);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.setValueAtTime(0.92, now);
        this.sfxBus.connect(this.compressor);

        this.sfxReverbSend = this.ctx.createGain();
        this.sfxReverbSend.gain.setValueAtTime(0.36, now);
        this.sfxReverbSend.connect(this.reverbNode);

        this.noiseBuf = this._createPinkNoiseBuffer(2.6);
        this._initRollLayer();

        this.unlocked = true;
        this._applyAdaptiveTargets(true);

        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }

        this.nextStepTime = this.ctx.currentTime + 0.08;
        this._startScheduler();
      } catch {
        this.unlocked = false;
      }
    }

    _createStereoReverbIR(seconds) {
      // Warm low-pass-damped stereo noise tail avoids metallic high-frequency hiss
      const rate = this.ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const buf = this.ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let lp = 0;
        let lp2 = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, 2.75);
          const preDelayFade = i < rate * 0.018 ? i / (rate * 0.018) : 1;
          const white = Math.random() * 2 - 1;
          const alpha = clamp(0.24 - t * 0.16, 0.06, 0.24);
          lp += alpha * (white - lp);
          lp2 += (alpha * 0.85) * (lp - lp2);
          data[i] = lp2 * env * preDelayFade * 0.65;
        }
      }
      return buf;
    }

    _createPinkNoiseBuffer(seconds) {
      // Paul Kellet 7-pole pink noise approximation for soft snow friction
      const len = Math.floor(this.ctx.sampleRate * seconds);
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
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045;
        b6 = w * 0.115926;
      }
      return buf;
    }

    _initRollLayer() {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      this.rollFilter = this.ctx.createBiquadFilter();
      this.rollFilter.type = "bandpass";
      this.rollFilter.frequency.value = 500;
      this.rollFilter.Q.value = 1.35;

      const soften = this.ctx.createBiquadFilter();
      soften.type = "lowpass";
      soften.frequency.value = 1650;

      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0.0001;

      src.connect(this.rollFilter);
      this.rollFilter.connect(soften);
      soften.connect(this.rollGain);
      this.rollGain.connect(this.sfxBus);
      src.start();
    }

    _targetPianoCutoff() {
      const base = this.snowmanCount >= 1 ? 1900 : 800;
      return this.isNightMode ? base * 0.8 : base;
    }

    _applyAdaptiveTargets(immediate = false) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const tc = immediate ? 0.02 : 0.65;

      this.pianoFilter.frequency.setTargetAtTime(this._targetPianoCutoff(), now, tc);
      this.boxGain.gain.setTargetAtTime(this.snowmanCount >= 2 ? 0.92 : 0.0001, now, tc);
      this.padGain.gain.setTargetAtTime(this.snowmanCount >= 3 ? 0.82 : 0.0001, now, immediate ? 0.02 : 0.95);
      this.padFilter.frequency.setTargetAtTime(this.isNightMode ? 540 : 650, now, tc);

      const wetTarget = this.snowmanCount >= 3 ? 0.45 : 0.39;
      const dryTarget = this.snowmanCount >= 3 ? 0.56 : 0.62;
      this.bgmWetGain.gain.setTargetAtTime(wetTarget, now, tc);
      this.bgmDryGain.gain.setTargetAtTime(dryTarget, now, tc);
    }

    setWorldState(snowmanCount, nightMode = this.isNightMode) {
      const prevCount = this.snowmanCount;
      const countChanged = snowmanCount !== prevCount;
      const nightChanged = Boolean(nightMode) !== this.isNightMode;
      this.snowmanCount = snowmanCount;
      this.isNightMode = Boolean(nightMode);
      if (countChanged || nightChanged) {
        this._applyAdaptiveTargets(false);
        if (prevCount < 3 && snowmanCount >= 3 && this.unlocked && this.ctx && this.ctx.state === "running") {
          const chord = CHORD_BANK[PROGRESSION[this.barIndex]];
          this._triggerWarmPad(chord.pad, this.ctx.currentTime + 0.04, this.eighthDuration * 6);
        }
      }
    }

    updateAmbient(_dt, snowmanCount) {
      this.setWorldState(snowmanCount, this.isNightMode);
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (!this.unlocked || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.linearRampToValueAtTime(this.muted ? 0.0001 : 0.84, now + 0.15);
      if (this.muted && this.rollGain) {
        this.rollGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }
    }

    _handleVisibilityChange() {
      if (!this.unlocked || !this.ctx) return;
      if (document.visibilityState === "hidden") {
        if (this.rollGain) {
          this.rollGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
        }
        if (this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      } else if (document.visibilityState === "visible") {
        if (!this.muted && this.ctx.state === "suspended") {
          this.ctx.resume().then(() => {
            if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.08;
          }).catch(() => {});
        }
      }
    }

    _startScheduler() {
      if (this.schedulerId !== null) return;
      // 25ms timer + 120ms audio-clock lookahead prevents tempo jitter on busy mobile frames
      this.schedulerId = window.setInterval(() => {
        if (!this.unlocked || !this.ctx || this.ctx.state !== "running") return;
        const now = this.ctx.currentTime;
        if (this.nextStepTime < now - 0.25) {
          this.nextStepTime = now + 0.06;
        }
        const horizon = now + 0.12;
        while (this.nextStepTime < horizon) {
          this._scheduleStep(this.barIndex, this.stepIndex, this.nextStepTime);
          this.nextStepTime += this.eighthDuration;
          this.stepIndex += 1;
          if (this.stepIndex >= 6) {
            this.stepIndex = 0;
            this.barIndex = (this.barIndex + 1) % PROGRESSION.length;
          }
        }
      }, 25);
    }

    _scheduleStep(barIdx, stepIdx, time) {
      const chordName = PROGRESSION[barIdx];
      const chord = CHORD_BANK[chordName];
      const microOffset = stepIdx === 0 ? 0 : (Math.random() - 0.5) * 0.012;
      const t = Math.max(this.ctx.currentTime + 0.004, time + microOffset);

      const vel = WALTZ_VELOCITIES[stepIdx] * (0.93 + Math.random() * 0.14);
      const arpMidi = chord.arp[stepIdx];
      const decay = stepIdx === 0 ? 2.35 : (stepIdx === 3 ? 2.0 : 1.65);
      this._triggerFeltPianoNote(midiToFreq(arpMidi), t, 0.155 * vel, decay);

      // Subtle chord color tone on beat 4 preserves maj7/m7/6/7 harmonic richness
      if (stepIdx === 3 && chord.color) {
        this._triggerFeltPianoNote(midiToFreq(chord.color), t + 0.012, 0.062 * vel, 1.85);
      }

      if (this.snowmanCount >= 2) {
        const melEntry = MELODY_BARS[barIdx][stepIdx];
        if (melEntry) {
          const [midi, beats] = melEntry;
          const dur = clamp(beats * this.eighthDuration * 1.45, 1.4, 3.1);
          const melVel = (stepIdx === 0 ? 0.105 : 0.088) * (0.94 + Math.random() * 0.12);
          this._triggerMusicBoxNote(midiToFreq(midi), t, melVel, dur, this.boxGain);
        }
      }

      if (stepIdx === 0 && this.snowmanCount >= 3) {
        const barDur = this.eighthDuration * 6;
        this._triggerWarmPad(chord.pad, t, barDur);
      }
    }

    _triggerFeltPianoNote(freq, startTime, peakGain, decaySec) {
      const sine = this.ctx.createOscillator();
      const tri = this.ctx.createOscillator();
      const triGain = this.ctx.createGain();
      const env = this.ctx.createGain();

      sine.type = "sine";
      sine.frequency.setValueAtTime(freq, startTime);
      sine.detune.setValueAtTime(-3.5, startTime);

      tri.type = "triangle";
      tri.frequency.setValueAtTime(freq, startTime);
      tri.detune.setValueAtTime(3.5, startTime);
      triGain.gain.setValueAtTime(0.25, startTime);

      const attack = 0.028 + Math.random() * 0.007;
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decaySec);

      sine.connect(env);
      tri.connect(triGain);
      triGain.connect(env);
      env.connect(this.pianoFilter);

      const stopAt = startTime + attack + decaySec + 0.06;
      sine.start(startTime);
      tri.start(startTime);
      sine.stop(stopAt);
      tri.stop(stopAt);
    }

    _triggerMusicBoxNote(freq, startTime, peakGain, decaySec, destNode, reverbSend = null) {
      const fund = this.ctx.createOscillator();
      const oct = this.ctx.createOscillator();
      const octGain = this.ctx.createGain();
      const env = this.ctx.createGain();

      fund.type = "sine";
      fund.frequency.setValueAtTime(freq, startTime);

      oct.type = "sine";
      oct.frequency.setValueAtTime(freq * 2, startTime);
      octGain.gain.setValueAtTime(0.1, startTime);
      octGain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(decaySec * 0.55, 0.9));

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.012 + decaySec);

      fund.connect(env);
      oct.connect(octGain);
      octGain.connect(env);
      env.connect(destNode);
      if (reverbSend) env.connect(reverbSend);

      const stopAt = startTime + 0.012 + decaySec + 0.06;
      fund.start(startTime);
      oct.start(startTime);
      fund.stop(stopAt);
      oct.stop(stopAt);
    }

    _triggerWarmPad(midiNotes, startTime, barDuration) {
      const env = this.ctx.createGain();
      const attack = 1.2;
      const total = barDuration + 0.85;
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(0.036, startTime + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + total);
      env.connect(this.padFilter);

      midiNotes.forEach((m, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(midiToFreq(m), startTime);
        osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, startTime);
        osc.connect(env);
        osc.start(startTime);
        osc.stop(startTime + total + 0.08);
      });
    }

    setRollSpeed(pxPerSec) {
      if (!this.unlocked || !this.rollGain || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const norm = clamp(pxPerSec / 460, 0, 1);
      const gain = norm > 0.02 ? 0.018 + norm * 0.13 : 0.0001;
      const freq = 350 + norm * 720;
      this.rollGain.gain.setTargetAtTime(gain, t, 0.055);
      this.rollFilter.frequency.setTargetAtTime(freq, t, 0.06);
    }

    playPof(intensity = 0.7, pitchScale = 1) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(148 * pitchScale, t);
      osc.frequency.exponentialRampToValueAtTime(54 * pitchScale, t + 0.125);
      oscGain.gain.setValueAtTime(0.0001, t);
      oscGain.gain.linearRampToValueAtTime(0.15 * intensity, t + 0.012);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.165);
      osc.connect(oscGain);
      oscGain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.18);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(820, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + 0.11);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t);
      nGain.gain.linearRampToValueAtTime(0.17 * intensity, t + 0.014);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.sfxBus);
      noise.start(t, Math.random() * 1.4, 0.16);
    }

    playAwaken(tiers) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      this.playPof(0.82, tiers === 3 ? 0.92 : 1.04);
      const now = this.ctx.currentTime;
      const chord = tiers === 3 ? [70, 74, 77] : [70, 74];
      chord.forEach((m, i) => {
        this._triggerMusicBoxNote(midiToFreq(m), now + i * 0.08, 0.11, 1.55, this.sfxBus, this.sfxReverbSend);
      });
    }

    playSnowmanChime() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      let idx = Math.floor(Math.random() * BB_PENTATONIC_MIDI.length);
      if (idx === this.lastChimeIdx) idx = (idx + 1) % BB_PENTATONIC_MIDI.length;
      this.lastChimeIdx = idx;
      const freq = midiToFreq(BB_PENTATONIC_MIDI[idx]);
      this._triggerMusicBoxNote(freq, this.ctx.currentTime, 0.13, 1.45, this.sfxBus, this.sfxReverbSend);
    }

    playRareJokeBloop() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Playful 2-note Bb-tuned rubbery bloop-boing (D5->G5->F5, F5->Bb5->G5)
      const notes = [
        { f0: midiToFreq(74) * 0.52, f1: midiToFreq(79) * 0.68, f2: midiToFreq(77) * 0.62, start: 0, dur: 0.15 },
        { f0: midiToFreq(77) * 0.58, f1: midiToFreq(82) * 0.72, f2: midiToFreq(79) * 0.66, start: 0.12, dur: 0.19 }
      ];
      notes.forEach((n) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.f0, t + n.start);
        osc.frequency.exponentialRampToValueAtTime(n.f1, t + n.start + n.dur * 0.5);
        osc.frequency.exponentialRampToValueAtTime(n.f2, t + n.start + n.dur);
        g.gain.setValueAtTime(0.0001, t + n.start);
        g.gain.linearRampToValueAtTime(0.125, t + n.start + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n.start + n.dur);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t + n.start);
        osc.stop(t + n.start + n.dur + 0.03);
      });
    }

    playPanicTick(progress) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const baseFreq = midiToFreq(70) * (0.5 + progress * 0.42);
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t + 0.055);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.075);
    }

    playBoingPof() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const boing = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      boing.type = "sine";
      boing.frequency.setValueAtTime(165, t);
      boing.frequency.exponentialRampToValueAtTime(355, t + 0.095);
      boing.frequency.exponentialRampToValueAtTime(112, t + 0.32);
      bGain.gain.setValueAtTime(0.0001, t);
      bGain.gain.linearRampToValueAtTime(0.17, t + 0.015);
      bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      boing.connect(bGain);
      bGain.connect(this.sfxBus);
      boing.start(t);
      boing.stop(t + 0.37);

      const puff = this.ctx.createBufferSource();
      puff.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(980, t);
      lp.frequency.exponentialRampToValueAtTime(210, t + 0.34);
      const pGain = this.ctx.createGain();
      pGain.gain.setValueAtTime(0.0001, t);
      pGain.gain.linearRampToValueAtTime(0.26, t + 0.025);
      pGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      puff.connect(lp);
      lp.connect(pGain);
      pGain.connect(this.sfxBus);
      puff.start(t, Math.random(), 0.42);

      [77, 79, 82].forEach((m, i) => {
        this._triggerMusicBoxNote(midiToFreq(m), t + 0.04 + i * 0.05, 0.068, 1.0, this.sfxBus, this.sfxReverbSend);
      });
    }

    playShootingStarHarp() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const gliss = [70, 72, 74, 77, 79, 82];
      gliss.forEach((m, i) => {
        this._triggerMusicBoxNote(
          midiToFreq(m),
          now + i * 0.048,
          0.092 - i * 0.007,
          1.65,
          this.sfxBus,
          this.sfxReverbSend
        );
      });
    }

    playMoonChime(step) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const single = [74, 77, 82][clamp(step - 1, 0, 2)];
      this._triggerMusicBoxNote(midiToFreq(single), now, 0.11, 2.0, this.sfxBus, this.sfxReverbSend);
      if (step >= 3) {
        [70, 74, 77, 79, 82].forEach((m, i) => {
          this._triggerMusicBoxNote(midiToFreq(m), now + 0.09 + i * 0.095, 0.075, 2.4, this.sfxBus, this.sfxReverbSend);
        });
      }
    }

    playWindSwirl(duration = 1.8) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.85;
      bp.frequency.setValueAtTime(230, t);
      bp.frequency.exponentialRampToValueAtTime(810, t + duration * 0.45);
      bp.frequency.exponentialRampToValueAtTime(250, t + duration);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.2, t + duration * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(t);
      src.stop(t + duration + 0.08);

      [70, 74, 77, 82].forEach((m, i) => {
        this._triggerMusicBoxNote(midiToFreq(m), t + 0.16 + i * 0.12, 0.052, 1.6, this.sfxBus, this.sfxReverbSend);
      });
    }

    playCatPurr() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const carrier = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoDepth = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      const amp = this.ctx.createGain();

      // 24 Hz AM low-pass filtered triangle creates warm purring rumble
      carrier.type = "triangle";
      carrier.frequency.setValueAtTime(98, t);
      carrier.frequency.linearRampToValueAtTime(88, t + 1.2);

      lfo.type = "sine";
      lfo.frequency.setValueAtTime(24, t);
      lfoDepth.gain.value = 0.044;

      lp.type = "lowpass";
      lp.frequency.value = 240;

      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.082, t + 0.18);
      amp.gain.setValueAtTime(0.078, t + 0.85);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.32);

      lfo.connect(lfoDepth);
      lfoDepth.connect(amp.gain);
      carrier.connect(lp);
      lp.connect(amp);
      amp.connect(this.sfxBus);

      carrier.start(t);
      lfo.start(t);
      carrier.stop(t + 1.36);
      lfo.stop(t + 1.36);
    }

    playAccessoryPop() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this._triggerMusicBoxNote(midiToFreq(77), now, 0.095, 1.1, this.sfxBus, this.sfxReverbSend);
      this._triggerMusicBoxNote(midiToFreq(82), now + 0.06, 0.075, 1.25, this.sfxBus, this.sfxReverbSend);
    }

    playCameraShutter() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.19, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(t, 0.2, 0.09);
    }
  }

  window.PofAudioEngine = PofAudioEngine;
})();
