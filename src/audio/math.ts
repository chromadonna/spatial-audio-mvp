import type { Vec3 } from '../types/scene';

/** AudioParam automation time constant for setTargetAtTime; shorter zippers/clicks, longer lags. */
export const AUDIO_PARAM_SMOOTHING_SEC = 0.02;

/**
 * Position of an orbiting source at a point in time.
 * Circles counter-clockwise in the XZ plane (Three.js/Web Audio right-handed, Y-up) at a fixed height.
 */
export function orbitPosition(
  elapsedSec: number,
  radiusMeters: number,
  heightMeters: number,
  angularSpeedRadPerSec: number,
): Vec3 {
  const angle = elapsedSec * angularSpeedRadPerSec;
  return {
    x: radiusMeters * Math.cos(angle),
    y: heightMeters,
    z: radiusMeters * Math.sin(angle),
  };
}

export function normalizeVec3(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z);
  if (length === 0) return { x: 0, y: 0, z: 0 };
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}
