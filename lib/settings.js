"use client";

// What the visitor has set for themselves (components/layout/Settings.jsx), kept between visits.
import { useSyncExternalStore } from "react";
import { SFX } from "./sfx";

export const DEFAULTS = {
  picture: "auto", // "auto" follows the machine, "sharp" draws more pixels, "fast" fewer
  light: 100, // the rooms' brightness, per cent
  look: 100, // how fast the view turns, per cent
  invert: false, // drag or push up to look down
  calm: false, // no camera flights or animation, as if the system asked for less motion
  hints: true, // how to walk, look and turn things, over the scene
  volume: 100, // per cent
  music: 70, // the gramophone, the radios and the film's score, per cent of that
};
const KEY = "settings", listeners = new Set();
let state = DEFAULTS;

function apply() {
  const root = document.documentElement;
  root.toggleAttribute("data-calm", state.calm);
  root.toggleAttribute("data-nohints", !state.hints);
  SFX.setVolume(state.volume / 100);
  listeners.forEach((fn) => fn());
}
// a saved value counts only if it is still one we know, of the kind we expect
export function clean(saved) {
  const out = { ...DEFAULTS };
  for (const k in DEFAULTS) if (typeof saved?.[k] === typeof DEFAULTS[k]) out[k] = saved[k];
  if (!["auto", "sharp", "fast"].includes(out.picture)) out.picture = "auto";
  const within = (k, lo, hi) => { out[k] = Number.isFinite(out[k]) ? Math.min(hi, Math.max(lo, out[k])) : DEFAULTS[k]; };
  within("light", 70, 160);
  within("look", 40, 200);
  within("volume", 0, 100);
  within("music", 0, 100);
  return out;
}
export const getSettings = () => state;
export function loadSettings() {
  try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch {}
  apply();
}
export function setSettings(patch) {
  state = clean({ ...state, ...patch });
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  apply();
}
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const useSettings = () => useSyncExternalStore(subscribe, getSettings, () => DEFAULTS);

const onSfx = (fn) => { document.addEventListener("sfx", fn); return () => document.removeEventListener("sfx", fn); };
export const useSound = () => useSyncExternalStore(onSfx, () => SFX.on, () => true);
