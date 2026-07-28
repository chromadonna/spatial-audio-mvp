import type { AudioSourceDescriptor, ListenerPose, Vec3 } from '../types/scene';
import { AUDIO_PARAM_SMOOTHING_SEC } from './math';

/** PannerNode's HRTF convolver is expensive; cap concurrent sources and warn rather than crash. */
const MAX_HRTF_SOURCES = 16;

interface EngineSource {
  oscillator: OscillatorNode;
  gain: GainNode;
  panner: PannerNode;
}

/**
 * Plain-TypeScript audio engine. React (or any caller) talks to this through the
 * imperative methods below only — nothing here is a React hook or component, and
 * no caller should ever touch an AudioContext, node, or buffer directly.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private readonly sources = new Map<string, EngineSource>();

  /** Must be called synchronously inside a user gesture handler (click/tap/keydown). */
  init(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    // Safari needs resume() invoked in the same call stack as the gesture, even
    // though the resulting promise resolves later.
    void this.ctx.resume();
  }

  get isInitialized(): boolean {
    return this.ctx !== null;
  }

  addSource(def: AudioSourceDescriptor, initialPosition: Vec3): void {
    const ctx = this.requireContext();
    if (this.sources.has(def.id)) return;
    if (this.sources.size >= MAX_HRTF_SOURCES) {
      console.warn(
        `AudioEngine: refusing to add source "${def.id}" — HRTF source cap (${MAX_HRTF_SOURCES}) reached.`,
      );
      return;
    }

    const oscillator = ctx.createOscillator();
    oscillator.frequency.value = def.frequencyHz;

    const gain = ctx.createGain();
    gain.gain.value = def.gain;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.positionX.value = initialPosition.x;
    panner.positionY.value = initialPosition.y;
    panner.positionZ.value = initialPosition.z;

    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(ctx.destination);
    oscillator.start();

    this.sources.set(def.id, { oscillator, gain, panner });
  }

  setSourcePosition(id: string, position: Vec3): void {
    const ctx = this.requireContext();
    const source = this.sources.get(id);
    if (!source) return;
    const t = ctx.currentTime;
    source.panner.positionX.setTargetAtTime(position.x, t, AUDIO_PARAM_SMOOTHING_SEC);
    source.panner.positionY.setTargetAtTime(position.y, t, AUDIO_PARAM_SMOOTHING_SEC);
    source.panner.positionZ.setTargetAtTime(position.z, t, AUDIO_PARAM_SMOOTHING_SEC);
  }

  removeSource(id: string): void {
    const source = this.sources.get(id);
    if (!source) return;
    source.oscillator.stop();
    source.oscillator.disconnect();
    source.gain.disconnect();
    source.panner.disconnect();
    this.sources.delete(id);
  }

  setListenerPose(pose: ListenerPose): void {
    const ctx = this.requireContext();
    const t = ctx.currentTime;
    const { listener } = ctx;
    listener.positionX.setTargetAtTime(pose.position.x, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.positionY.setTargetAtTime(pose.position.y, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.positionZ.setTargetAtTime(pose.position.z, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.forwardX.setTargetAtTime(pose.forward.x, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.forwardY.setTargetAtTime(pose.forward.y, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.forwardZ.setTargetAtTime(pose.forward.z, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.upX.setTargetAtTime(pose.up.x, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.upY.setTargetAtTime(pose.up.y, t, AUDIO_PARAM_SMOOTHING_SEC);
    listener.upZ.setTargetAtTime(pose.up.z, t, AUDIO_PARAM_SMOOTHING_SEC);
  }

  dispose(): void {
    for (const id of [...this.sources.keys()]) {
      this.removeSource(id);
    }
    void this.ctx?.close();
    this.ctx = null;
  }

  private requireContext(): AudioContext {
    if (!this.ctx) {
      throw new Error('AudioEngine.init() must be called (inside a user gesture) before use.');
    }
    return this.ctx;
  }
}

/** Exactly one AudioContext for the whole app; created lazily via init(). */
export const audioEngine = new AudioEngine();
