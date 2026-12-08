// Diagnostic switches read from the URL (e.g. /projects?no=edges,cones): parts of the world can be left out
// to find what breaks a frame. Nothing is switched off without them.
export const OFF = new Set(
  typeof location === "undefined" ? [] : (new URLSearchParams(location.search).get("no") ?? "").split(",").filter(Boolean)
);
