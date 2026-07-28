import { useEffect, useRef, useState } from 'react';
import { OrbitScene } from '../scene/OrbitScene';
import type { OrbitSourceDef } from '../types/scene';

interface SimpleModeScreenProps {
  source: OrbitSourceDef;
  onBack: () => void;
}

/**
 * Mounts the Three.js/audio drive loop for the auto-orbiting tone. This
 * component never touches an AudioContext or node directly — it only owns
 * the canvas element and calls OrbitScene's imperative play()/pause().
 */
export function SimpleModeScreen({ source, onBack }: SimpleModeScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const orbitSceneRef = useRef<OrbitScene | null>(null);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const orbitScene = new OrbitScene(canvas, source);
    orbitSceneRef.current = orbitScene;
    orbitScene.play();
    setIsRunning(true);

    return () => {
      orbitScene.dispose();
      orbitSceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- source identity is stable for the demo's lifetime
  }, []);

  const toggle = (): void => {
    const orbitScene = orbitSceneRef.current;
    if (!orbitScene) return;
    if (orbitScene.isRunning) {
      orbitScene.pause();
      setIsRunning(false);
    } else {
      orbitScene.play();
      setIsRunning(true);
    }
  };

  return (
    <div className="mode-screen">
      <canvas ref={canvasRef} className="scene-canvas" />
      <button type="button" className="back-button" onClick={onBack}>
        ← Change mode
      </button>
      <div className="mode-controls">
        <button type="button" onClick={toggle}>
          {isRunning ? 'Stop' : 'Start'}
        </button>
        <p>Drag to look around.</p>
      </div>
    </div>
  );
}
