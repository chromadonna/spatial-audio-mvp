import * as THREE from 'three';
import { audioEngine } from '../audio/engine';
import { normalizeVec3, orbitPosition } from '../audio/math';
import type { OrbitSourceDef, RoomDef } from '../types/scene';
import { buildRoomGroup, disposeRoomGroup } from './roomGeometry';

const LOOK_SENSITIVITY = 0.005;
const PITCH_LIMIT = Math.PI / 2 - 0.01;
/**
 * The listener/camera sits at world origin (y=0), matching every other
 * source position in this app. A room's floor has to sit below that --
 * standing at ear height, not with your eyes at floor level -- so the room
 * group is shifted down by a typical standing ear height. This only moves
 * where the room is drawn; it does not change the listener or source y=0
 * convention used everywhere else.
 */
const EYE_HEIGHT_METERS = 1.6;

/**
 * Standalone staging scene for the Room feature: renders a room shell around
 * the existing demo orbit source, using the exact same audio behavior as
 * Simple Mode (same orbitPosition math, same AudioEngine calls) so the
 * source's position is unchanged -- only the room geometry around it is new.
 * Deliberately does not share code with OrbitScene so Simple Mode is
 * guaranteed untouched while this is being proven out. Plain TypeScript --
 * no React in here; React only mounts a canvas and calls setRoom()/dispose().
 */
export class RoomScene {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly marker: THREE.Mesh;
  private readonly source: OrbitSourceDef;
  private roomGroup: THREE.Group | null = null;

  private yaw = 0;
  private pitch = 0;
  private isDragging = false;
  private lastPointer = { x: 0, y: 0 };
  private frameId: number | null = null;
  private cleanupPointer: () => void = () => {};

  private baseElapsedSec = 0;
  private runStartMs: number | null = null;
  private running = false;

  constructor(canvas: HTMLCanvasElement, source: OrbitSourceDef, initialRoom: RoomDef) {
    this.source = source;

    this.camera = new THREE.PerspectiveCamera(
      70,
      canvas.clientWidth / canvas.clientHeight || 1,
      0.1,
      100,
    );
    this.camera.position.set(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    this.scene.add(new THREE.AmbientLight(0xffffff, 1));

    const geometry = new THREE.SphereGeometry(0.15, 24, 16);
    const material = new THREE.MeshBasicMaterial({ color: 0x4fc3f7 });
    this.marker = new THREE.Mesh(geometry, material);
    this.scene.add(this.marker);

    this.setRoom(initialRoom);

    this.attachPointerControls(canvas);
    window.addEventListener('resize', this.handleResize);

    this.renderFrame();
  }

  get isRunning(): boolean {
    return this.running;
  }

  /** Rebuilds the room shell from scratch. Cheap enough to call on every control change. */
  setRoom(room: RoomDef): void {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      disposeRoomGroup(this.roomGroup);
    }
    this.roomGroup = buildRoomGroup(room);
    this.roomGroup.position.y = -EYE_HEIGHT_METERS;
    this.scene.add(this.roomGroup);
    if (!this.running) this.renderFrame();
  }

  /** Starts (or resumes) the orbiting tone. Call only after audioEngine.init() has run in a user gesture. */
  play(): void {
    if (this.running) return;
    this.running = true;
    this.runStartMs = performance.now();
    const position = orbitPosition(
      this.baseElapsedSec,
      this.source.radiusMeters,
      this.source.heightMeters,
      this.source.angularSpeedRadPerSec,
    );
    audioEngine.addSource(this.source, position);
    this.tick();
  }

  pause(): void {
    if (!this.running) return;
    this.running = false;
    this.baseElapsedSec += (performance.now() - this.runStartMs!) / 1000;
    this.runStartMs = null;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    audioEngine.removeSource(this.source.id);
  }

  dispose(): void {
    this.pause();
    window.removeEventListener('resize', this.handleResize);
    this.cleanupPointer();
    if (this.roomGroup) disposeRoomGroup(this.roomGroup);
    this.renderer.dispose();
  }

  private elapsedSec(): number {
    if (this.runStartMs === null) return this.baseElapsedSec;
    return this.baseElapsedSec + (performance.now() - this.runStartMs) / 1000;
  }

  private tick = (): void => {
    this.renderFrame();
    if (this.running) this.frameId = requestAnimationFrame(this.tick);
  };

  private renderFrame(): void {
    const position = orbitPosition(
      this.elapsedSec(),
      this.source.radiusMeters,
      this.source.heightMeters,
      this.source.angularSpeedRadPerSec,
    );
    this.marker.position.set(position.x, position.y, position.z);
    audioEngine.setSourcePosition(this.source.id, position);

    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    audioEngine.setListenerPose({
      position: { x: 0, y: 0, z: 0 },
      forward: normalizeVec3({ x: forward.x, y: forward.y, z: forward.z }),
      up: normalizeVec3({ x: up.x, y: up.y, z: up.z }),
    });

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private attachPointerControls(canvas: HTMLCanvasElement): void {
    const onPointerDown = (event: PointerEvent): void => {
      this.isDragging = true;
      this.lastPointer = { x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event: PointerEvent): void => {
      if (!this.isDragging) return;
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      this.yaw -= dx * LOOK_SENSITIVITY;
      this.pitch = Math.max(
        -PITCH_LIMIT,
        Math.min(PITCH_LIMIT, this.pitch - dy * LOOK_SENSITIVITY),
      );
      if (!this.running) this.renderFrame();
    };
    const onPointerUp = (): void => {
      this.isDragging = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    this.cleanupPointer = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }
}
