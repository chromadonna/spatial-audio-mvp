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

export type SourceKind = 'orbit';

export interface OrbitSourceDef {
  id: string;
  kind: SourceKind;
  frequencyHz: number;
  radiusMeters: number;
  heightMeters: number;
  angularSpeedRadPerSec: number;
  gain: number;
}

export const SCENE_SCHEMA_VERSION = 1;

export interface SceneDocument {
  schemaVersion: typeof SCENE_SCHEMA_VERSION;
  sources: OrbitSourceDef[];
}
