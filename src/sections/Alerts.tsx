import Frame from '../components/Frame';
import {
  EVENTS,
  H,
  LAST,
  OPENED,
  PAD,
  RECOVERED,
  THRESHOLD,
  VALUES,
  W,
  alertState,
  clock,
  x,
  y,
} from './alertsData';

/*
 * Replays one alert incident as documented in docs/user-guide/alerts.md:
 * rules are evaluated every minute, a breach must hold for two minutes to open
 * an incident, and two healthy minutes close it with one recovery message.
 */

const INITIAL_PATH = VALUES.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index)} ${y(value)}`).join(' ');
const INITIAL_AREA = `${INITIAL_PATH} L${x(LAST)} ${y(0)} L${x(0)} ${y(0)} Z`;
const INITIAL_VALUE = VALUES[LAST]!;

export default function Alerts() {
  return (
    <section className="sec" id="alerts" aria-labelledby="alerts-title">
      <div className="wrap">
        <div className="al-head-row">
          <div>
            <h2 id="alerts-title" className="h2">
              Alerts when your pool degrades
            </h2>
            <p className="lead">
              Alert rules watch a rotating pool or a whole workspace and tell your team before clients notice.
            </p>
          </div>
          <p className="al-channels">email · Slack · Discord · signed webhook</p>
        </div>

        <div className="al-frame">
          <Frame
            caption=""
            captionEnd={
              <button type="button" className="al-replay">
                replay
              </button>
            }
            footer={
              <>
                <span>
                  {clock(LAST)} · {INITIAL_VALUE} usable · {alertState(LAST)}
                </span>
                <span>evaluated every minute</span>
              </>
            }
          >
            <div className="al-body">
              <svg
                className="al-chart"
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label={`Usable routes per minute, minimum ${THRESHOLD}`}
              >
                <defs>
                  <linearGradient id="al-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#61b399" stopOpacity="0.28" />
                    <stop offset="1" stopColor="#61b399" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[0, 20, 40, 60, 80].map((tick) => (
                  <g key={tick}>
                    <line className="al-grid" x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} />
                    <text className="al-axis" x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                      {tick}
                    </text>
                  </g>
                ))}
                {[0, 6, 12, 18, LAST].map((tick) => (
                  <text key={tick} className="al-axis" x={x(tick)} y={H - 8} textAnchor="middle">
                    {clock(tick)}
                  </text>
                ))}

                <rect
                  className="al-incident"
                  x={x(OPENED)}
                  y={PAD.top}
                  width={Math.max(0, x(RECOVERED) - x(OPENED))}
                  height={H - PAD.top - PAD.bottom}
                />

                <line className="al-threshold" x1={PAD.left} x2={W - PAD.right} y1={y(THRESHOLD)} y2={y(THRESHOLD)} />
                <text className="al-threshold-label" x={W - PAD.right} y={y(THRESHOLD) - 6} textAnchor="end">
                  min {THRESHOLD}
                </text>

                <path className="al-area" d={INITIAL_AREA} fill="url(#al-fill)" />
                <path className="al-line" d={INITIAL_PATH} />
                <g data-al-points="">
                  {VALUES.map((value, index) => (
                    <circle
                      key={index}
                      className={value < THRESHOLD ? 'al-pt al-pt-bad' : 'al-pt'}
                      cx={x(index)}
                      cy={y(value)}
                      r={index === LAST ? 4 : 2.2}
                    />
                  ))}
                </g>
                <line className="al-head" x1={x(LAST)} x2={x(LAST)} y1={PAD.top} y2={H - PAD.bottom} />
              </svg>

              <ol className="al-log" aria-live="polite">
                {EVENTS.map((event) => (
                  <li key={`${event.minute}-${event.title}`} className={`al-ev al-ev-${event.tone}`}>
                    <span className="al-time">{clock(event.minute)}</span>
                    <span className="al-dot" aria-hidden="true" />
                    <span className="al-text">
                      <strong>{event.title}</strong>
                      <span>{event.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </Frame>
        </div>

        <ul className="al-facts">
          <li>
            <span className="al-fact-k">conditions</span>
            Usable routes, checker success rate, or average latency, for one rotator or the whole workspace.
          </li>
          <li>
            <span className="al-fact-k">no flapping</span>
            A breach has to hold for two minutes to open an incident, and two healthy minutes close it.
          </li>
          <li>
            <span className="al-fact-k">no spam</span>
            One message when it opens and one when it recovers. Webhooks can be signed and carry a delivery ID.
          </li>
        </ul>
      </div>
    </section>
  );
}
