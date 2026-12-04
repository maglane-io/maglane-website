import Frame from '../components/Frame';
import { SCRAPE_INITIAL_TOTAL, seededScrapeRows } from './data';

const INITIAL_ROWS = seededScrapeRows();

export default function ScrapeIllustration() {
  return (
    <button type="button" className="feat-ill" data-ill="scrape" aria-label="Collect more proxies">
      <Frame
        caption="sources → pool"
        captionEnd="ipv4 · ipv6 · hostnames"
        footer={<span>pool {SCRAPE_INITIAL_TOTAL.toLocaleString('en-US')} routes</span>}
      >
        <div className="ill" aria-hidden="true">
          <div className="feed">
            {INITIAL_ROWS.map((row, index) => (
              <div className="feed-row" key={index}>
                <span className="plus">+</span>
                <span>{row.address}</span>
                <span className="src">{row.protocol}</span>
              </div>
            ))}
          </div>
        </div>
      </Frame>
    </button>
  );
}
