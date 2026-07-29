import { useEffect, useRef, useState } from 'react';
import { PathController } from '../scene/PathController';

interface AuthorModeScreenProps {
  onBack: () => void;
}

/**
 * Mounts the 2D drawing surface for Author Mode. This component never
 * touches an AudioContext or node directly — it only owns the canvas
 * element and calls PathController's imperative play()/stop().
 */
export function AuthorModeScreen({ onBack }: AuthorModeScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathControllerRef = useRef<PathController | null>(null);
  const [hasEnoughPoints, setHasEnoughPoints] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const pathController = new PathController(canvas, {
      onPathChange: setHasEnoughPoints,
      onPlayStateChange: setIsPlaying,
    });
    pathControllerRef.current = pathController;

    return () => {
      pathController.dispose();
      pathControllerRef.current = null;
    };
  }, []);

  const handlePlay = (): void => pathControllerRef.current?.play();
  const handleStop = (): void => pathControllerRef.current?.stop();

  return (
    <div className="mode-screen">
      <div className="path-canvas-wrap">
        <canvas ref={canvasRef} className="path-canvas" />
      </div>
      <button type="button" className="back-button" onClick={onBack}>
        ← Change mode
      </button>
      <div className="mode-controls">
        <button type="button" onClick={handlePlay} disabled={!hasEnoughPoints || isPlaying}>
          Play
        </button>
        <button type="button" onClick={handleStop} disabled={!isPlaying}>
          Stop
        </button>
        <p>
          Draw a path with your mouse or finger — that's the vertical plane right in front of you
          ("you" marks dead center). Press Play to send the tone tracing it on a loop. Draw again
          anytime to replace it.
        </p>
      </div>
    </div>
  );
}
