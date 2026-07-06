import * as THREE from 'three';
import { audioEngine } from '../audio/engine';
import { normalizeVec3, orbitPosition } from '../audio/math';
import type { OrbitSourceDef } from '../types/scene';

const LOOK_SENSITIVITY = 0.005;
const PITCH_LIMIT = Math.PI / 2 - 0.01;

/**
 * Owns the Three.js scene, the listener-as-camera look-around controls, and the
 * per-frame drive loop that keeps the orbiting source's visual and its audio
 * position in sync. Plain TypeScript — no React in here, per the audio/scene
 * isolation rule; React only mounts a canvas and calls start()/dispose().
 */
export class OrbitScene {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly marker: THREE.Mesh;
  private readonly clock = new THREE.Clock();
  private readonly source: OrbitSourceDef;

  private yaw = 0;
  private pitch = 0;
  private isDragging = false;
  private lastPointer = { x: 0, y: 0 };
  private frameId: number | null = null;
  private cleanupPointer: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, source: OrbitSourceDef) {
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

    const grid = new THREE.GridHelper(20, 20, 0x333333, 0x222222);
    grid.position.y = -1.5;
    this.scene.add(grid);

    this.attachPointerControls(canvas);
    window.addEventListener('resize', this.handleResize);
  }

  /** Starts the orbiting tone. Call only after audioEngine.init() has run in a user gesture. */
  start(): void {
    const initialPosition = orbitPosition(
      0,
      this.source.radiusMeters,
      this.source.heightMeters,
      this.source.angularSpeedRadPerSec,
    );
    audioEngine.addSource(this.source, initialPosition);
    this.clock.start();
    this.tick();
  }

  dispose(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.cleanupPointer();
    audioEngine.removeSource(this.source.id);
    this.renderer.dispose();
  }

  private tick = (): void => {
    const elapsed = this.clock.getElapsedTime();
    const position = orbitPosition(
      elapsed,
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
    this.frameId = requestAnimationFrame(this.tick);
  };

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
