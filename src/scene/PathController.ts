import { audioEngine } from '../audio/engine';
import {
  pathPosition,
  planePositionToScreenPoint,
  screenPointToPlanePosition,
} from '../audio/math';
import type { PathSourceDef, Vec3 } from '../types/scene';

/** The drawing surface represents a square this many meters wide/tall on the vertical plane. */
const PLANE_SIZE_METERS = 8;
/** Fixed depth of that plane in front of the listener (matches Simple Mode's orbit radius). */
const PLANE_DEPTH_METERS = -3;
/** Minimum pixel movement before a new point is recorded, so slow strokes don't produce huge arrays. */
const MIN_POINT_DISTANCE_PX = 3;
/** Loop length for path playback. Deliberately slow so height/left-right movement is easy to track. */
const LOOP_DURATION_SEC = 12;

const SOURCE_ID = 'author-path-1';
const FREQUENCY_HZ = 440;
const GAIN = 0.4;

const CANVAS_RESOLUTION = 900;

const CANONICAL_LISTENER_POSE = {
  position: { x: 0, y: 0, z: 0 },
  forward: { x: 0, y: 0, z: -1 },
  up: { x: 0, y: 1, z: 0 },
};

interface PathControllerCallbacks {
  /** Called whenever the drawn path gains/loses enough points to be playable. */
  onPathChange: (hasEnoughPoints: boolean) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
}

/**
 * Owns the 2D drawing surface for Author Mode: captures a freehand stroke,
 * maps it onto the vertical plane in front of the listener (see
 * screenPointToPlanePosition), and drives the HRTF panner along that path
 * when played. Plain TypeScript — no React in here, per the audio/scene
 * isolation rule; React only mounts a canvas and calls play()/stop()/dispose().
 */
export class PathController {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx2d: CanvasRenderingContext2D;
  private readonly callbacks: PathControllerCallbacks;
  private readonly cleanupPointer: () => void;

  private points: Vec3[] = [];
  private isDrawing = false;
  private lastPointerScreen = { x: 0, y: 0 };

  private isPlaying = false;
  private runStartMs = 0;
  private frameId: number | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: PathControllerCallbacks) {
    this.canvas = canvas;
    this.canvas.width = CANVAS_RESOLUTION;
    this.canvas.height = CANVAS_RESOLUTION;
    this.canvas.style.touchAction = 'none';

    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) throw new Error('PathController: 2D canvas context unavailable.');
    this.ctx2d = ctx2d;
    this.callbacks = callbacks;

    this.cleanupPointer = this.attachPointerControls();
    this.redraw();
  }

  get hasEnoughPoints(): boolean {
    return this.points.length >= 2;
  }

  /** Sends the tone tracing the drawn path in a loop. No-op if the path is too short. */
  play(): void {
    if (this.isPlaying || !this.hasEnoughPoints) return;
    this.isPlaying = true;
    this.runStartMs = performance.now();

    // Author Mode has no camera drag, so the listener always faces forward.
    audioEngine.setListenerPose(CANONICAL_LISTENER_POSE);

    const descriptor: PathSourceDef = {
      id: SOURCE_ID,
      kind: 'path',
      frequencyHz: FREQUENCY_HZ,
      gain: GAIN,
      points: this.points,
      loopDurationSec: LOOP_DURATION_SEC,
    };
    audioEngine.addSource(descriptor, pathPosition(0, this.points, LOOP_DURATION_SEC));

    this.callbacks.onPlayStateChange(true);
    this.tick();
  }

  stop(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    audioEngine.removeSource(SOURCE_ID);
    this.callbacks.onPlayStateChange(false);
    this.redraw();
  }

  dispose(): void {
    this.stop();
    this.cleanupPointer();
  }

  private tick = (): void => {
    const elapsedSec = (performance.now() - this.runStartMs) / 1000;
    const position = pathPosition(elapsedSec, this.points, LOOP_DURATION_SEC);
    audioEngine.setSourcePosition(SOURCE_ID, position);
    this.redraw(position);
    if (this.isPlaying) this.frameId = requestAnimationFrame(this.tick);
  };

  private redraw(markerWorldPosition?: Vec3): void {
    const { ctx2d, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;

    ctx2d.fillStyle = '#0b0d10';
    ctx2d.fillRect(0, 0, width, height);

    ctx2d.strokeStyle = '#4a5563';
    ctx2d.lineWidth = 1;
    const gridStep = width / 8;
    for (let i = 1; i < 8; i++) {
      ctx2d.beginPath();
      ctx2d.moveTo(i * gridStep, 0);
      ctx2d.lineTo(i * gridStep, height);
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.moveTo(0, i * gridStep);
      ctx2d.lineTo(width, i * gridStep);
      ctx2d.stroke();
    }

    this.drawListenerMarker(width, height);

    if (this.points.length > 0) {
      ctx2d.strokeStyle = '#4fc3f7';
      ctx2d.lineWidth = 3;
      ctx2d.lineJoin = 'round';
      ctx2d.lineCap = 'round';
      ctx2d.beginPath();
      const first = planePositionToScreenPoint(this.points[0]!, width, height, PLANE_SIZE_METERS);
      ctx2d.moveTo(first.x, first.y);
      for (const point of this.points.slice(1)) {
        const screen = planePositionToScreenPoint(point, width, height, PLANE_SIZE_METERS);
        ctx2d.lineTo(screen.x, screen.y);
      }
      if (this.points.length >= 2) {
        // Faintly show the closing segment, since playback loops back to the start.
        ctx2d.stroke();
        ctx2d.strokeStyle = '#4fc3f766';
        ctx2d.beginPath();
        const last = planePositionToScreenPoint(
          this.points[this.points.length - 1]!,
          width,
          height,
          PLANE_SIZE_METERS,
        );
        ctx2d.moveTo(last.x, last.y);
        ctx2d.lineTo(first.x, first.y);
      }
      ctx2d.stroke();
    }

    if (markerWorldPosition) {
      const screen = planePositionToScreenPoint(
        markerWorldPosition,
        width,
        height,
        PLANE_SIZE_METERS,
      );
      ctx2d.fillStyle = '#4fc3f7';
      ctx2d.beginPath();
      ctx2d.arc(screen.x, screen.y, 9, 0, Math.PI * 2);
      ctx2d.fill();
    }
  }

  /** Marks directly in front of the listener — where "straight ahead, at ear height" lands on this plane. */
  private drawListenerMarker(width: number, height: number): void {
    const { ctx2d } = this;
    const cx = width / 2;
    const cy = height / 2;
    const headRadius = width * 0.022;

    ctx2d.fillStyle = '#f2a65a';
    ctx2d.strokeStyle = '#f2a65a';

    // Small ears, then the head, so the head circle draws on top.
    ctx2d.beginPath();
    ctx2d.arc(cx - headRadius * 0.95, cy, headRadius * 0.35, 0, Math.PI * 2);
    ctx2d.arc(cx + headRadius * 0.95, cy, headRadius * 0.35, 0, Math.PI * 2);
    ctx2d.fill();

    ctx2d.beginPath();
    ctx2d.arc(cx, cy, headRadius, 0, Math.PI * 2);
    ctx2d.fill();

    ctx2d.font = `${Math.round(width * 0.02)}px system-ui, sans-serif`;
    ctx2d.textAlign = 'center';
    ctx2d.fillText('you', cx, cy + headRadius * 2.6);
  }

  private toCanvasPoint(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  private attachPointerControls(): () => void {
    const onPointerDown = (event: PointerEvent): void => {
      if (this.isPlaying) return;
      this.canvas.setPointerCapture(event.pointerId);
      const p = this.toCanvasPoint(event);
      this.isDrawing = true;
      this.lastPointerScreen = p;
      this.points = [
        screenPointToPlanePosition(
          p.x,
          p.y,
          this.canvas.width,
          this.canvas.height,
          PLANE_SIZE_METERS,
          PLANE_DEPTH_METERS,
        ),
      ];
      this.callbacks.onPathChange(false);
      this.redraw();
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (!this.isDrawing) return;
      const p = this.toCanvasPoint(event);
      const dx = p.x - this.lastPointerScreen.x;
      const dy = p.y - this.lastPointerScreen.y;
      if (Math.hypot(dx, dy) < MIN_POINT_DISTANCE_PX) return;
      this.lastPointerScreen = p;
      this.points.push(
        screenPointToPlanePosition(
          p.x,
          p.y,
          this.canvas.width,
          this.canvas.height,
          PLANE_SIZE_METERS,
          PLANE_DEPTH_METERS,
        ),
      );
      this.redraw();
    };

    const onPointerUp = (): void => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this.callbacks.onPathChange(this.hasEnoughPoints);
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.canvas.addEventListener('pointermove', onPointerMove);
    this.canvas.addEventListener('pointerup', onPointerUp);
    this.canvas.addEventListener('pointercancel', onPointerUp);

    return () => {
      this.canvas.removeEventListener('pointerdown', onPointerDown);
      this.canvas.removeEventListener('pointermove', onPointerMove);
      this.canvas.removeEventListener('pointerup', onPointerUp);
      this.canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }
}
