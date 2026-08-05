import { useState } from 'react';
import { useSceneStore } from '../state/sceneStore';
import { AuthorModeScreen } from './AuthorModeScreen';
import type { Mode } from './ModeSelect';
import { ModeSelect } from './ModeSelect';
import { RoomModeScreen } from './RoomModeScreen';
import { SimpleModeScreen } from './SimpleModeScreen';

export function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const orbitSource = useSceneStore((state) => state.sources[0]);

  const handleBack = (): void => setMode(null);

  return (
    <div className="app">
      {mode === null && <ModeSelect onSelect={setMode} />}
      {mode === 'simple' && orbitSource && (
        <SimpleModeScreen source={orbitSource} onBack={handleBack} />
      )}
      {mode === 'author' && <AuthorModeScreen onBack={handleBack} />}
      {mode === 'room' && orbitSource && (
        <RoomModeScreen source={orbitSource} onBack={handleBack} />
      )}
    </div>
  );
}
