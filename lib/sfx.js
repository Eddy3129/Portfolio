"use client";

// SFX (client only): every sound is synthesised with Web Audio, no files. Shared by the lobby, the museum and the projector.
// Browsers only start audio after a gesture, so the context wakes on the first pointer or key press.
// A visible toggle (remembered across pages) turns it all off: WCAG 1.4.2 asks for a way to stop sound.
export const SFX = typeof window === "undefined" ? { play() {}, wake() {}, through() { return null; }, place() {}, loop() { return null; }, mountToggle() {}, setOn() {}, setVolume() {}, on: false, ready: false } : (() => {
  let vol = 1, ctx = null, master = null, wet = null, echo = null, echoOf = null, on = localStorage.getItem("sfx") !== "off", noiseBuf = null;
  const loops = new Map();
  function build() {
    if (!on) return null;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      master = ctx.createGain(); master.gain.value = 0.7 * vol;
      master.connect(comp).connect(ctx.destination);
      // every sound also goes round the room it is made in
      wet = ctx.createGain(); wet.gain.value = 0;
      echo = ctx.createConvolver();
      master.connect(wet).connect(echo).connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }
  function wake() {
    if (!build()) return null;
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const now = () => ctx.currentTime;
  // The rooms by ear: how long each rings and how much, and the hush of its air. Stone rings long; silk, books and
  // carpet hardly at all.
  const AIR = {
    museum: { ring: 2.4, wet: 0.34, air: 0.02, tone: 240 }, desk: { ring: 1.3, wet: 0.22, air: 0.014, tone: 420 },
    studio: { ring: 0.55, wet: 0.13, air: 0.009, tone: 300 }, cinema: { ring: 0.35, wet: 0.05, air: 0.012, tone: 160 },
  };
  const rings = {};
  function ringOf(room) {
    if (rings[room]) return rings[room];
    const n = Math.floor(AIR[room].ring * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        soft += ((Math.random() * 2 - 1) - soft) * (0.75 - 0.55 * t); // the high notes die first
        d[i] = soft * Math.pow(1 - t, 3.2);
      }
    }
    return (rings[room] = b);
  }
  const STOVE = [-15.35, -6.95]; // the tea stove's charcoal
  let since = 0;
  // called every frame with where the listener is; does its work a few times a second
  function place(room, at, dt) {
    if ((since += dt) < 0.2) return;
    since = 0;
    if (!on || !ctx || ctx.state !== "running") return;
    if (echoOf !== room) {
      echoOf = room;
      const a = AIR[room];
      wet.gain.setTargetAtTime(0, now(), 0.04);
      if (a) setTimeout(() => {
        if (echoOf !== room) return;
        echo.buffer = ringOf(room);
        wet.gain.setTargetAtTime(a.wet, now(), 0.1);
      }, 160);
    }
    const a = AIR[room], air = a && (loops.get("air") ?? loop("air", { gain: 0.0001 }));
    (air || loops.get("air"))?.gain(a?.air ?? 0.0001, 0.6);
    const d = Math.hypot(at.x - STOVE[0], at.z - STOVE[1], at.y - 0.7), near = room === "studio" ? 0.14 / (1 + d * d * 0.55) : 0;
    if (near > 0.002 || loops.has("fire")) (loops.get("fire") ?? loop("fire", { gain: 0.0001 }))?.gain(near, 0.25);
  }
  // charcoal: a soft hiss with dry ticks thrown over it
  function fireBuffer() {
    const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 5, sr), d = b.getChannelData(0);
    let low = 0;
    for (let i = 0; i < d.length; i++) d[i] = (low += ((Math.random() * 2 - 1) - low) * 0.12) * 0.35;
    for (let k = 0; k < 46; k++) {
      const s = Math.floor(Math.random() * (d.length - 900)), v = 0.25 + Math.random() * 0.75;
      for (let i = 0; i < 700; i++) d[s + i] += (Math.random() * 2 - 1) * v * Math.exp(-i / (40 + Math.random() * 60));
    }
    return b;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, { type = "bandpass", f = 1000, q = 1, f2 = null, peak = 0.1, a = 0.005, out = master } = {}) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    src.connect(fl).connect(g).connect(out); src.start(t, Math.random()); src.stop(t + a + dur + 0.05);
  }
  function tone(t, f, dur, { type = "sine", peak = 0.08, a = 0.004, f2 = null, out = master } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + a + dur + 0.05);
  }
  const RECIPES = {
    tick: (t) => tone(t, 2400, 0.03, { peak: 0.05 }),                                        // button, chip
    hover: (t) => noise(t, 0.02, { type: "highpass", f: 3000, peak: 0.035 }),                 // pointer over a room
    whoosh: (t, o = {}) => noise(t, o.dur ?? 1.1, { f: 280, f2: 2200, q: 0.8, peak: o.peak ?? 0.09, a: (o.dur ?? 1.1) * 0.6 }), // camera move
    // a needle set down: the bump, and the first turn of the groove
    needle: (t) => { noise(t + 0.3, 0.05, { type: "lowpass", f: 500, peak: 0.1, a: 0.002 }); for (let i = 0; i < 9; i++) noise(t + 0.36 + Math.random() * 0.6, 0.008, { type: "highpass", f: 2600, peak: 0.012 + Math.random() * 0.03, a: 0.001 }); },
    // the lift: a floor going by, and its doors run open
    floor: (t) => { noise(t, 0.05, { type: "lowpass", f: 420, peak: 0.1, a: 0.004 }); noise(t + 0.02, 0.2, { f: 700, f2: 380, q: 1.4, peak: 0.02, a: 0.05 }); },
    doors: (t) => { RECIPES.thunk(t); noise(t + 0.08, 1.5, { f: 520, f2: 900, q: 1.1, peak: 0.055, a: 0.25 }); noise(t + 0.08, 1.4, { type: "highpass", f: 3600, peak: 0.008, a: 0.3 }); tone(t + 1.6, 80, 0.16, { peak: 0.12, f2: 55 }); },
    thunk: (t) => { tone(t, 95, 0.18, { peak: 0.18, f2: 60 }); noise(t, 0.06, { type: "lowpass", f: 600, peak: 0.08 }); }, // door, douser
    // a footstep, heel then sole, on the floor it lands on; left and right feet sit a little either side
    step: (t, { floor = "desk", side = 1, hard = 1 } = {}) => {
      const pan = ctx.createStereoPanner(); pan.pan.value = side * 0.22; pan.connect(master);
      const v = (0.85 + Math.random() * 0.3) * hard, o = { out: pan }, sole = t + 0.07 + Math.random() * 0.015;
      if (floor === "cinema") { noise(t, 0.09, { type: "lowpass", f: 240, q: 0.6, peak: 0.16 * v, a: 0.012, ...o }); return; } // carpet
      const wood = floor === "museum" || floor === "studio";
      tone(t, (wood ? 125 : 175) * v, wood ? 0.09 : 0.045, { peak: wood ? 0.16 : 0.07, f2: 70, ...o }); // boards ring lower and longer than stone
      noise(t, 0.03, { f: wood ? 900 : 2100, q: 1.2, peak: 0.13 * v, a: 0.001, ...o });
      noise(sole, 0.06, { type: "lowpass", f: wood ? 520 : 1300, q: 0.6, peak: 0.06 * v, ...o });
    },
    // the chair: its feet dragged over the floor, in the stutter wood makes; and its joints taking a sitter's weight
    scrape: (t) => { for (let i = 0; i < 9; i++) noise(t + i * 0.045 + Math.random() * 0.012, 0.05, { f: 420 + Math.random() * 260, q: 3, peak: 0.07 + Math.random() * 0.05, a: 0.006 }); },
    nudge: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.045 + Math.random() * 0.012, 0.045, { f: 380 + Math.random() * 200, q: 3, peak: 0.06 + Math.random() * 0.03, a: 0.006 }); },
    creak: (t) => { for (let i = 0; i < 5; i++) tone(t + i * 0.05, 210 + i * 24 + Math.random() * 20, 0.04, { type: "sawtooth", peak: 0.012, a: 0.008 }); noise(t, 0.14, { type: "lowpass", f: 260, peak: 0.12, a: 0.02 }); },
    bell: (t) => { for (const [f, p, d] of [[2093, 0.09, 1.8], [4210, 0.04, 1.1], [6330, 0.02, 0.6]]) tone(t, f, d, { peak: p, a: 0.001 }); noise(t, 0.012, { type: "highpass", f: 3000, peak: 0.06, a: 0.001 }); },
    // a star coming out: up the five notes of the old scale
    star: (t, { n = 0 } = {}) => { const f = 523.25 * [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4][n]; tone(t, f, 0.9, { peak: 0.03, a: 0.004 }); tone(t, f * 2, 0.5, { peak: 0.012, a: 0.004 }); },
    // a weiqi stone on kaya: a hard click with the board ringing under it, and any it takes swept up after
    stone: (t, { took = 0 } = {}) => { noise(t, 0.012, { type: "highpass", f: 3200, peak: 0.13, a: 0.001 }); tone(t, 1150 + Math.random() * 120, 0.05, { peak: 0.09, a: 0.001 }); tone(t, 310, 0.13, { peak: 0.1, a: 0.001, f2: 250 }); for (let i = 0; i < Math.min(took, 6); i++) noise(t + 0.22 + i * 0.05 + Math.random() * 0.02, 0.016, { f: 2700, q: 4, peak: 0.07, a: 0.001 }); },
    servo: (t) => { tone(t, 190, 0.3, { type: "triangle", peak: 0.018, a: 0.05, f2: 310 }); tone(t, 1520, 0.28, { peak: 0.004, a: 0.05, f2: 2300 }); }, // a joint moving
    speak: (t, { who } = {}) => { const f = { reception: 520, visitor: 300, guest: 390, guide: 610 }[who] * (0.9 + Math.random() * 0.3); tone(t, f, 0.055, { type: "triangle", peak: 0.022, a: 0.006, f2: f * (0.85 + Math.random() * 0.35) }); }, // a robot's voice, a syllable at a time
    clock: (t, { tock = false } = {}) => noise(t, 0.018, { f: tock ? 1700 : 2300, q: 6, peak: 0.03, a: 0.001 }),
    chime: (t) => { for (const [f, p] of [[2093, 0.035], [3136, 0.02], [4186, 0.01]]) tone(t, f, 1.4, { peak: p, a: 0.002 }); }, // vitrine glass
    pencil: (t) => { for (let i = 0; i < 9; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.04, { type: "highpass", f: 4200, peak: 0.03 + Math.random() * 0.02 }); },
    print: (t) => { tone(t, 180, 0.9, { type: "sawtooth", peak: 0.025, a: 0.05 }); noise(t, 0.9, { f: 1400, q: 3, peak: 0.02, a: 0.05 }); RECIPES.ding(t + 1.0); },
    ding: (t) => { tone(t, 1318, 0.9, { peak: 0.05, a: 0.002 }); tone(t, 2637, 0.5, { peak: 0.015, a: 0.002 }); },
    reel: (t) => { for (let i = 0; i < 10; i++) noise(t + i * 0.042, 0.018, { f: 1800, q: 4, peak: 0.05 }); }, // a short burst of clatter
    strike: (t) => { noise(t, 0.12, { type: "highpass", f: 1500, peak: 0.12, a: 0.001 }); tone(t + 0.02, 100, 0.5, { type: "square", peak: 0.03, a: 0.01 }); }, // xenon lamp ignites
    page: (t) => noise(t, 0.25, { f: 2500, f2: 900, q: 0.7, peak: 0.05, a: 0.02 }),             // paper slide
    // the typewriter: a typebar hitting the platen (a sharp clack over a wooden knock), the space bar's softer
    // thump, and the carriage return (the line-space ratchet, the carriage running home, the stop)
    type: (t) => { noise(t, 0.022, { type: "highpass", f: 2400, peak: 0.1 + Math.random() * 0.04, a: 0.001 }); noise(t + 0.003, 0.05, { f: 380 + Math.random() * 120, q: 1.4, peak: 0.08, a: 0.002 }); },
    space: (t) => noise(t, 0.05, { f: 300, q: 1, peak: 0.07, a: 0.002 }),
    carriage: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.035, 0.012, { f: 2800, q: 3, peak: 0.05 }); noise(t + 0.1, 0.22, { f: 900, f2: 500, q: 0.9, peak: 0.035, a: 0.03 }); noise(t + 0.34, 0.06, { type: "lowpass", f: 500, peak: 0.12, a: 0.002 }); },
  };
  function play(name, opts) { if (!wake()) return; RECIPES[name](now() + 0.005, opts); }
  // The projector: one generated loop of a real second of running (24 claw pulls, 48 Hz shutter flutter, motor hum).
  // Its playbackRate follows film speed, so slow motion slows the clatter and a fast wind pitches it up.
  function projectorBuffer() {
    const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr, sr), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const t = i / sr, ph = (t * 24) % 1;
      const claw = ph < 0.012 ? (Math.random() * 2 - 1) * Math.exp(-ph * 420) * 0.9 : 0;          // pull-down click
      const flutter = Math.sin(2 * Math.PI * 48 * t) * 0.05 * (Math.random() * 0.6 + 0.4);       // two-blade shutter
      const hum = Math.sin(2 * Math.PI * 60 * t) * 0.06 + Math.sin(2 * Math.PI * 120 * t) * 0.025; // motor
      d[i] = claw * 0.5 + flutter + hum + (Math.random() * 2 - 1) * 0.015;
    }
    return b;
  }
  function loop(name, { gain = 0.12, rate = 1 } = {}) {
    if (!wake()) return null;
    if (loops.has(name)) return loops.get(name);
    const src = ctx.createBufferSource(); src.buffer = name === "projector" ? projectorBuffer() : name === "fire" ? fireBuffer() : noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = { projector: 5200, fire: 4200 }[name] ?? 260;
    const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(gain, now(), 0.4);
    src.playbackRate.value = rate; src.connect(lp).connect(g).connect(master); src.start();
    const h = {
      rate(r, tc = 0.15) { src.playbackRate.setTargetAtTime(Math.max(0.01, r), now(), tc); },
      gain(v, tc = 0.2) { g.gain.setTargetAtTime(Math.max(0.0001, v), now(), tc); },
      stop(tc = 0.3) { g.gain.setTargetAtTime(0.0001, now(), tc); setTimeout(() => { try { src.stop(); } catch {} }, tc * 6000); loops.delete(name); },
    };
    loops.set(name, h);
    return h;
  }
  // A recording (a media element) played from a place in the room: muffled, panned, and with the room's own echo. It is
  // already on its way out through here for good, so this is asked once an element.
  function through(el) {
    if (!on || !ctx) return null;
    const src = ctx.createMediaElementSource(el), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), g = ctx.createGain(), ear = ctx.createAnalyser(), wave = new Float32Array(ear.fftSize = 1024);
    src.connect(ear);
    f.type = "lowpass"; f.frequency.value = 12000;
    g.gain.value = 0;
    src.connect(f).connect(p).connect(g).connect(ctx.destination);
    g.connect(wet);
    return {
      set({ gain, tone = 12000, pan = 0 }, tc = 0.12) {
        g.gain.setTargetAtTime(gain, now(), tc); f.frequency.setTargetAtTime(tone, now(), tc); p.pan.setTargetAtTime(pan, now(), tc);
      },
      // how loud it is just now, as it was recorded
      level() { ear.getFloatTimeDomainData(wave); return Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length); },
      done() { src.disconnect(); g.disconnect(); },
    };
  }
  function setVolume(v) {
    vol = v;
    if (ctx) master.gain.setTargetAtTime(0.7 * v, now(), 0.03);
  }
  function setOn(v) {
    on = v; localStorage.setItem("sfx", on ? "on" : "off");
    if (!on) { for (const h of loops.values()) h.stop(0.1); if (ctx) ctx.suspend(); } else wake();
    document.querySelectorAll("[data-sfx-toggle]").forEach((b) => { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "♪ Sound on" : "♪ Sound off"; });
    document.dispatchEvent(new CustomEvent("sfx", { detail: on }));
  }
  function mountToggle() {
    const b = document.createElement("button");
    b.className = "sfx-toggle"; b.dataset.sfxToggle = ""; b.type = "button";
    b.addEventListener("click", () => setOn(!on));
    document.body.append(b);
    const st = document.createElement("style");
    st.textContent = ".sfx-toggle{position:fixed;top:16px;right:16px;z-index:60;font:500 12px ui-monospace,Menlo,monospace;letter-spacing:.08em;color:var(--anatomy-text);background:var(--anatomy-card);border:1px solid var(--anatomy-faint);border-radius:999px;padding:8px 14px;cursor:pointer}.sfx-toggle[aria-pressed=true]{border-color:var(--anatomy-mid)}";
    document.head.append(st);
    setOn(on);
  }
  // starting the audio engine blocks for ~150 ms or more, so it is done on the way in (SettleIn, CentreCanvas.jsx), with
  // the echoes of the rooms; or, on a page that shows at once, in an idle moment, but not on the first click
  const prime = () => { if (build()) Object.keys(AIR).forEach(ringOf); };
  setTimeout(() => (window.requestIdleCallback ?? setTimeout)(build), 6000);
  addEventListener("pointerdown", wake, { capture: true });
  addEventListener("keydown", wake, { capture: true });
  return { play, wake, prime, through, loop, place, mountToggle, setOn, setVolume, get on() { return on; }, get ready() { return !!ctx && ctx.state === "running"; } };
})();
