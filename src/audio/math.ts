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

function closedLoopCumulativeLengths(points: Vec3[]): { cumulative: number[]; total: number } {
  const cumulative = [0];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const segmentLength = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cumulative.push(cumulative[i]! + segmentLength);
  }
  return { cumulative, total: cumulative[points.length]! };
}

/**
 * Position at normalized progress `t` (wraps to [0,1)) along a closed loop
 * through `points`, walking the polyline by arc length so speed stays even
 * even though drawn points are unevenly spaced. The loop implicitly connects
 * the last point back to the first.
 */
export function pathPointAtProgress(points: Vec3[], t: number): Vec3 {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (points.length === 1) return points[0]!;

  const wrapped = ((t % 1) + 1) % 1;
  const { cumulative, total } = closedLoopCumulativeLengths(points);
  if (total === 0) return points[0]!;

  const target = wrapped * total;
  let i = 0;
  while (i < points.length - 1 && cumulative[i + 1]! < target) i++;

  const segStart = cumulative[i]!;
  const segLen = cumulative[i + 1]! - segStart;
  const localT = segLen === 0 ? 0 : (target - segStart) / segLen;

  const a = points[i]!;
  const b = points[(i + 1) % points.length]!;
  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
    z: a.z + (b.z - a.z) * localT,
  };
}

/** Position along a looping path at a point in time, looping every `loopDurationSec`. */
export function pathPosition(elapsedSec: number, points: Vec3[], loopDurationSec: number): Vec3 {
  if (loopDurationSec <= 0) return pathPointAtProgress(points, 0);
  return pathPointAtProgress(points, elapsedSec / loopDurationSec);
}

/**
 * Maps a 2D screen point to a position on the vertical plane directly in
 * front of the listener, in the app's existing right-handed, Y-up world.
 * Screen X maps straight across to world X (right stays right, since the
 * default listener orientation's right vector is +X). Screen Y is flipped:
 * screen coordinates grow downward, world coordinates grow upward, so
 * "up" on screen must become +Y, not -Y. That is the one sign flip here —
 * X is untouched and no axis is swapped with another.
 */
export function screenPointToPlanePosition(
  screenX: number,
  screenY: number,
  canvasWidth: number,
  canvasHeight: number,
  planeSizeMeters: number,
  planeDepthMeters: number,
): Vec3 {
  const metersPerPixel = planeSizeMeters / Math.min(canvasWidth, canvasHeight);
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;
  return {
    x: (screenX - centerX) * metersPerPixel,
    y: (centerY - screenY) * metersPerPixel,
    z: planeDepthMeters,
  };
}

/** Inverse of screenPointToPlanePosition, for drawing a world-space position back onto the canvas. */
export function planePositionToScreenPoint(
  position: Vec3,
  canvasWidth: number,
  canvasHeight: number,
  planeSizeMeters: number,
): { x: number; y: number } {
  const pixelsPerMeter = Math.min(canvasWidth, canvasHeight) / planeSizeMeters;
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;
  return {
    x: centerX + position.x * pixelsPerMeter,
    y: centerY - position.y * pixelsPerMeter,
  };
}
