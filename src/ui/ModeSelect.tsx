import { audioEngine } from '../audio/engine';

export type Mode = 'simple' | 'author' | 'room';

interface ModeSelectProps {
  onSelect: (mode: Mode) => void;
}

/** The very first screen. Nothing plays until a mode button is clicked. */
export function ModeSelect({ onSelect }: ModeSelectProps) {
  const handleSelect = (mode: Mode): void => {
    // Must run synchronously inside this click handler for the browser autoplay policy.
    audioEngine.init();
    onSelect(mode);
  };

  return (
    <div className="mode-select">
      <h1>Spatial Audio MVP</h1>
      <p>Click a mode to begin — audio starts the moment you choose.</p>
      <div className="mode-buttons">
        <button type="button" onClick={() => handleSelect('simple')}>
          Simple Mode
          <span>An HRTF tone auto-orbits you</span>
        </button>
        <button type="button" onClick={() => handleSelect('author')}>
          Author Mode
          <span>Draw a path for the sound to follow</span>
        </button>
        <button type="button" onClick={() => handleSelect('room')}>
          Room (preview)
          <span>Try shape &amp; size controls for a room</span>
        </button>
      </div>
    </div>
  );
}
