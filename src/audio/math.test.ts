import { describe, expect, it } from 'vitest';
import { normalizeVec3, orbitPosition } from './math';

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
