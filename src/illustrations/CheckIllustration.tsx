import Frame from '../components/Frame';
import { seededCheckStates } from './data';

const INITIAL_CELLS = seededCheckStates();
const INITIAL_ALIVE = INITIAL_CELLS.filter((cell) => cell === 'alive').length;
const INITIAL_DEAD = INITIAL_CELLS.filter((cell) => cell === 'dead').length;
const INITIAL_PCT = Math.round((INITIAL_ALIVE / Math.max(1, INITIAL_ALIVE + INITIAL_DEAD)) * 100);

export default function CheckIllustration() {
  return (
    <button type="button" className="feat-ill" data-ill="check" aria-label="Re-check every proxy">
      <Frame
        caption="checker · judges"
        captionEnd="http · https · socks4 · socks5"
        footer={
          <span>
            alive {INITIAL_ALIVE} · dead {INITIAL_DEAD} · {INITIAL_PCT}% healthy
          </span>
        }
      >
        <div className="ill" aria-hidden="true">
          <div className="cells">
            {INITIAL_CELLS.map((state, index) => (
              <span key={index} className="cell" data-s={state} />
            ))}
          </div>
        </div>
      </Frame>
    </button>
  );
}
