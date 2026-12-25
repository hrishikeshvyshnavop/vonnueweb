/* eslint-disable @next/next/no-img-element -- a small inline SVG logo */
import "./forest-intro.css";
import "./preloader.css";

const percents = Array.from({ length: 101 }, (_, percent) => percent);

/**
 * Covers the page while the 3D scenes are built, which keeps the browser too busy to draw. It is
 * part of the server's page, so it is up before any script runs, and only moves in ways the
 * graphics card can carry on with while the page itself is stuck building.
 */
export default function Preloader({ fontClassName, progress, seconds, leaving, onFinish }: {
  fontClassName: string;
  /** How far along loading is (0–1), and how long the line should take to get there. */
  progress: number;
  seconds: number;
  leaving: boolean;
  onFinish: () => void;
}) {
  return (
    <div
      className="forest-intro preloader"
      data-active=""
      data-leaving={leaving || undefined}
      onAnimationEnd={(event) => { if (leaving && event.target === event.currentTarget) onFinish(); }}
    >
      <p role="status" className="sr-only">Loading</p>
      <div className="preloader__mark" aria-hidden="true">
        <img src="/vonnue-logo.svg" alt="" width={418} height={68} />
        <span className="preloader__line">
          <span style={{ transform: `scaleX(${progress})`, transitionDuration: `${seconds}s` }} />
        </span>
        {/* Every number stands in one long strip that rolls past a window, in step with the line: */}
        {/* a counter run by script would freeze while the scenes are being built. */}
        <span className={`${fontClassName} preloader__percent`}>
          <span className="preloader__window">
            <span style={{ transform: `translateY(${-Math.round(progress * 100) / 1.01}%)`, transitionDuration: `${seconds}s` }}>
              {percents.map((percent) => <span key={percent}>{percent}</span>)}
            </span>
          </span>
          %
        </span>
      </div>
    </div>
  );
}
