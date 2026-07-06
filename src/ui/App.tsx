import { audioEngine } from '../audio/engine';
import { useSceneStore } from '../state/sceneStore';
import { SceneCanvas } from './SceneCanvas';

export function App() {
  const sources = useSceneStore((state) => state.sources);
  const audioStarted = useSceneStore((state) => state.audioStarted);
  const setAudioStarted = useSceneStore((state) => state.setAudioStarted);

  const orbitSource = sources[0];

  const handleStart = (): void => {
    // Must run synchronously inside this click handler for the browser autoplay policy.
    audioEngine.init();
    setAudioStarted(true);
  };

  return (
    <div className="app">
      {!audioStarted || !orbitSource ? (
        <div className="start-overlay">
          <button type="button" onClick={handleStart} disabled={!orbitSource}>
            Start
          </button>
          <p>Click to start the HRTF-panned orbiting test tone. Drag to look around.</p>
        </div>
      ) : (
        <SceneCanvas source={orbitSource} />
      )}
    </div>
  );
}
