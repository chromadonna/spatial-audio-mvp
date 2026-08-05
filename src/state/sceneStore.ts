import { create } from 'zustand';
import type { OrbitSourceDef, RoomDef } from '../types/scene';

const DEMO_SOURCE: OrbitSourceDef = {
  id: 'orbit-tone-1',
  kind: 'orbit',
  frequencyHz: 440,
  radiusMeters: 3,
  heightMeters: 0,
  angularSpeedRadPerSec: (2 * Math.PI) / 8, // one full orbit every 8s
  gain: 0.4,
};

// 8m x 8m comfortably contains the demo source's 3m orbit radius with room to spare.
const DEFAULT_ROOM: RoomDef = {
  shape: 'rectangle',
  length: 8,
  width: 8,
  height: 3,
  surface: 'warehouse',
};

interface SceneState {
  /** Serializable scene document — the only thing this store holds. No audio nodes, ever. */
  sources: OrbitSourceDef[];
  room: RoomDef;
  setRoom: (updates: Partial<RoomDef>) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  sources: [DEMO_SOURCE],
  room: DEFAULT_ROOM,
  setRoom: (updates) => set((state) => ({ room: { ...state.room, ...updates } })),
}));
