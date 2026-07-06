import { useEffect, useRef } from 'react';
import { OrbitScene } from '../scene/OrbitScene';
import type { OrbitSourceDef } from '../types/scene';

interface SceneCanvasProps {
  source: OrbitSourceDef;
}

/**
 * Mounts the Three.js/audio drive loop. This component never touches an
 * AudioContext or node directly — it only owns the canvas element and hands
 * it to OrbitScene, which talks to the audio engine imperatively.
 */
export function SceneCanvas({ source }: SceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const orbitScene = new OrbitScene(canvas, source);
    orbitScene.start();

    return () => orbitScene.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- source identity is stable for the demo's lifetime
  }, []);

  return <canvas ref={canvasRef} className="scene-canvas" />;
}
