import type { ChangeEvent } from 'react';
import { useEffect, useRef } from 'react';
import { RoomScene } from '../scene/RoomScene';
import { useSceneStore } from '../state/sceneStore';
import type { OrbitSourceDef, RoomShape, RoomSurface } from '../types/scene';

interface RoomModeScreenProps {
  source: OrbitSourceDef;
  onBack: () => void;
}

const SHAPE_OPTIONS: { value: RoomShape; label: string }[] = [
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'l-shape', label: 'L-shape' },
];

const SURFACE_OPTIONS: { value: RoomSurface; label: string }[] = [
  { value: 'warehouse', label: 'Warehouse / concrete' },
  { value: 'soft', label: 'Soft-furnished' },
  { value: 'glass', label: 'Glass-heavy' },
];

/**
 * Standalone staging screen for the Room feature. Mounts RoomScene and hands
 * it the room settings from the shared store; never touches an AudioContext,
 * node, or Three.js object directly itself.
 */
export function RoomModeScreen({ source, onBack }: RoomModeScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomSceneRef = useRef<RoomScene | null>(null);
  const room = useSceneStore((state) => state.room);
  const setRoom = useSceneStore((state) => state.setRoom);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const roomScene = new RoomScene(canvas, source, useSceneStore.getState().room);
    roomSceneRef.current = roomScene;
    roomScene.play();

    return () => {
      roomScene.dispose();
      roomSceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- source identity is stable for this screen's lifetime
  }, []);

  useEffect(() => {
    roomSceneRef.current?.setRoom(room);
  }, [room]);

  const handleDimensionChange =
    (field: 'length' | 'width' | 'height') =>
    (e: ChangeEvent<HTMLInputElement>): void => {
      const value = Number(e.target.value);
      if (Number.isFinite(value) && value > 0) setRoom({ [field]: value });
    };

  return (
    <div className="mode-screen">
      <canvas ref={canvasRef} className="scene-canvas" />
      <button type="button" className="back-button" onClick={onBack}>
        ← Change mode
      </button>
      <div className="room-panel">
        <h2>Room</h2>

        <label>
          Shape
          <select
            value={room.shape}
            onChange={(e) => setRoom({ shape: e.target.value as RoomShape })}
          >
            {SHAPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Length (m)
          <input
            type="number"
            min={2}
            max={40}
            step={0.5}
            value={room.length}
            onChange={handleDimensionChange('length')}
          />
        </label>

        <label>
          Width (m)
          <input
            type="number"
            min={2}
            max={40}
            step={0.5}
            value={room.width}
            onChange={handleDimensionChange('width')}
          />
        </label>

        <label>
          Height (m)
          <input
            type="number"
            min={2}
            max={15}
            step={0.5}
            value={room.height}
            onChange={handleDimensionChange('height')}
          />
        </label>

        <label>
          Surface look
          <select
            value={room.surface}
            onChange={(e) => setRoom({ surface: e.target.value as RoomSurface })}
          >
            {SURFACE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <p className="room-panel-note">
          Preview only — appearance affects visuals, not sound yet. Drag the room to look around.
        </p>
      </div>
    </div>
  );
}
