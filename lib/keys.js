// Which way a key points: WASD by where the keys are, whatever the layout prints on them, or the arrows
const WAYS = { KeyW: "up", KeyA: "left", KeyS: "down", KeyD: "right", ArrowUp: "up", ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right" };
export const wayOf = (e) => (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable], dialog") ? null : WAYS[e.code] ?? null);
