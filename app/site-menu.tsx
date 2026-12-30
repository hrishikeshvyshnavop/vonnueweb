"use client";

import { useEffect, useRef, useState } from "react";
import { glideTo, glideToMoment } from "./story-scroll";

/** For now the items are only to be seen. Once this is true, each goes to its screen. */
const clickable: boolean = false;

/** The screen of the story that tells of each. Without a `moment` there is nothing to show yet. */
const items: { label: string; moment?: string }[] = [
  { label: "Services", moment: "advisory" },
  { label: "AI", moment: "ai" },
  { label: "Insights" },
  { label: "Our story", moment: "rooted" },
];

const invitation = "Start a conversation";

/**
 * The menu in the middle of the bar, and the main button at the other end, on the hill and in the forest alike.
 * On small screens all of it opens from one button.
 */
export default function SiteMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (!(event.target instanceof Node && root.current?.contains(event.target))) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", onPress);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const contact = () => {
    setOpen(false);
    glideTo(1);
  };

  return (
    <>
    <nav ref={root} className="site-menu" aria-label="Main">
      <button type="button" className="site-menu__toggle" aria-expanded={open} aria-controls="site-menu-list" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <ul id="site-menu-list" data-open={open || undefined}>
        {items.map(({ label, moment }) => (
          <li key={label}>
            <button type="button" disabled={!clickable || !moment} onClick={() => {
              setOpen(false);
              if (moment) glideToMoment(moment);
            }}>
              {label}
            </button>
          </li>
        ))}
        <li className="site-menu__contact"><button type="button" onClick={contact}>{invitation}</button></li>
      </ul>
    </nav>
    <button type="button" className="site-cta" onClick={contact}>{invitation}</button>
    </>
  );
}
