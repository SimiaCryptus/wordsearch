import {
  check,
  compile,
  locator,
  rat,
  eq,
  sub,
  toNumber,
  AudioEngine,
} from '../../vendor/tartlet-player.mjs';

/**
 * Zero-asset procedural Tartlet SFX Engine for Predictive Markov Wordsearch.
 * Uses per-category cooldowns and a sliding-window polyphony cap to keep
 * frame rates and Web Audio graphs crisp during rapid clicks and cascades.
 */

const OPTS = { documentId: 'wordsearch-sfx', blobIndex: '0' };
// Eb major pentatonic / major MIDI notes (harmonizes with 3/4 study waltz soundtrack.tartlet)
const SCALE_NOTES = [51, 53, 55, 58, 60, 63, 65, 67, 70, 72, 75, 77, 79, 82];

const CATEGORY_COOLDOWNS_MS = {
  select: 35,
  word: 45,
  wrong: 120,
  drop: 30,
  ui: 45,
};

const VOICE_WINDOW_MS = 250;
const MAX_VOICES_PER_WINDOW = 10;

export class SfxEngine {
  constructor(player = null) {
    this.player = player;
    this.engine = null;
    this.muted = false;
    this.volume = 0.85;
    this._cache = new Map();
    this._lastCategoryMs = new Map();
    this._voiceTimestamps = [];
    this._sustainedVoices = new Set();
  }

  /**
   * Must be invoked inside a user gesture (click / pointerdown / keydown).
   */
  async unlock() {
    if (!this.engine) {
      this.engine = await AudioEngine.create();
    }
    if (this.engine?.ctx && this.engine.ctx.state === 'suspended') {
      await this.engine.ctx.resume();
    }
    return this.engine;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopAllSustainedVoices();
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  _nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  _pruneVoiceWindow(nowMs) {
    const cutoff = nowMs - VOICE_WINDOW_MS;
    while (this._voiceTimestamps.length > 0 && this._voiceTimestamps[0] < cutoff) {
      this._voiceTimestamps.shift();
    }
  }

  _canPlayCategory(category, priority = false) {
    const nowMs = this._nowMs();
    const cooldown = CATEGORY_COOLDOWNS_MS[category] ?? 0;
    if (cooldown > 0) {
      const prev = this._lastCategoryMs.get(category) ?? -Infinity;
      if (nowMs - prev < cooldown) return false;
    }

    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) {
      return false;
    }

    if (cooldown > 0) {
      this._lastCategoryMs.set(category, nowMs);
    }
    return true;
  }

  /**
   * Trigger a single synthesized voice directly through Tartlet's AudioEngine.
   * Normalizes numeric MIDI notes to `{ kind: 'midi', value }`.
   */
  _triggerVoice(controls, dur = 0.16, delayOffset = 0, priority = false) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    const nowMs = this._nowMs();
    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) return;

    this._voiceTimestamps.push(nowMs);
    const now = this.engine.ctx.currentTime + 0.006 + delayOffset;
    const gain = Math.min(0.65, (controls.gain ?? 0.25) * this.volume);
    const normalized = { ...controls, gain };
    if (typeof normalized.note === 'number') {
      normalized.note = { kind: 'midi', value: normalized.note };
    }
    this.engine.play(normalized, now, dur);
  }

  /**
   * Compile once, cache, and play a short Tartlet pattern stinger over cycle [0, 1].
   */
  _playPattern(source, gainScale = 1) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    let compiled = this._cache.get(source);
    if (!compiled) {
      const r = check(source, OPTS);
      if (!r.program) return;
      const program = compile(r.program, { locate: locator(source), ...OPTS });
      const cps = toNumber(r.program.settings.cps);
      compiled = { program, cps };
      this._cache.set(source, compiled);
    }

    const now = this.engine.ctx.currentTime + 0.01;
    const { program, cps } = compiled;
    const events = program.query({ begin: rat(0), end: rat(1) }, { provenance: false }).events;
    for (const ev of events) {
      if (!ev.whole || !eq(ev.whole.begin, ev.part.begin)) continue;
      const at = now + toNumber(ev.whole.begin) / cps;
      const dur = toNumber(sub(ev.whole.end, ev.whole.begin)) / cps;
      const val = {
        ...ev.value,
        gain: Math.min(0.65, (ev.value.gain ?? 0.28) * this.volume * gainScale),
      };
      this.engine.play(val, at, dur);
    }
  }

  // --- Wordsearch Gameplay & UI SFX ---

  /**
   * Soft woody marimba tap when selecting the anchor letter on the grid.
   */
  playSelect({ xNorm = 0.5 } = {}) {
    if (!this._canPlayCategory('select')) return;
    const pan = 0.18 + Math.max(0, Math.min(1, xNorm)) * 0.64;
    this._triggerVoice(
      {
        note: 63, // Eb4
        s: 'sine',
        fm: 0.65,
        fmh: 4,
        peak: 5,
        peakfreq: 980,
        peakq: 2.2,
        lpf: 2400,
        attack: 0.002,
        decay: 0.065,
        sustain: 0.02,
        release: 0.08,
        pan,
        room: 0.16,
        gain: 0.22,
      },
      0.08
    );
  }

  /**
   * Ascending D-minor glass-marimba chime when finding a target or collapse word.
   */
  playWordFound({ combo = 1, wordLength = 4, xNorm = 0.5 } = {}) {
    if (!this._canPlayCategory('word', true)) return;
    const baseIdx = Math.max(0, (combo - 1) % (SCALE_NOTES.length - 3));
    const pan = 0.16 + Math.max(0, Math.min(1, xNorm)) * 0.68;
    const steps = Math.min(4, Math.max(2, Math.floor(wordLength / 2)));

    for (let i = 0; i < steps; i++) {
      const midi = SCALE_NOTES[Math.min(SCALE_NOTES.length - 1, baseIdx + i)];
      this._triggerVoice(
        {
          note: midi,
          s: 'triangle',
          timbre: 'glass',
          fm: 0.9,
          fmh: 3.5,
          peak: 4,
          peakfreq: 2200,
          peakq: 2.0,
          lpf: Math.min(4800, 1800 + combo * 240 + i * 350),
          attack: 0.003,
          decay: 0.14,
          sustain: 0.05,
          release: 0.18,
          pan,
          room: 0.3,
          gain: 0.25,
        },
        0.16,
        i * 0.055,
        true
      );
    }
  }

  /**
   * Sparkling stinger for bonus dictionary words (Classic) or letter runs (Collapse).
   */
  playBonusWord() {
    this._playPattern(
      'setcpm(200/4); $: note("eb5 g5 bb5 eb6").echo(2, 1/12, 0.5).s("triangle").timbre("soft").attack(0.003).decay(0.2).sustain(0).release(0.32).room(0.48).gain(0.26);'
    );
  }

  /**
   * Gentle low muted double-tap when a selection is not a valid word.
   */
  playWrong() {
    if (!this._canPlayCategory('wrong')) return;
    this._triggerVoice(
      {
        note: 45, // A2
        s: 'triangle',
        lpf: 780,
        attack: 0.004,
        decay: 0.09,
        sustain: 0.02,
        release: 0.07,
        gain: 0.2,
      },
      0.1
    );
    this._triggerVoice(
      {
        note: 41, // F2
        s: 'triangle',
        lpf: 680,
        attack: 0.004,
        decay: 0.11,
        sustain: 0.02,
        release: 0.09,
        gain: 0.18,
      },
      0.12,
      0.075
    );
  }

  /**
   * Soft cascading kalimba plucks when tiles drop and refill in Collapse mode.
   */
  playCollapseDrop(tileCount = 3) {
    if (!this._canPlayCategory('drop')) return;
    const notes = Math.min(5, Math.max(2, tileCount));
    for (let i = 0; i < notes; i++) {
      const midi = SCALE_NOTES[Math.max(0, 6 - i)];
      this._triggerVoice(
        {
          note: midi,
          s: 'sine',
          fm: 0.85,
          fmh: 5.4,
          peak: 4,
          peakfreq: 1350,
          peakq: 2.5,
          lpf: 2600,
          attack: 0.003,
          decay: 0.09,
          sustain: 0.02,
          release: 0.1,
          pan: 0.25 + (i / Math.max(1, notes - 1)) * 0.5,
          room: 0.24,
          gain: 0.18,
        },
        0.1,
        i * 0.045
      );
    }
  }

  /**
   * Celebratory ascending fanfare when all target words are found.
   */
  playVictory() {
    this._playPattern(
      'setcpm(180/4); $: note("eb4 g4 bb4 eb5 g5 bb5 eb6").s("triangle").timbre("soft").lpf(3600).attack(0.005).decay(0.35).sustain(0).release(0.55).room(0.58).gain(0.3);'
    );
  }

  /**
   * Subtle two-note cue on pause / resume.
   */
  playPause(paused) {
    if (!this._canPlayCategory('ui')) return;
    const notes = paused ? [70, 63] : [63, 70];
    notes.forEach((midi, i) => {
      this._triggerVoice(
        {
          note: midi,
          s: 'sine',
          lpf: 2000,
          attack: 0.005,
          decay: 0.09,
          sustain: 0.02,
          release: 0.1,
          room: 0.22,
          gain: 0.18,
        },
        0.1,
        i * 0.065
      );
    });
  }

  /**
   * Crisp UI button click.
   */
  playUiClick() {
    if (!this._canPlayCategory('ui')) return;
    this._triggerVoice(
      {
        s: 'click',
        hpf: 2500,
        decay: 0.03,
        sustain: 0,
        gain: 0.26,
      },
      0.04
    );
  }

  // --- Sustained Continuous Voices (optional) ---

  updateSustainedVoice(id, controls, glideSec = 0.1) {
    if (this.muted || !this.player || this.volume <= 0.01) {
      this.stopSustainedVoice(id);
      return;
    }
    const scaled = {
      ...controls,
      gain: Math.min(0.4, (controls.gain ?? 0.2) * this.volume),
    };
    if (!this._sustainedVoices.has(id)) {
      if (typeof this.player.noteOn === 'function') {
        this._sustainedVoices.add(id);
        this.player.noteOn(id, scaled).catch(() => {
          this._sustainedVoices.delete(id);
        });
      }
    } else if (typeof this.player.updateVoice === 'function') {
      this.player.updateVoice(id, scaled, glideSec);
    }
  }

  stopSustainedVoice(id) {
    if (this._sustainedVoices.has(id) && this.player && typeof this.player.noteOff === 'function') {
      this.player.noteOff(id);
    }
    this._sustainedVoices.delete(id);
  }

  stopAllSustainedVoices() {
    for (const id of Array.from(this._sustainedVoices)) {
      this.stopSustainedVoice(id);
    }
  }
}
