"use client";

import { useSyncExternalStore } from "react";
import { onSoundChange, setSound, soundEnabled } from "./sound";

/** The sound switch: an icon in the bottom right corner, in the same place on every screen, the preloader included. */
export default function SoundButton() {
  const on = useSyncExternalStore(onSoundChange, soundEnabled, () => false);
  return (
    <button type="button" className="sound-button" aria-label="Sound" aria-pressed={on} title={on ? "Sound off" : "Sound on"} onClick={() => setSound(!on)}>
      <svg viewBox="0 0 20 16" aria-hidden="true">
        <path d="M2 6v4h3l4 3V3L5 6z" />
        {on ? <path d="M12 5q2 3 0 6M15 3q3.5 5 0 10" /> : <path d="M13 6l4 4M17 6l-4 4" />}
      </svg>
    </button>
  );
}
