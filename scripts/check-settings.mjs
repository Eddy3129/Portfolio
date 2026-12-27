// What was saved before can't break the site: unknown, wrong or wild values fall back. Run: node --no-warnings scripts/check-settings.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../lib/settings.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const { clean, DEFAULTS } = await import("data:text/javascript," + encodeURIComponent("const SFX={},useSyncExternalStore=0;" + src));
assert.deepEqual(clean(null), DEFAULTS);
assert.deepEqual(clean({ picture: "ultra", look: "fast", nonsense: 1 }), DEFAULTS);
assert.equal(clean({ light: 9999 }).light, 160);
assert.equal(clean({ volume: -5 }).volume, 0);
assert.equal(clean({ invert: true }).invert, true);
console.log("settings: ok");
