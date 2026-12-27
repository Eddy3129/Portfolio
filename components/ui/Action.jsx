"use client";

import { useEffect, useRef, useState } from "react";

// An action prompt, as games show one: the key to press, and what it does. Clicking it, tapping it and
// pressing the key all do the same thing. `hot` is the KeyboardEvent.key it answers to; leave it out where the page
// already handles that key and the cap is only a label. Keys are ignored while the visitor is typing.
export default function Action({ cap, hot, onAct, main = false, className = "", children, ...rest }) {
  const [down, setDown] = useState(false);
  const act = useRef(onAct);
  useEffect(() => {
    act.current = onAct;
  });
  useEffect(() => {
    if (!hot) return;
    const press = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== hot.toLowerCase()) return;
      if (e.target.closest?.("input, textarea, [contenteditable], dialog")) return;
      e.preventDefault(); // so the key that opens the letter isn't typed into it
      setDown(true);
      act.current?.();
    };
    const release = () => setDown(false);
    addEventListener("keydown", press);
    addEventListener("keyup", release);
    addEventListener("blur", release);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
      removeEventListener("blur", release);
    };
  }, [hot]);
  return (
    <button type="button" className={`act ${main ? "act-main" : ""} ${className}`} data-down={down || undefined} aria-keyshortcuts={hot} onClick={onAct} {...rest}>
      <kbd className="act-key" data-touch={rest["data-touch"]} data-num={/^\d$/.test(hot) || undefined} aria-hidden="true">{cap ?? hot?.toUpperCase()}</kbd>
      <span className="act-label">{children}</span>
    </button>
  );
}
