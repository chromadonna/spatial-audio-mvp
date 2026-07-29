import { describe, expect, it } from 'vitest';
import {
  normalizeVec3,
  orbitPosition,
  pathPointAtProgress,
  pathPosition,
  planePositionToScreenPoint,
  screenPointToPlanePosition,
} from './math';

describe('orbitPosition', () => {
  it('starts on the +X axis at t=0', () => {
    const p = orbitPosition(0, 2, 1.5, Math.PI / 2);
    expect(p.x).toBeCloseTo(2);
    expect(p.y).toBeCloseTo(1.5);
    expect(p.z).toBeCloseTo(0);
  });

  it('reaches +Z after a quarter period', () => {
    const angularSpeed = Math.PI / 2; // full circle in 4s
    const p = orbitPosition(1, 2, 0, angularSpeed);
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(2);
  });

  it('holds height constant while orbiting', () => {
    const p = orbitPosition(3.7, 5, -1.2, 1);
    expect(p.y).toBeCloseTo(-1.2);
  });
});

describe('normalizeVec3', () => {
  it('produces a unit-length vector', () => {
    const n = normalizeVec3({ x: 3, y: 0, z: 4 });
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1);
    expect(n.x).toBeCloseTo(0.6);
    expect(n.z).toBeCloseTo(0.8);
  });

  it('returns the zero vector for a zero-length input instead of NaN', () => {
    const n = normalizeVec3({ x: 0, y: 0, z: 0 });
    expect(n).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe('pathPointAtProgress', () => {
  const square = [
    { x: 0, y: 0, z: -3 },
    { x: 2, y: 0, z: -3 },
    { x: 2, y: 2, z: -3 },
    { x: 0, y: 2, z: -3 },
  ];

  it('starts exactly at the first point', () => {
    expect(pathPointAtProgress(square, 0)).toEqual(square[0]);
  });

  it('lands on each corner at its arc-length fraction (equal-length sides)', () => {
    expect(pathPointAtProgress(square, 0.25)).toEqual(square[1]);
    expect(pathPointAtProgress(square, 0.5)).toEqual(square[2]);
    expect(pathPointAtProgress(square, 0.75)).toEqual(square[3]);
  });

  it('wraps progress >= 1 back into [0,1)', () => {
    expect(pathPointAtProgress(square, 1.25)).toEqual(square[1]);
  });

  it('closes the loop back to the first point', () => {
    const justBeforeEnd = pathPointAtProgress(square, 0.999);
    // almost all the way around the closing segment (point[3] -> point[0]), landing near point[0]
    expect(justBeforeEnd.x).toBeCloseTo(0, 1);
    expect(justBeforeEnd.y).toBeCloseTo(0, 1);
  });

  it('returns the single point for a degenerate one-point path', () => {
    expect(pathPointAtProgress([{ x: 1, y: 2, z: 3 }], 0.5)).toEqual({ x: 1, y: 2, z: 3 });
  });
});

describe('pathPosition', () => {
  it('loops back to the start after loopDurationSec', () => {
    const points = [
      { x: 0, y: 0, z: -3 },
      { x: 4, y: 0, z: -3 },
    ];
    const start = pathPosition(0, points, 4);
    const oneLoopLater = pathPosition(4, points, 4);
    expect(oneLoopLater.x).toBeCloseTo(start.x);
  });

  it('carries height (Y) through a straight-up stroke instead of flattening it', () => {
    // Simulates drawing a near-straight vertical line, as screenPointToPlanePosition
    // would produce it: x stays ~0, y climbs steadily from 0 to 3.
    const verticalStroke = [
      { x: 0, y: 0, z: -3 },
      { x: 0.02, y: 0.5, z: -3 },
      { x: -0.01, y: 1, z: -3 },
      { x: 0.01, y: 1.5, z: -3 },
      { x: 0, y: 2, z: -3 },
      { x: 0.02, y: 2.5, z: -3 },
      { x: 0, y: 3, z: -3 },
    ];
    const loopDurationSec = 12;

    const bottom = pathPosition(0, verticalStroke, loopDurationSec);
    const midway = pathPosition(loopDurationSec * 0.25, verticalStroke, loopDurationSec);
    const top = pathPosition(loopDurationSec * 0.5, verticalStroke, loopDurationSec);

    expect(bottom.y).toBeCloseTo(0, 1);
    expect(top.y).toBeCloseTo(3, 0);
    // The midpoint must sit meaningfully higher than the bottom and lower than the
    // top -- if height were being dropped, all three would collapse to the same y.
    expect(midway.y).toBeGreaterThan(bottom.y + 0.5);
    expect(midway.y).toBeLessThan(top.y);
    // x should stay near zero throughout -- a straight-up stroke shouldn't drift sideways.
    expect(Math.abs(bottom.x)).toBeLessThan(0.1);
    expect(Math.abs(midway.x)).toBeLessThan(0.1);
    expect(Math.abs(top.x)).toBeLessThan(0.1);
  });
});

describe('screenPointToPlanePosition / planePositionToScreenPoint', () => {
  const canvasWidth = 400;
  const canvasHeight = 300;
  const planeSize = 4;
  const planeDepth = -3;

  it('maps the canvas center to directly in front of the listener', () => {
    const p = screenPointToPlanePosition(
      200,
      150,
      canvasWidth,
      canvasHeight,
      planeSize,
      planeDepth,
    );
    expect(p).toEqual({ x: 0, y: 0, z: planeDepth });
  });

  it('maps rightward screen movement to +X (no axis swap)', () => {
    const p = screenPointToPlanePosition(
      200 + canvasHeight / 2,
      150,
      canvasWidth,
      canvasHeight,
      planeSize,
      planeDepth,
    );
    expect(p.x).toBeCloseTo(planeSize / 2);
    expect(p.y).toBeCloseTo(0);
  });

  it('maps upward screen movement (smaller screenY) to +Y, not -Y', () => {
    const p = screenPointToPlanePosition(
      200,
      150 - canvasHeight / 2,
      canvasWidth,
      canvasHeight,
      planeSize,
      planeDepth,
    );
    expect(p.y).toBeCloseTo(planeSize / 2);
    expect(p.x).toBeCloseTo(0);
  });

  it('round-trips through the inverse mapping', () => {
    const original = { x: 137, y: 84 };
    const world = screenPointToPlanePosition(
      original.x,
      original.y,
      canvasWidth,
      canvasHeight,
      planeSize,
      planeDepth,
    );
    const back = planePositionToScreenPoint(world, canvasWidth, canvasHeight, planeSize);
    expect(back.x).toBeCloseTo(original.x);
    expect(back.y).toBeCloseTo(original.y);
  });
});
