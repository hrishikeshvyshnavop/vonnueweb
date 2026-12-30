"use client";

import { glideToMoment } from "../story-scroll";
import { stages } from "./story";

/** The stages of the climb up the giant tree, along the foot of the picture: which one it is at, and a way straight to each. */
export default function Stages({ at }: { at: number }) {
  return (
    <nav className="stages" aria-label="How we work" data-shown={at >= 0 || undefined}>
      <ol>
        {stages.map(({ id, stage }, index) => (
          <li key={id}>
            <button type="button" aria-current={index === at ? "step" : undefined} onClick={() => glideToMoment(id)}>{stage}</button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
