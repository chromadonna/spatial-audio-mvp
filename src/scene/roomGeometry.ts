import * as THREE from 'three';
import type { RoomDef, RoomSurface } from '../types/scene';

export interface Point2D {
  x: number;
  z: number;
}

/**
 * Floor outline in the XZ plane (Y=0), centered on the listener at the
 * origin — meters, same right-handed Y-up world the sound sources use.
 * L-shape removes a quarter-sized notch from the +X/+Z corner of the
 * bounding rectangle, since length/width/height are the only inputs.
 */
export function roomFloorOutline(room: Pick<RoomDef, 'shape' | 'length' | 'width'>): Point2D[] {
  const halfL = room.length / 2;
  const halfW = room.width / 2;

  if (room.shape === 'rectangle') {
    return [
      { x: -halfL, z: -halfW },
      { x: halfL, z: -halfW },
      { x: halfL, z: halfW },
      { x: -halfL, z: halfW },
    ];
  }

  return [
    { x: -halfL, z: -halfW },
    { x: halfL, z: -halfW },
    { x: halfL, z: 0 },
    { x: 0, z: 0 },
    { x: 0, z: halfW },
    { x: -halfL, z: halfW },
  ];
}

interface SurfaceLook {
  wallColor: number;
  wallOpacity: number;
  floorColor: number;
}

const SURFACE_LOOKS: Record<RoomSurface, SurfaceLook> = {
  warehouse: { wallColor: 0x6b6f76, wallOpacity: 0.35, floorColor: 0x3a3d42 },
  soft: { wallColor: 0xc9a97e, wallOpacity: 0.35, floorColor: 0x6b5642 },
  glass: { wallColor: 0xa8d8e8, wallOpacity: 0.18, floorColor: 0x3d4a4f },
};

/** Builds the floor + wall meshes for a room. Ceiling is omitted so the inside stays visible. */
export function buildRoomGroup(room: RoomDef): THREE.Group {
  const group = new THREE.Group();
  const outline = roomFloorOutline(room);
  const look = SURFACE_LOOKS[room.surface];

  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, p.z)));
  const floorGeometry = new THREE.ShapeGeometry(shape);
  const floorMaterial = new THREE.MeshBasicMaterial({
    color: look.floorColor,
    side: THREE.DoubleSide,
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = Math.PI / 2;
  group.add(floor);

  const wallMaterial = new THREE.MeshBasicMaterial({
    color: look.wallColor,
    transparent: true,
    opacity: look.wallOpacity,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!;
    const b = outline[(i + 1) % outline.length]!;
    const edgeLength = Math.hypot(b.x - a.x, b.z - a.z);
    if (edgeLength === 0) continue;

    const wallGeometry = new THREE.PlaneGeometry(edgeLength, room.height);
    const wall = new THREE.Mesh(wallGeometry, wallMaterial);
    wall.position.set((a.x + b.x) / 2, room.height / 2, (a.z + b.z) / 2);
    wall.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    group.add(wall);
  }

  return group;
}

/** Disposes geometries/materials so a rebuilt room doesn't leak GPU resources. */
export function disposeRoomGroup(group: THREE.Group): void {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}
