export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ListenerPose {
  position: Vec3;
  forward: Vec3;
  up: Vec3;
}

/** Everything the audio engine needs to create a source, regardless of how it moves. */
export interface AudioSourceDescriptor {
  id: string;
  frequencyHz: number;
  gain: number;
}

export interface OrbitSourceDef extends AudioSourceDescriptor {
  kind: 'orbit';
  radiusMeters: number;
  heightMeters: number;
  angularSpeedRadPerSec: number;
}

export interface PathSourceDef extends AudioSourceDescriptor {
  kind: 'path';
  /** Closed-loop waypoints in world space; the path implicitly connects the last point back to the first. */
  points: Vec3[];
  loopDurationSec: number;
}

export type SourceDef = OrbitSourceDef | PathSourceDef;

export type RoomShape = 'rectangle' | 'l-shape';
export type RoomSurface = 'warehouse' | 'soft' | 'glass';

/**
 * A rough 3D room shell for sound sources to sit inside. All dimensions are in
 * meters, in the same right-handed Y-up world the sources already use.
 * `surface` is a visual-only tag for now (wall look) — it has no acoustic
 * effect in this version; a future mix renderer reads it for that.
 */
export interface RoomDef {
  shape: RoomShape;
  length: number;
  width: number;
  height: number;
  surface: RoomSurface;
}

export const SCENE_SCHEMA_VERSION = 1;

export interface SceneDocument {
  schemaVersion: typeof SCENE_SCHEMA_VERSION;
  sources: SourceDef[];
}
