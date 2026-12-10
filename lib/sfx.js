"use client";

// SFX (client only): every sound is synthesised with Web Audio, no files. Shared by the lobby, the museum and the projector.
// Browsers only start audio after a gesture, so the context wakes on the first pointer or key press.
// A visible toggle (remembered across pages) turns it all off: WCAG 1.4.2 asks for a way to stop sound.
export const SFX = typeof window === "undefined" ? { play() {}, loop() { return null; }, mountToggle() {}, setOn() {}, on: false, ready: false } : (() => {
  let ctx = null, master = null, on = localStorage.getItem("sfx") !== "off", noiseBuf = null;
  const loops = new Map();
  function wake() {
    if (!on) return null;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      master = ctx.createGain(); master.gain.value = 0.7;
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const now = () => ctx.currentTime;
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
    thunk: (t) => { tone(t, 95, 0.18, { peak: 0.18, f2: 60 }); noise(t, 0.06, { type: "lowpass", f: 600, peak: 0.08 }); }, // door, douser
    // a door: the latch clicks, the leaf sighs over the floor; shutting, it falls to with a soft wooden thump
    doorOpen: (t) => { noise(t, 0.015, { type: "highpass", f: 3200, peak: 0.06, a: 0.001 }); tone(t + 0.01, 1900, 0.03, { peak: 0.012 }); noise(t + 0.05, 0.55, { f: 520, f2: 300, q: 1.2, peak: 0.025, a: 0.12 }); },
    doorClose: (t) => { tone(t, 110, 0.16, { peak: 0.09, f2: 70 }); noise(t, 0.05, { type: "lowpass", f: 700, peak: 0.06 }); noise(t + 0.04, 0.012, { type: "highpass", f: 3000, peak: 0.03, a: 0.001 }); },
    step: (t) => { noise(t, 0.07, { type: "lowpass", f: 380, q: 0.7, peak: 0.16 }); noise(t, 0.03, { type: "highpass", f: 2500, peak: 0.02 }); },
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
    const src = ctx.createBufferSource(); src.buffer = name === "projector" ? projectorBuffer() : noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = name === "projector" ? 5200 : 400;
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
  addEventListener("pointerdown", wake, { capture: true });
  addEventListener("keydown", wake, { capture: true });
  return { play, loop, mountToggle, setOn, get on() { return on; }, get ready() { return !!ctx && ctx.state === "running"; } };
})();
