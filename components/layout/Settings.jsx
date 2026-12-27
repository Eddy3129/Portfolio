"use client";

// The settings: a gear in the nav, and a small popup under it. Changes show in the room behind at once.
import { useEffect, useRef } from "react";
import { GearSixIcon, XIcon } from "../PhosphorIcons";
import { DEFAULTS, loadSettings, setSettings, useSettings, useSound } from "@/lib/settings";
import { ROOM_OF_ROUTE } from "@/lib/centre/world";
import { atLarge } from "@/lib/centre/useOnFoot";
import { getCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

function Toggle({ label, note, checked, onChange }) {
  return (
    <label className="set-row">
      <span>{label}{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" className="set-switch" checked={checked} onChange={(e) => { onChange(e.target.checked); SFX.play("tick"); }} />
    </label>
  );
}
function Slider({ label, k, min, max, value, disabled }) {
  return (
    <label className="set-row set-slide" data-off={disabled || undefined}>
      <span>{label}</span>
      <output>{value}%</output>
      <input type="range" min={min} max={max} step={5} value={value} disabled={disabled} onChange={(e) => setSettings({ [k]: +e.target.value })} />
    </label>
  );
}
const PICTURE = [["auto", "Auto"], ["sharp", "Sharper"], ["fast", "Faster"]];
const KEYS = [["W A S D", "Move"], ["Shift", "Run"], ["Mouse", "Look round (click to capture)"], ["E", "Use, open"], ["F", "Main action"], ["A D", "Previous, next"], ["Space", "Play, pause, skip"], ["R", "New game"], ["Z", "Undo"], ["M", "Sound on or off"], ["Esc", "Back, or this menu"]];

export default function Settings() {
  const box = useRef(null), s = useSettings(), sound = useSound();
  useEffect(loadSettings, []);
  const open = () => { box.current.showModal(); SFX.play("tick"); };
  // Esc with nothing to step back from opens the menu, as in any game; M is the sound. Heard on the way down, before
  // whatever Esc is about to close has closed
  useEffect(() => {
    const key = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input, textarea, [contenteditable]")) return;
      const room = ROOM_OF_ROUTE[location.pathname];
      if (e.code === "KeyM") SFX.setOn(!SFX.on);
      else if (e.key === "Escape" && room && (room === "cinema" || atLarge(room, getCentre()))) {
        e.preventDefault();
        e.stopPropagation();
        open();
      }
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <>
      <button type="button" className="nav-icon" aria-label="Settings" title="Settings" aria-haspopup="dialog" onClick={open}><GearSixIcon size={22} /></button>
      {/* keys pressed in here stay in here: Esc closes this, and doesn't also step back from a work */}
      <dialog
        ref={box}
        className="set"
        aria-labelledby="set-title"
        tabIndex={-1}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => e.target === box.current && box.current.close()}
      >
        <div className="set-in">
          <header className="set-head">
            <h2 id="set-title">Settings</h2>
            <button type="button" className="nav-icon" aria-label="Close settings" onClick={() => box.current.close()}><XIcon size={20} /></button>
          </header>
          <section aria-label="Picture">
            <h3>Picture</h3>
            <div className="set-pick" role="radiogroup" aria-label="Picture quality">
              {PICTURE.map(([v, name]) => (
                <label key={v}><input type="radio" name="picture" value={v} checked={s.picture === v} onChange={() => setSettings({ picture: v })} /><span>{name}</span></label>
              ))}
            </div>
            <Slider label="Brightness" k="light" min={70} max={160} value={s.light} />
          </section>
          <section aria-label="Sound">
            <h3>Sound</h3>
            <Toggle label="Sound" checked={sound} onChange={(on) => SFX.setOn(on)} />
            <Slider label="Volume" k="volume" min={0} max={100} value={s.volume} disabled={!sound} />
          </section>
          <section aria-label="Movement">
            <h3>Movement</h3>
            <Slider label="Look speed" k="look" min={40} max={200} value={s.look} />
            <Toggle label="Invert up and down" checked={s.invert} onChange={(invert) => setSettings({ invert })} />
            <Toggle label="Reduce motion" note="Cut between views instead of flying" checked={s.calm} onChange={(calm) => setSettings({ calm })} />
            <Toggle label="Show hints" checked={s.hints} onChange={(hints) => setSettings({ hints })} />
          </section>
          <section className="set-keys" aria-label="Controls">
            <h3>Controls</h3>
            <dl>{KEYS.map(([k, what]) => <div key={k}><dt>{k}</dt><dd>{what}</dd></div>)}</dl>
          </section>
          <button type="button" className="set-reset" onClick={() => { setSettings(DEFAULTS); SFX.setOn(true); }}>Reset to defaults</button>
        </div>
      </dialog>
    </>
  );
}
