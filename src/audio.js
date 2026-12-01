/**
 * Procedural Web Audio API Sound & Adaptive Medieval Music Engine for "Рунный посох".
 *
 * Music architecture:
 * - Acoustic-styled plucked lute/harp arpeggios, wooden flute melody with soft vibrato,
 *   warm cello/bass roots, and soft frame-drum percussion in D Dorian (16-bar A/B form).
 * - Stereo damped feedback delay ("stone tower ambience") shared by musical instruments.
 * - Adaptive states: 'calm' (tutorial/shop), 'battle' (active waves), 'paused' (quiet),
 *   plus real-time low-pass time-dilation filter sweep during Slow-Motion (x0.25).
 */

// MIDI note number to Hz
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 16-bar D Dorian progression (each entry = 1 bar = 4 beats = 8 eighth-note steps)
const PROGRESSION = [
  // Section A (8 bars)
  { root: 50, chord: [62, 65, 69, 74] }, // Dm
  { root: 48, chord: [60, 64, 67, 72] }, // C
  { root: 46, chord: [58, 62, 65, 70] }, // Bb
  { root: 45, chord: [57, 61, 64, 69] }, // A
  { root: 50, chord: [62, 65, 69, 74] }, // Dm
  { root: 53, chord: [65, 69, 72, 77] }, // F
  { root: 48, chord: [60, 64, 67, 72] }, // C
  { root: 45, chord: [57, 60, 64, 69] }, // Am
  // Section B (8 bars)
  { root: 55, chord: [67, 70, 74, 79] }, // Gm
  { root: 50, chord: [62, 65, 69, 74] }, // Dm
  { root: 48, chord: [60, 64, 67, 72] }, // C
  { root: 50, chord: [62, 65, 69, 74] }, // Dm
  { root: 46, chord: [58, 62, 65, 70] }, // Bb
  { root: 48, chord: [60, 64, 67, 72] }, // C
  { root: 45, chord: [57, 61, 64, 69] }, // A
  { root: 50, chord: [62, 65, 69, 74] }  // Dm
];

// Bard flute melody in 8th-note steps (0 = rest), 16 bars * 8 = 128 steps
const FLUTE_MELODY = [
  // Bar 1 (Dm)
  74, 0, 77, 0, 79, 0, 81, 0,
  // Bar 2 (C)
  79, 0, 76, 0, 72, 0, 0, 0,
  // Bar 3 (Bb)
  74, 0, 77, 0, 74, 72, 70, 0,
  // Bar 4 (A)
  69, 0, 73, 0, 76, 0, 0, 0,
  // Bar 5 (Dm)
  74, 0, 77, 79, 81, 0, 84, 0,
  // Bar 6 (F)
  81, 0, 77, 0, 72, 0, 74, 0,
  // Bar 7 (C)
  76, 0, 79, 0, 76, 74, 72, 0,
  // Bar 8 (Am)
  74, 0, 0, 0, 69, 0, 0, 0,
  // Bar 9 (Gm)
  79, 0, 82, 0, 81, 0, 79, 0,
  // Bar 10 (Dm)
  77, 0, 74, 0, 77, 0, 0, 0,
  // Bar 11 (C)
  76, 0, 79, 0, 76, 0, 72, 0,
  // Bar 12 (Dm)
  74, 0, 0, 0, 0, 0, 74, 76,
  // Bar 13 (Bb)
  77, 0, 74, 0, 70, 0, 74, 0,
  // Bar 14 (C)
  76, 0, 79, 0, 81, 0, 79, 0,
  // Bar 15 (A)
  76, 0, 73, 0, 69, 0, 73, 0,
  // Bar 16 (Dm)
  74, 0, 0, 0, 0, 0, 0, 0
];

// Plucked lute arpeggio pattern across chord tones [0..3] per 8th-note step
const LUTE_PATTERN = [0, 1, 2, 1, 3, 2, 1, 2];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterVolume = 0.72;
    this.musicEnabled = true;
    this.musicMode = 'calm'; // 'calm' | 'battle' | 'paused'
    this.isSlowMo = false;

    this.masterGain = null;
    this.uiGain = null;
    this.battleBus = null;
    this.battleFilter = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.musicReverbSend = null;
    this.slowmoGain = null;
    this.noiseBuffer = null;

    // Lookahead music scheduler
    this.schedulerId = null;
    this.nextStepTime = 0;
    this.stepIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.value = 0.85;
      this.uiGain.connect(this.masterGain);

      // Battle SFX Bus with Slow-Mo low-pass sweep
      this.battleFilter = this.ctx.createBiquadFilter();
      this.battleFilter.type = 'lowpass';
      this.battleFilter.frequency.value = 18000;
      this.battleFilter.Q.value = 1.1;

      this.battleBus = this.ctx.createGain();
      this.battleBus.gain.value = 0.82;
      this.battleBus.connect(this.battleFilter);
      this.battleFilter.connect(this.masterGain);

      // Music Bus with gentle master warmth + Slow-Mo filter + damped echo chamber
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 9500;
      this.musicFilter.Q.value = 0.7;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.34 : 0.0001;
      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.masterGain);

      // Subtle damped delay ambience ("wooden hall") for lute & flute
      const delayL = this.ctx.createDelay(1.0);
      delayL.delayTime.value = 0.24;
      const delayR = this.ctx.createDelay(1.0);
      delayR.delayTime.value = 0.36;
      const dampFilter = this.ctx.createBiquadFilter();
      dampFilter.type = 'lowpass';
      dampFilter.frequency.value = 1500;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.26;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.22;

      this.musicReverbSend = this.ctx.createGain();
      this.musicReverbSend.gain.value = 0.65;
      this.musicReverbSend.connect(delayL);
      delayL.connect(dampFilter);
      dampFilter.connect(delayR);
      delayR.connect(feedback);
      feedback.connect(delayL);
      dampFilter.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(this.musicBus);

      // Slow-mo subtle arcane hum
      this.slowmoGain = this.ctx.createGain();
      this.slowmoGain.gain.value = 0.0001;
      this.slowmoGain.connect(this.masterGain);

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 73.42; // D2 (matches D Dorian key!)
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 110.0; // A2 fifth
      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 220;
      osc1.connect(humFilter);
      osc2.connect(humFilter);
      humFilter.connect(this.slowmoGain);
      osc1.start();
      osc2.start();

      // Shared white noise buffer
      const length = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.startMusicScheduler();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  // ==================== ADAPTIVE MUSIC SCHEDULER ====================
  startMusicScheduler() {
    if (this.schedulerId) return;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.stepIndex = 0;
    this.schedulerId = setInterval(() => this.scheduleMusicSteps(), 55);
  }

  scheduleMusicSteps() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.musicEnabled || this.muted || this.musicMode === 'paused') {
      this.nextStepTime = this.ctx.currentTime + 0.1;
      return;
    }

    const lookAhead = 0.16;
    const bpm = this.musicMode === 'battle' ? 104 : 84;
    const stepDur = (60 / bpm) / 2; // eighth note

    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this.triggerMusicStep(this.stepIndex, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 128;
    }
  }

  triggerMusicStep(step, time, stepDur) {
    const barIdx = Math.floor(step / 8);
    const inBar = step % 8;
    const bar = PROGRESSION[barIdx];
    const isBattle = this.musicMode === 'battle';

    // 1) Warm plucked Lute / Harp arpeggio
    const chordToneIdx = LUTE_PATTERN[inBar];
    const luteMidi = bar.chord[chordToneIdx];
    const luteVel = inBar === 0 ? 0.17 : (inBar % 2 === 0 ? 0.12 : 0.085);
    this.playLuteNote(midiToFreq(luteMidi), time, stepDur * 2.1, luteVel);

    // 2) Warm Bass / Cello root on beat 1 (and fifth on beat 3 in battle)
    if (inBar === 0) {
      this.playBassNote(midiToFreq(bar.root), time, stepDur * 4.2, isBattle ? 0.2 : 0.15);
    } else if (isBattle && inBar === 4) {
      this.playBassNote(midiToFreq(bar.root + 7), time, stepDur * 3.4, 0.13);
    }

    // 3) Bard Wooden Flute melody (active in battle, softly every other pass in calm)
    const melodyMidi = FLUTE_MELODY[step];
    if (melodyMidi > 0 && (isBattle || barIdx < 8)) {
      // Look ahead how many rests follow for natural legato length
      let holdSteps = 1;
      while (holdSteps < 4 && FLUTE_MELODY[(step + holdSteps) % 128] === 0) holdSteps++;
      const fluteVel = isBattle ? 0.13 : 0.085;
      this.playFluteNote(midiToFreq(melodyMidi), time, stepDur * holdSteps * 0.92, fluteVel);
    }

    // 4) Soft Bodhran frame drum & light brush shaker during Battle (quieted during Slow-Mo)
    if (isBattle && !this.isSlowMo) {
      if (inBar === 0) {
        this.playFrameDrum(time, 0.18, 92);
      } else if (inBar === 4) {
        this.playFrameDrum(time, 0.13, 108);
      } else if (inBar === 6 && barIdx % 2 === 1) {
        this.playFrameDrum(time, 0.09, 118);
      }
      if (inBar === 2 || inBar === 6) {
        this.playShaker(time, 0.035);
      }
    }
  }

  playLuteNote(freq, time, dur, vel) {
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    osc.type = 'triangle';
    harm.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    harm.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), time + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const hg = this.ctx.createGain();
    hg.gain.value = 0.25;

    osc.connect(filter);
    harm.connect(hg).connect(filter);
    filter.connect(g);
    g.connect(this.musicBus);
    g.connect(this.musicReverbSend);

    osc.start(time);
    harm.start(time);
    osc.stop(time + dur + 0.04);
    harm.stop(time + dur + 0.04);
  }

  playBassNote(freq, time, dur, vel) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp).connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  playFluteNote(freq, time, dur, vel) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    // Subtle organic vibrato
    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    vib.frequency.value = 5.1;
    vibGain.gain.value = freq * 0.0065;
    vib.connect(vibGain).connect(osc.frequency);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.055);
    g.gain.setValueAtTime(vel * 0.85, time + Math.max(0.07, dur - 0.09));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g);
    g.connect(this.musicBus);
    g.connect(this.musicReverbSend);

    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.05);
    vib.stop(time + dur + 0.05);
  }

  playFrameDrum(time, vel, startFreq = 95) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  playShaker(time, vel) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(time);
    src.stop(time + 0.05);
  }

  // ==================== CONTROLS & MODES ====================
  setMusicMode(mode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const targetGain = (!this.musicEnabled || mode === 'paused') ? 0.0001 : (mode === 'battle' ? 0.34 : 0.26);
    this.musicBus.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (enabled) this.ensureContext();
    if (this.musicBus && this.ctx) {
      const target = (!enabled || this.musicMode === 'paused') ? 0.0001 : (this.musicMode === 'battle' ? 0.34 : 0.26);
      this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
  }

  toggleMusic() {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * System-level audio suspend for GamePush ads / browser tab backgrounding.
   * Does not overwrite the player's own mute preference.
   */
  setSystemSuspended(suspended) {
    this.systemSuspended = !!suspended;
    if (!this.ctx) return;
    if (this.systemSuspended) {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      }
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.03);
      }
    }
  }

  setSlowMotion(active) {
    if (this.isSlowMo === active) return;
    this.isSlowMo = active;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.battleFilter.frequency.cancelScheduledValues(now);
    this.battleFilter.frequency.setTargetAtTime(active ? 540 : 18000, now, active ? 0.12 : 0.08);
    this.musicFilter.frequency.cancelScheduledValues(now);
    this.musicFilter.frequency.setTargetAtTime(active ? 720 : 9500, now, active ? 0.14 : 0.1);
    this.slowmoGain.gain.cancelScheduledValues(now);
    this.slowmoGain.gain.setTargetAtTime(0.0001, now, 0.08);
  }

  // ==================== TACTILE GAMEPLAY SFX ====================
  playStonePlace() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.11);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 2.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(bp).connect(ng).connect(this.uiGain);
    src.start(now);
    src.stop(now + 0.06);
  }

  playRotateClick() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playHoverTick() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.028);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g).connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playManaZap(chainLen = 5) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    // Musical D Dorian pentatonic ascending sparkle!
    const scale = [62, 65, 67, 69, 72, 74, 77, 79, 81, 86];
    const steps = Math.min(scale.length, Math.max(4, chainLen));
    for (let i = 0; i < steps; i++) {
      const t = now + i * 0.034;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const f = midiToFreq(scale[i]);
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.07);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g).connect(this.uiGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  playFireExplosion(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = tier === 3 ? 0.85 : tier === 2 ? 0.55 : 0.36;
    const vol = tier === 3 ? 0.48 : tier === 2 ? 0.36 : 0.25;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(tier === 3 ? 135 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + dur * 0.85);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(tier === 3 ? 1700 : 1150, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + dur);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.8, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp).connect(ng).connect(this.battleBus);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playShieldChime(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = tier === 3 ? [62, 69, 74, 78, 81] : tier === 2 ? [62, 67, 74, 79] : [62, 69, 74];
    notes.forEach((m, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playGoblinSupport(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const count = tier === 3 ? 3 : tier === 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1100;
      osc.frequency.setValueAtTime(420 + i * 70, t);
      osc.frequency.exponentialRampToValueAtTime(740 + i * 80, t + 0.07);
      osc.frequency.exponentialRampToValueAtTime(510, t + 0.14);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(lp).connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.17);
    }
  }

  playHammerRepair() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.06);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  playBoardShake() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(550, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(lp).connect(g).connect(this.uiGain);
    src.start(now);
    src.stop(now + 0.46);
  }

  playGateHit(heavy = false) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 110 : 150, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.28 : 0.14));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = heavy ? 420 : 680;
    g.gain.setValueAtTime(heavy ? 0.38 : 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.3 : 0.16));
    osc.connect(lp).connect(g).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playDragonRoar() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(135, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.62);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 460;
    bp.Q.value = 1.6;
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(bp).connect(g).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  playIceFreeze() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    [79, 84, 86, 91].forEach((m, i) => {
      const t = now + i * 0.035;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playBoltShot() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCoin() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    [81, 86].forEach((m, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(this.uiGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playUpgradeFanfare() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    [62, 66, 69, 74].forEach((m, i) => {
      this.playLuteNote(midiToFreq(m), now + i * 0.075, 0.55, 0.22);
    });
  }

  playThiefBonk(defeated = false) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(defeated ? 320 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(defeated ? 900 : 120, now + 0.14);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playWaveHorn() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    [50, 57, 62].forEach((m, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 780;
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      osc.connect(lp).connect(g).connect(this.uiGain);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  playDefeat() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    [62, 60, 57, 50].forEach((m, i) => {
      this.playLuteNote(midiToFreq(m), now + i * 0.22, 0.7, 0.2);
    });
  }

  playLightningZap(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = tier >= 3 ? 0.42 : tier === 2 ? 0.28 : 0.18;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2800, now);
    hp.frequency.exponentialRampToValueAtTime(680, now + dur);
    hp.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp).connect(g).connect(this.battleBus);
    src.start(now);
    src.stop(now + dur + 0.02);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + dur);
    og.gain.setValueAtTime(0.14, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(og).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playPoisonSplash(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const bubbles = tier >= 3 ? 5 : tier === 2 ? 4 : 3;
    for (let i = 0; i < bubbles; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 240 + i * 55;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.9, t + 0.09);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  playFrostCast(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = tier >= 3 ? [81, 86, 90, 93, 98] : tier === 2 ? [81, 86, 90, 93] : [81, 86, 90];
    notes.forEach((m, i) => {
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playStoneWall(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = tier >= 3 ? 0.55 : 0.32;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + dur);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(this.battleBus);
    osc.start(now);
    osc.stop(now + dur + 0.03);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    src.connect(lp).connect(ng).connect(this.battleBus);
    src.start(now);
    src.stop(now + dur);
  }

  playLightHeal(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = tier >= 3 ? [62, 66, 69, 74, 78, 81] : tier === 2 ? [62, 66, 69, 74] : [62, 69, 74];
    notes.forEach((m, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(this.battleBus);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playWindGust(tier = 1) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = tier >= 3 ? 0.52 : 0.34;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1750, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(520, now + dur);
    bp.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(g).connect(this.battleBus);
    src.start(now);
    src.stop(now + dur + 0.03);
  }
}

export const sound = new SoundEngine();
