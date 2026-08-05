import { describe, expect, it } from 'vitest';
import { roomFloorOutline } from './roomGeometry';

describe('roomFloorOutline', () => {
  it('returns a centered rectangle matching length/width', () => {
    const points = roomFloorOutline({ shape: 'rectangle', length: 8, width: 6 });
    expect(points).toHaveLength(4);
    const xs = points.map((p) => p.x);
    const zs = points.map((p) => p.z);
    expect(Math.min(...xs)).toBeCloseTo(-4);
    expect(Math.max(...xs)).toBeCloseTo(4);
    expect(Math.min(...zs)).toBeCloseTo(-3);
    expect(Math.max(...zs)).toBeCloseTo(3);
  });

  it('is centered on the origin (the listener)', () => {
    const points = roomFloorOutline({ shape: 'rectangle', length: 10, width: 4 });
    const centerX = points.reduce((s, p) => s + p.x, 0) / points.length;
    const centerZ = points.reduce((s, p) => s + p.z, 0) / points.length;
    expect(centerX).toBeCloseTo(0);
    expect(centerZ).toBeCloseTo(0);
  });

  it('produces a 6-point L-shape that fits within the bounding rectangle', () => {
    const points = roomFloorOutline({ shape: 'l-shape', length: 8, width: 6 });
    expect(points).toHaveLength(6);
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(-4);
      expect(p.x).toBeLessThanOrEqual(4);
      expect(p.z).toBeGreaterThanOrEqual(-3);
      expect(p.z).toBeLessThanOrEqual(3);
    }
  });

  it('L-shape removes exactly the +X/+Z quarter corner', () => {
    const points = roomFloorOutline({ shape: 'l-shape', length: 8, width: 6 });
    // No point should have both x > 0 and z > 0 -- that quadrant is the notch.
    const cornerPoint = points.find((p) => p.x > 0.001 && p.z > 0.001);
    expect(cornerPoint).toBeUndefined();
  });

  it('L-shape has a larger footprint than a rectangle of the same bounding box', () => {
    const rectPoints = roomFloorOutline({ shape: 'rectangle', length: 8, width: 6 });
    const lPoints = roomFloorOutline({ shape: 'l-shape', length: 8, width: 6 });
    const shoelaceArea = (pts: { x: number; z: number }[]) => {
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        sum += a.x * b.z - b.x * a.z;
      }
      return Math.abs(sum) / 2;
    };
    expect(shoelaceArea(lPoints)).toBeLessThan(shoelaceArea(rectPoints));
    expect(shoelaceArea(lPoints)).toBeCloseTo(shoelaceArea(rectPoints) * 0.75);
  });
});
