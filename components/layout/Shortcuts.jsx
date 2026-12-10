"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { KeyboardIcon, XIcon } from "../PhosphorIcons";
import { SFX } from "@/lib/sfx";

// The building by keyboard: a number walks you to a room, 0 back to the lobby, M turns the sound off and on, and
// ? lays out a card of every key that does something here and in the room you are in. A small key in the corner
// opens the same card for anyone who would rather click.
const ROOMS = [
  { key: "1", href: "/experience", label: "Cinema" },
  { key: "2", href: "/projects", label: "Museum" },
  { key: "3", href: "/about", label: "Scholar's study" },
  { key: "4", href: "/contact", label: "Front desk" },
];
const HERE = {
  "/": [[["Click"], "A room in the cutaway to walk in"]],
  "/experience": [[["Space"], "Play or pause the reel"], [["←", "→"], "The previous or next scene"]],
  "/projects": [[["←", "→"], "Walk to the previous or next exhibit"], [["I"], "Inspect the exhibit up close"], [["Esc"], "Step back a layer"], [["Drag"], "Turn the exhibit on its turntable"]],
  "/about": [[["Esc"], "Roll the scroll back up"]],
  "/contact": [[["Esc"], "Stand up from the typewriter"], [["Tab"], "The next line of the letter"]],
};
const typing = (el) => el?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']");

export default function Shortcuts() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const card = useRef(null), opener = useRef(null);

  useEffect(() => {
    const key = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "Escape" && open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        SFX.play(open ? "tick" : "page");
        setOpen((o) => !o);
        return;
      }
      if (e.key === "m" || e.key === "M") return SFX.setOn(!SFX.on);
      const to = e.key === "0" || e.key === "h" || e.key === "H" ? "/" : ROOMS.find((r) => r.key === e.key)?.href;
      if (to && to !== pathname) {
        SFX.play("depart");
        setOpen(false);
        router.push(to);
      }
    };
    // capture: the card's Esc goes first, before a room's own Esc handler can step back
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [open, pathname, router]);

  // focus into the card when it opens and back to the key that opened it when it closes
  useEffect(() => {
    if (open) card.current?.focus();
  }, [open]);
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  const here = HERE[pathname] ?? [];
  return (
    <>
      <button ref={opener} type="button" className="keys-btn" aria-label="Keyboard shortcuts" aria-expanded={open} title="Keyboard shortcuts (?)" onClick={() => setOpen((o) => !o)}>
        <KeyboardIcon size={18} weight="duotone" aria-hidden="true" />
      </button>
      {open && (
        <div className="keys-scrim" onClick={close}>
          <div ref={card} className="keys-card" role="dialog" aria-modal="true" aria-labelledby="keys-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
            <header>
              <p className="keys-kicker">The Eddy Lim Centre</p>
              <h2 id="keys-title">Keys about the house</h2>
              <button type="button" className="keys-close" aria-label="Close" onClick={close}>
                <XIcon size={16} aria-hidden="true" />
              </button>
            </header>
            <section>
              <h3>Anywhere</h3>
              <ul>
                {ROOMS.map((r) => (
                  <li key={r.key}><span className="keys-caps"><kbd>{r.key}</kbd></span><span>{r.label}</span></li>
                ))}
                <li><span className="keys-caps"><kbd>0</kbd></span><span>Back to the lobby</span></li>
                <li><span className="keys-caps"><kbd>M</kbd></span><span>Sound on or off</span></li>
                <li><span className="keys-caps"><kbd>?</kbd></span><span>This card</span></li>
              </ul>
            </section>
            {here.length > 0 && (
              <section>
                <h3>In this room</h3>
                <ul>
                  {here.map(([keys, what]) => (
                    <li key={what}>
                      <span className="keys-caps">{keys.map((k) => <kbd key={k} data-wide={k.length > 1 ? "" : undefined}>{k}</kbd>)}</span>
                      <span>{what}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
