"use client";

// The building's music, on one media element: whichever of heard.js's players is loudest where the visitor stands.
// Each song goes on in its own time while nobody hears it, as a record left playing in another room does.
import { SFX } from "@/lib/sfx";
import { getSettings, setSettings } from "@/lib/settings";
import { choose, PLAYERS, side, SONGS } from "./heard";
import { getCentre, setCentre } from "./store";

export const lift = { on: false }; // the visitor is in the lift, where the reception's record is piped in
export const film = { on: false, voice: false }; // the film is running; its narrator is speaking
const LENGTH = 119.9, began = {};
export const ear = { x: 0, z: 0, yaw: 0 }; // where the visitor is, and which way they face
// `key` is what the song on the element comes out of: one of PLAYERS, or "crate" if the visitor put it on (Vinyl.jsx)
let el = null, out = null, key = null, song = null, want = null, leaving = 0, since = 1;

const IN_LIFT = { key: "desk", gain: 0.62, tone: 3400, from: null };
function wanted(x, z) {
  const { here, stopped, record, hush } = getCentre();
  if (hush) return null;
  if (lift.on) return IN_LIFT;
  return record ? { key: "crate", song: record, gain: 0.42, tone: 12000, from: null } : choose(here, x, z, stopped, key);
}
const songOf = (w) => w.song ?? PLAYERS[w.key].song;
function put() {
  key = want.key;
  song = songOf(want);
  el.src = `/music/${song}.m4a`;
  el.onloadedmetadata = catchUp;
  play();
}
function catchUp() {
  if (key === "cinema" || key === "crate") return; // a score keeps to its film; a record put on starts at its start
  began[song] ??= performance.now();
  el.currentTime = ((performance.now() - began[song]) / 1000) % Math.min(LENGTH, el.duration);
}
const play = () => el.play().catch(() => {}); // not allowed to yet: the next press will do it
const loud = (gain) => (gain * getSettings().volume * getSettings().music) / 1e4;

// called every frame; does its work ten times a second
export function hear(camera, dt) {
  if ((since += dt) < 0.1) return;
  since = 0;
  const { x, z } = camera.position, m = camera.matrixWorld.elements;
  want = wanted(x, z);
  Object.assign(ear, { x, z, yaw: Math.atan2(m[8], m[10]) });
  apply();
}
export function rideMusic(on) {
  lift.on = on;
  if (on) want = IN_LIFT;
  apply();
}
function apply() {
  if (want) setCentre({ song: songOf(want) });
  sound();
  setCentre({ sounding: !!el && !el.paused && !!key && !leaving });
}
function sound() {
  if (!el || !out) return;
  const muted = !want || !SFX.on || !getSettings().music;
  if (muted || songOf(want) !== song) {
    // the old song goes down first, quicker if it is the visitor changing the record
    out.set({ gain: 0 }, want?.key === "crate" ? 0.09 : 0.18);
    leaving ||= performance.now();
    if (performance.now() - leaving < (!key ? 0 : want?.key === "crate" ? 380 : 600)) return;
    if (muted) { if (!el.paused) el.pause(); return; }
    leaving = 0;
    put();
  }
  key = want.key;
  leaving = 0;
  if (key === "cinema" && !film.on) { out.set({ gain: 0 }, 0.3); if (!el.paused) el.pause(); return; }
  if (el.paused && SFX.ready) { catchUp(); play(); }
  const under = getCentre().talk?.live ? 0.35 : film.voice ? 0.4 : 1; // out of a speaker's way
  out.set({ gain: loud(want.gain * under), tone: want.tone, pan: want.from ? side(want.from, ear.x, ear.z, ear.yaw) : 0 }, 0.25);
}
// Browsers let a page play only from a press, and Safari only an element that was started in one: so the first press makes it
function first() {
  if (!SFX.on || !SFX.wake()) return;
  if (!el) {
    el = new Audio();
    el.loop = true;
    el.preload = "auto";
    out = SFX.through(el);
  }
  if (want && !key && getSettings().music) put();
  if (key && !el.paused) for (const e of PRESS) removeEventListener(e, first, true);
}
const PRESS = ["pointerdown", "pointerup", "keydown"];
if (typeof window !== "undefined") for (const e of PRESS) addEventListener(e, first, true);
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") window.__music = () => ({ key, song, want, paused: el?.paused, at: el?.currentTime });

// a room's own gramophone or radio, by hand; with a record of the visitor's on, that is what it stops
export const isOn = (k) => { const s = getCentre(); return !s.hush && (!!s.record || !s.stopped.includes(k)); };
export function toggle(k) {
  const { stopped, record, hush } = getCentre();
  if (record || hush) return setHush(!hush);
  SFX.play("thunk");
  setCentre({ stopped: stopped.includes(k) ? stopped.filter((s) => s !== k) : [...stopped, k] });
}
// the crate (Vinyl.jsx): stop or go on, another record, or back to what each room plays
export function setHush(hush) {
  if (!hush) audible();
  SFX.play(hush ? "thunk" : "needle");
  setCentre({ hush });
}
export function flip(by) {
  const now = SONGS.findIndex((s) => s.id === getCentre().song), song = SONGS[(now + by + SONGS.length) % SONGS.length].id;
  audible();
  SFX.play("needle");
  setCentre({ record: song, song, hush: false }); // `song` too, so that quick presses each count
}
export const roomMusic = () => setCentre({ record: null, hush: false });
export function setLoudness(music) {
  if (music && !SFX.on) SFX.setOn(true);
  setSettings({ music });
}
// asked for music, there is music: the sound switch and the slider come up if they were down
function audible() {
  if (!SFX.on) SFX.setOn(true);
  if (!getSettings().music) setSettings({ music: 70 });
  first();
}
