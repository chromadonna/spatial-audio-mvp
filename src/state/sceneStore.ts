import { create } from 'zustand';
import type { OrbitSourceDef } from '../types/scene';

const DEMO_SOURCE: OrbitSourceDef = {
  id: 'orbit-tone-1',
  kind: 'orbit',
  frequencyHz: 440,
  radiusMeters: 3,
  heightMeters: 0,
  angularSpeedRadPerSec: (2 * Math.PI) / 8, // one full orbit every 8s
  gain: 0.4,
};

interface SceneState {
  /** Serializable scene document — the only thing this store holds. No audio nodes, ever. */
  sources: OrbitSourceDef[];
  audioStarted: boolean;
  setAudioStarted: (started: boolean) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  sources: [DEMO_SOURCE],
  audioStarted: false,
  setAudioStarted: (started) => set({ audioStarted: started }),
}));
