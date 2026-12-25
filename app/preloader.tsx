import { valleyChains, valleySize } from "./valley-dots";
import "./forest-intro.css";
import "./preloader.css";

const chains = valleyChains.map(({ dots, color, width }) => {
  const path = (list: typeof dots) => list.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join("");
  return { small: path(dots), beads: path(dots.filter(({ bead }) => bead)), color: `rgb(${color.join(" ")})`, width };
});

function Valley() {
  return (
    <svg viewBox={`0 0 ${valleySize.width} ${valleySize.height}`} preserveAspectRatio="xMidYMax slice" fill="none" strokeLinecap="round">
      {chains.map(({ small, beads, color, width }, chain) => (
        <g key={chain} stroke={color}>
          <path d={small} strokeWidth={width} opacity={0.8} />
          <path d={beads} strokeWidth={width * 2.4} />
        </g>
      ))}
    </svg>
  );
}

const percents = Array.from({ length: 101 }, (_, percent) => percent);

/**
 * Covers the page while the 3D scenes are built, which keeps the browser too busy to draw. It is
 * part of the server's page, so it is up before any script runs, and only moves in ways the
 * graphics card can carry on with while the page itself is stuck building. When it goes, the forest
 * has the same dots in the same places, and they fly on into it (see glow-forest/arrival.js).
 */
export default function Preloader({ fontClassName, progress, seconds, leaving, onFinish }: {
  fontClassName: string;
  /** How far along loading is (0–1), and how long the light should take to get there. */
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
        <span className="preloader__logo" />
        {/* Every number stands in one long strip that rolls past a window, in step with the light: */}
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
      {/* Loading lights the valley from left to right: a window slides over a bright copy of it. */}
      <div className="preloader__valley" aria-hidden="true">
        <Valley />
        <div style={{ transform: `translateX(${(progress - 1) * 100}%)`, transitionDuration: `${seconds}s` }}>
          <div style={{ transform: `translateX(${(1 - progress) * 100}%)`, transitionDuration: `${seconds}s` }}>
            <Valley />
          </div>
        </div>
      </div>
    </div>
  );
}
