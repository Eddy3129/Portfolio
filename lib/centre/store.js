"use client";

import { useSyncExternalStore } from "react";

// One tiny shared store between the 3D world and the HTML pages:
// which room is hovered, whether the camera has arrived, and where the cinema screen sits on the viewport.
let state = {
  hoverRoom: null, // "cinema" | "museum" | "studio" | "desk" | null
  coming: null, // whether there will be a 3D building at all: null until known
  world: false, // the 3D building is up (without it, the pages fall back to plain HTML)
  loaded: 0, // 0..1: how much of the building is ready, down to the last thing drawn once (SettleIn, CentreCanvas.jsx)
  rush: true, // it is being made ready before it is shown, as fast as it will go; false: shown already, the rest done in idle moments
  here: null, // the room the camera is in or heading to; null is the lobby
  arrived: false, // camera at rest on the current route's shot
  screenRect: null, // { width, height } in CSS px: the cinema screen's resting size; the rig warps the HTML onto it
  scene: 0, // cinema: which experience is on screen
  playing: true, // cinema: the reel is running
  lamp: 1, // cinema: 0..1 douser (dims while changing reels)
  exhibit: -1, // museum: the work the visitor stands at; -1 is the hall from its entrance
  inspect: false, // museum: up close at the work, orbiting and zooming round it
  details: false, // museum: the work's full label and photographs, open in the drawer
  studio: "room", // about: where the visitor looks: the room, the story (the desk scroll, unrolled), tools, sphere, or a piece (STUDY_PIECES)
  scrollOpen: false, // about: the desk scroll has finished unrolling, so its words may be written in
  scrollRead: 0, // about: how much of that scroll has been wound onto its far roller, in metres of paper
  scrollInk: null, // about: the pictures on it, { opening, closing }, two canvases painted by the room
  scrollRest: 1.2, // about: and how much there is to wind, all told
  onFoot: false, // the visitor has the run of the room (not up close, seated or being carried)
  walked: false, // they have walked, so they know how
  looked: false, // and looked round, so they know how to do that too
  locked: false, // the mouse is captured, for looking round
  cursor: false, // the visitor has asked for a free pointer: the view keeps still under it until they give it back
  stroll: false, // on a touch screen: the menus are put away, for walking about with the stick (Stroll.jsx)
  aim: null, // what they are looking at within reach: one of THINGS (lib/centre/things.js)
  names: [], // museum: the works' short names, in order
  hoverExhibit: -1, // museum: the work under the pointer
  projects: [], // museum: the collection, oldest first (set by the projects page)
  look: "screen", // cinema: where the seated visitor faces, "screen" or "back" (the booth)
  desk: "lobby", // contact: "lobby" (the room), "typing" (seated at the typewriter), "posting", "posted"
  tour: null, // the guide is taking you somewhere: { to (a place of lib/centre/tour.js), phase: "fetch" | "lead" }
  touring: null, // and where it has brought you and is waiting, until it goes home
  talk: null, // reception: who is speaking and what, { who, line, live (still being said), to, act, from, ask }: lib/centre/crowd.js
  stopped: [], // the gramophone and radios the visitor has turned off, by room (lib/centre/heard.js)
  song: "shanghai", // the record that is on (SONGS, lib/centre/heard.js)
  sounding: false, // and whether it can be heard yet
  record: null, // the one the visitor put on themselves; null leaves each room its own
  hush: false, // they have stopped the music altogether
  letter: null, // contact: the letter's fields as typed ({ message, name, email, field }), mirrored onto the 3D sheet
};
const listeners = new Set();

export function getCentre() {
  return state;
}

// is there a building to look at yet?
export const isOpen = (s = state) => s.loaded >= 1 || !s.rush;

export function setCentre(patch) {
  const next = typeof patch === "function" ? patch(state) : patch;
  let changed = false;
  for (const key in next) {
    if (state[key] !== next[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useCentre(selector = (s) => s) {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state)
  );
}
