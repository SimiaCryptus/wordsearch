import { defineTartletPlayer } from '../../vendor/tartlet-player.mjs';
import { SfxEngine } from './sfxEngine.js';
import { createAudioSync } from './audioSync.js';

/**
 * Coordinates the adaptive Tartlet soundtrack (`<tartlet-player>`) and procedural SfxEngine
 * for Predictive Markov Wordsearch.
 * Strictly defers Web Audio startup until the first user gesture.
 *
 * Performance safeguards:
 *  - Batches & debounces `player.setParams()` (~200ms steady-state cadence, 60ms min debounce
 *    floor for discrete state transitions)
 *  - Quantizes and diffs every parameter against the last sent snapshot, transmitting only
 *    changed keys and skipping worker IPC when nothing meaningfully changed
 */

const PARAM_BATCH_INTERVAL = 0.2; // 5 Hz steady-state batching
const PARAM_URGENT_DEBOUNCE = 0.06; // Min debounce floor for discrete state changes

function quantize(val, step) {
  return Math.round(val / step) * step;
}

export class AudioManager {
  constructor(playerElement, { onAudioPrefsChange } = {}) {
    defineTartletPlayer();
    this.player = playerElement;
    this.sfx = new SfxEngine(playerElement);
    this.unlocked = false;
    this.muted = false;
    this.musicEnabled = true;
    this._sourceLoaded = false;
    this._onAudioPrefsChange = typeof onAudioPrefsChange === 'function' ? onAudioPrefsChange : null;

    // Batch / debounce state
    this._paramAccum = 0;
    this._urgentDirty = false;
    this._prevDiscreteKey = '';
    this._lastParams = null;
    this._sentParams = {};
    this._paramFlushCount = 0;

    // Smoothed soundtrack parameters
    this._cutoff = 1150;
    this._energy = 0.36;
    this._space = 0.32;
    this._tension = 0.16;

    // Live gameplay telemetry snapshot (updated by playMode / collapseMode / app)
    this._telemetry = {
      progress: 0,
      streak: 0,
      paused: false,
      configOpen: false,
      mode: 'play',
      cascadeBoost: 0,
    };

    this.audioSync = createAudioSync({
      onApply: (prefs, meta) => this._applyAudioPrefs(prefs, meta),
    });
  }

  _applyAudioPrefs(prefs, meta) {
    this.muted = Boolean(prefs.muted);
    this.musicEnabled = !prefs.musicMuted;
    const sfxMuted = Boolean(prefs.muted || prefs.sfxMuted);
    this.sfx.setMuted(sfxMuted);
    this.sfx.setVolume(0.85 * (prefs.volume ?? 1));

    if (this.player) {
      if (this.muted || !this.musicEnabled) {
        if (this.player.playing) this.player.stop();
      } else if (this.unlocked && !this.player.playing) {
        this.player.play().catch(() => {});
      }
    }

    if (this._onAudioPrefsChange) {
      this._onAudioPrefsChange(prefs, meta);
    }
  }

  destroy() {
    if (this.audioSync) {
      this.audioSync.destroy();
    }
  }

  get paramFlushCount() {
    return this._paramFlushCount;
  }

  getLastParams() {
    return this._lastParams ? { ...this._lastParams } : null;
  }

  setTelemetry(partial) {
    Object.assign(this._telemetry, partial);
  }

  async loadSoundtrack(url = './audio/soundtrack.tartlet') {
    if (this._sourceLoaded || !this.player) return;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return;
      this.player.source = await resp.text();
      this._sourceLoaded = true;
      this._sentParams = {};
    } catch (err) {
      console.warn('Could not load Tartlet soundtrack:', err);
    }
  }

  /**
   * Call inside a user gesture (click, pointerdown, keydown) to unlock Web Audio.
   */
  async unlockAndStartMusic() {
    await this.sfx.unlock();
    this.unlocked = true;
    if (!this._sourceLoaded) {
      await this.loadSoundtrack();
    }
    if (!this.audioSync.isMusicMuted() && this.player && !this.player.playing) {
      try {
        await this.player.play();
      } catch (err) {
        console.warn('Tartlet player play() deferred:', err);
      }
    }
  }

  toggleMute() {
    const next = this.audioSync.toggleMute();
    return next.muted;
  }

  setMuted(muted) {
    this.audioSync.set({ muted: Boolean(muted) });
  }

  setMusicEnabled(enabled) {
    this.audioSync.set({ musicMuted: !enabled });
  }

  /**
   * Continuously steer Tartlet soundtrack `param(...)` values from live gameplay telemetry,
   * with smoothing, debouncing, quantization, and delta-diffing.
   */
  update(dt, overrideTelemetry = null) {
    if (!this.unlocked || this.muted) return;

    const t = overrideTelemetry ? { ...this._telemetry, ...overrideTelemetry } : this._telemetry;
    const progress = Math.max(0, Math.min(1, t.progress ?? 0));
    const streak = Math.max(0, t.streak ?? t.combo ?? 0);
    const paused = Boolean(t.paused ?? t.slowMo ?? false);
    const configOpen = Boolean(t.configOpen ?? false);
    const mode = t.mode ?? 'play';
    const cascadeBoost = Math.max(0, Math.min(1, t.cascadeBoost ?? 0));

    // Gently decay transient cascadeBoost on the internal telemetry object
    if (!overrideTelemetry && this._telemetry.cascadeBoost > 0) {
      this._telemetry.cascadeBoost = Math.max(0, this._telemetry.cascadeBoost - dt * 0.4);
    }

    const subdued = paused || configOpen;
    const discreteKey = `${subdued ? 1 : 0}|${mode}`;
    if (discreteKey !== this._prevDiscreteKey) {
      this._prevDiscreteKey = discreteKey;
      this._urgentDirty = true;
    }

    this._paramAccum += dt;
    const minInterval = this._urgentDirty ? PARAM_URGENT_DEBOUNCE : PARAM_BATCH_INTERVAL;
    if (this._paramAccum < minInterval || !this.player || !this.player.playing) return;
    this._paramAccum = 0;
    this._urgentDirty = false;

    const targetCutoff = subdued
      ? 580
      : Math.min(4000, 1100 + streak * 260 + progress * 1100 + cascadeBoost * 700);
    const targetEnergy = subdued
      ? 0.18
      : Math.min(0.92, 0.34 + streak * 0.065 + progress * 0.25 + cascadeBoost * 0.2);
    const targetSpace = subdued
      ? 0.68
      : Math.min(0.74, 0.28 + (mode === 'collapse' ? 0.1 : 0) + cascadeBoost * 0.24);
    const targetTension = subdued
      ? 0.1
      : Math.max(0.1, Math.min(0.86, 0.14 + progress * 0.48 + Math.min(0.28, streak * 0.05)));

    const k = 0.45;
    this._cutoff += (targetCutoff - this._cutoff) * k;
    this._energy += (targetEnergy - this._energy) * k;
    this._space += (targetSpace - this._space) * k;
    this._tension += (targetTension - this._tension) * k;

    const nextParams = {
      cutoff: quantize(this._cutoff, 50),
      energy: Number(quantize(this._energy, 0.02).toFixed(2)),
      space: Number(quantize(this._space, 0.02).toFixed(2)),
      tension: Number(quantize(this._tension, 0.02).toFixed(2)),
    };

    const delta = {};
    let changed = false;
    for (const key in nextParams) {
      if (this._sentParams[key] !== nextParams[key]) {
        delta[key] = nextParams[key];
        this._sentParams[key] = nextParams[key];
        changed = true;
      }
    }

    this._lastParams = nextParams;
    if (changed) {
      this._paramFlushCount += 1;
      this.player.setParams(delta);
    }
  }
}
