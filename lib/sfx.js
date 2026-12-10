"use client";

// SFX (client only): every sound is synthesised with Web Audio, no files. Shared by the lobby, the museum and the projector.
// Browsers only start audio after a gesture, so the context wakes on the first pointer or key press.
// A visible toggle (remembered across pages) turns it all off: WCAG 1.4.2 asks for a way to stop sound.
export const SFX = typeof window === "undefined" ? { play() {}, loop() { return null; }, ambience() {}, mountToggle() {}, setOn() {}, on: false, ready: false } : (() => {
  let ctx = null, master = null, on = localStorage.getItem("sfx") !== "off", noiseBuf = null;
  const loops = new Map();
  function wake() {
    if (!on) return null;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      master = ctx.createGain(); master.gain.value = 0.7;
      // and a brickwall limiter last, so nothing that stacks up (a bell into a reverb, two loops at once) can clip
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
      master.connect(comp).connect(lim).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().then(() => ambience(ambWant));
    else if (ambWant && !amb) queueMicrotask(() => ambience(ambWant));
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
    tick: (t) => RECIPES.press(t),                                                              // button, chip
    // a button pressed: a felt-damped key going down (a soft low knock and a dry click on top), then its release
    press: (t) => { tone(t, 520, 0.05, { peak: 0.05, f2: 260 }); noise(t, 0.012, { type: "highpass", f: 3500, peak: 0.05, a: 0.001 }); noise(t + 0.07, 0.008, { type: "highpass", f: 4500, peak: 0.018, a: 0.001 }); },
    // the pointer arriving on something that can be pressed: a breath of air, barely there
    rollover: (t) => { tone(t, 1760, 0.05, { peak: 0.012, f2: 1900 }); noise(t, 0.025, { type: "bandpass", f: 5200, q: 2, peak: 0.012 }); },
    // a link to another room: the page turning as you set off
    depart: (t) => { tone(t, 330, 0.12, { peak: 0.035, f2: 440 }); tone(t + 0.06, 495, 0.22, { peak: 0.025 }); noise(t, 0.2, { f: 1800, f2: 4200, q: 0.8, peak: 0.02, a: 0.04 }); },
    hover: (t) => noise(t, 0.02, { type: "highpass", f: 3000, peak: 0.035 }),                 // pointer over a room
    whoosh: (t, o = {}) => noise(t, o.dur ?? 1.1, { f: 280, f2: 2200, q: 0.8, peak: o.peak ?? 0.09, a: (o.dur ?? 1.1) * 0.6 }), // camera move
    thunk: (t) => { tone(t, 95, 0.18, { peak: 0.18, f2: 60 }); noise(t, 0.06, { type: "lowpass", f: 600, peak: 0.08 }); }, // door, douser
    // a door: the latch clicks, the leaf sighs over the floor; shutting, it falls to with a soft wooden thump
    doorOpen: (t) => { noise(t, 0.015, { type: "highpass", f: 3200, peak: 0.06, a: 0.001 }); tone(t + 0.01, 1900, 0.03, { peak: 0.012 }); noise(t + 0.05, 0.55, { f: 520, f2: 300, q: 1.2, peak: 0.025, a: 0.12 }); },
    doorClose: (t) => { tone(t, 110, 0.16, { peak: 0.09, f2: 70 }); noise(t, 0.05, { type: "lowpass", f: 700, peak: 0.06 }); noise(t + 0.04, 0.012, { type: "highpass", f: 3000, peak: 0.03, a: 0.001 }); },
    // a footstep, heel then sole, voiced by what is underfoot (and sent into the room's reverb):
    // terrazzo clicks and rings; the museum's oak, on joists, knocks hollow; the study's old boards are soft and
    // now and then creak; the cinema's carpet only thumps; the study's 金砖, fired so dense they are said to ring
    // when struck, give a dull, close knock with a little clay ring in it
    step: (t, o = {}) => {
      const out = amb?.wet ?? master, r = Math.random(), heel = t, sole = t + 0.07 + r * 0.03;
      const f = o.floor ?? "terrazzo";
      if (f === "carpet") { noise(heel, 0.08, { type: "lowpass", f: 260, peak: 0.12, out }); noise(sole, 0.06, { type: "lowpass", f: 200, peak: 0.06, out }); return; }
      if (f === "terrazzo") {
        noise(heel, 0.018, { f: 2600 + r * 900, q: 1.6, peak: 0.07, a: 0.001, out }); noise(heel, 0.05, { type: "lowpass", f: 320, peak: 0.1, out });
        noise(sole, 0.03, { f: 1900, q: 1.2, peak: 0.025, a: 0.002, out });
        return;
      }
      if (f === "brick") {
        noise(heel, 0.022, { f: 1500 + r * 500, q: 2, peak: 0.06, a: 0.001, out }); noise(heel, 0.06, { type: "lowpass", f: 260, peak: 0.12, out });
        tone(heel + 0.002, 880 + r * 120, 0.09, { peak: 0.006, a: 0.001, out });
        noise(sole, 0.035, { f: 1200, q: 1.4, peak: 0.022, a: 0.002, out });
        return;
      }
      // wood: the board's knock, a pitched resonance with a short body, and a dry click on top
      const knock = f === "oak" ? 210 : 170;
      noise(heel, 0.09, { f: knock + r * 40, q: 4, peak: 0.12, a: 0.002, out }); noise(heel, 0.012, { type: "highpass", f: 2500, peak: 0.03, a: 0.001, out });
      noise(sole, 0.06, { f: knock * 1.4, q: 3, peak: 0.05, a: 0.003, out });
      if (f === "timber" && r < 0.18) tone(sole + 0.05, 620 + r * 300, 0.22, { type: "sawtooth", peak: 0.006, f2: 430, a: 0.04, out }); // a creak
    },
    // a drop from the spout into a full cup: the plink of a small bubble, pitch rising as it closes
    drip: (t) => { tone(t, 1300 + Math.random() * 400, 0.05, { peak: 0.03, f2: 2600, a: 0.001 }); },
    // arriving in a room: a soft open chord on the room's own note, a bloom with no attack, into the room's reverb
    // (the lobby a low F, the cinema G, the museum C, the study A, the front desk D), the fifth and the octave over it
    arrive: (t, o = {}) => {
      const root = { lobby: 174.6, cinema: 196, museum: 261.6, studio: 220, desk: 293.7 }[o.room] ?? 220;
      const out = amb?.wet ?? master;
      for (const [m, p, d] of [[1, 0.014, 2.2], [1.5, 0.009, 1.9], [2, 0.006, 1.6], [3, 0.0025, 1.1]]) tone(t + (m - 1) * 0.04, root * m, d, { peak: p, a: 0.12, out });
      noise(t, 0.5, { f: root * 8, q: 0.7, peak: 0.004, a: 0.15, out });
    },
    chime: (t) => { for (const [f, p] of [[2093, 0.035], [3136, 0.02], [4186, 0.01]]) tone(t, f, 1.4, { peak: p, a: 0.002 }); }, // vitrine glass
    pencil: (t) => { for (let i = 0; i < 9; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.04, { type: "highpass", f: 4200, peak: 0.03 + Math.random() * 0.02 }); },
    print: (t) => { tone(t, 180, 0.9, { type: "sawtooth", peak: 0.025, a: 0.05 }); noise(t, 0.9, { f: 1400, q: 3, peak: 0.02, a: 0.05 }); RECIPES.ding(t + 1.0); },
    // a desk service bell: a struck steel dome, its partials inharmonic as a plate's, each pair a hair apart so it
    // shimmers, with the hammer's click on the front and a long ring
    deskBell: (t) => {
      noise(t, 0.006, { type: "highpass", f: 6000, peak: 0.05, a: 0.0005 });
      for (const [m, p, d] of [[1, 0.06, 2.8], [1.0035, 0.04, 2.6], [2.76, 0.03, 1.5], [2.77, 0.02, 1.3], [5.4, 0.014, 0.7], [8.93, 0.007, 0.35]]) tone(t, 2350 * m, d, { peak: p, a: 0.001 });
    },
    // a pull-chain switch: the beads rattle as the chain runs, then the switch's sharp snap inside the socket
    pullChain: (t) => {
      for (let i = 0; i < 5; i++) noise(t + i * 0.012 + Math.random() * 0.006, 0.006, { f: 5200 + Math.random() * 2000, q: 3, peak: 0.02, a: 0.0005 });
      noise(t + 0.08, 0.006, { type: "highpass", f: 3000, peak: 0.08, a: 0.0005 }); tone(t + 0.08, 1400, 0.02, { peak: 0.02 });
    },
    // a hand scroll: the silk strap slipping off, then paper and silk rustling as the roll travels (the rustle
    // ebbs and swells with the roll's turns), then the roller's knob settling on the desk with a wooden tap
    scrollUntie: (t) => { noise(t, 0.18, { f: 3800, f2: 2200, q: 1.2, peak: 0.02, a: 0.03 }); noise(t + 0.15, 0.08, { f: 2600, q: 2, peak: 0.012 }); },
    scrollRoll: (t, o = {}) => {
      const d = o.dur ?? 1.1, n = Math.round(d / 0.09);
      noise(t, d, { f: 2400, f2: 1500, q: 0.6, peak: 0.014, a: d * 0.3 });
      for (let i = 0; i < n; i++) noise(t + i * (d / n) + Math.random() * 0.02, 0.06, { f: 1800 + Math.random() * 1600, q: 1.5, peak: 0.006 + Math.random() * 0.008, a: 0.01 });
      for (let i = 0; i < n / 2; i++) noise(t + i * (2 * d / n), 0.03, { type: "lowpass", f: 300, peak: 0.02 });
    },
    scrollRest: (t) => { noise(t, 0.04, { f: 900, q: 5, peak: 0.06, a: 0.001 }); tone(t, 420, 0.08, { peak: 0.02, f2: 380 }); },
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

  // ---- room ambience -------------------------------------------------------------------------------------------
  // Each room's sound is built the way a recordist hears it: a bed (the steady room tone), a few sources in it, and
  // the room's own reverb, from a short dry study to the long tail of a concrete vault. Beds and sources go to a
  // per-room bus that crossfades as the visitor moves; the reverb is generated (decaying noise), no files.
  const SPACES = { hall: [2.4, 3.2, 5200], vault: [3.6, 2.6, 3800], study: [0.7, 4, 6000], cinema: [1.1, 4, 3000] };
  const spaces = {};
  function space(name) {
    if (spaces[name]) return spaces[name];
    const [dur, decay, lp] = SPACES[name], len = Math.floor(ctx.sampleRate * dur), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) { const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, decay) * Math.min(1, i / 160); }
    }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp;
    const send = ctx.createGain(); send.gain.value = 1;
    send.connect(conv).connect(f).connect(master);
    return (spaces[name] = send);
  }
  // a continuous filtered noise bed, its level breathing slowly if asked
  function bed(out, { type = "lowpass", f = 300, q = 0.7, gain = 0.02, lfo = 0, rate = 0.1 }) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    if (lfo) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = rate; og.gain.value = gain * lfo; o.connect(og).connect(g.gain); o.start(); src.addEventListener("ended", () => o.stop()); }
    src.connect(fl).connect(g).connect(out); src.start(0, Math.random() * 2);
    return src;
  }
  function hum(out, f, gain) {
    const o = ctx.createOscillator(); o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = gain;
    o.connect(g).connect(out); o.start();
    return o;
  }
  // a bronze eave bell: inharmonic partials of a small cast bell, each with its own decay, the clapper's tap on top
  function bell(t, f, out, peak = 0.02) {
    for (const [m, p, d] of [[0.5, 0.4, 2.6], [1, 1, 2.2], [1.19, 0.5, 1.6], [1.51, 0.35, 1.3], [2, 0.45, 1.1], [2.74, 0.25, 0.7], [3.42, 0.15, 0.5]]) tone(t, f * m, d, { peak: peak * p, a: 0.002, out });
    noise(t, 0.01, { type: "highpass", f: 5000, peak: peak * 0.6, a: 0.001, out });
  }
  // a footstep a long way off down a hard floor: mostly the room answering it
  function farStep(t, out) { noise(t, 0.05, { type: "bandpass", f: 900 + Math.random() * 300, q: 1.2, peak: 0.02 + Math.random() * 0.01, a: 0.002, out }); noise(t, 0.08, { type: "lowpass", f: 260, peak: 0.03, a: 0.003, out }); }
  // A mechanical wall clock: the escapement's tick and tock differ (the pallets are not the same), each a sharp
  // click over the case's wooden knock.
  function clockBeat(t, tock, out) {
    noise(t, 0.008, { f: tock ? 2600 : 3300, q: 6, peak: 0.05, a: 0.0005, out });
    tone(t, tock ? 820 : 960, 0.04, { peak: 0.018, a: 0.001, out });
  }
  const AMBIENCES = {
    // the lobby cutaway: the whole building faintly, from above
    overview: (o) => ({ beds: [bed(o.dry, { f: 220, gain: 0.03, lfo: 0.3, rate: 0.07 })] }),
    // the front desk: a marble hall, the regulator clock on the wall, the street through the doors
    hall: (o) => ({
      beds: [bed(o.dry, { f: 180, gain: 0.035, lfo: 0.2, rate: 0.05 }), bed(o.dry, { type: "bandpass", f: 520, q: 0.5, gain: 0.006 })],
      beat: (t, n) => clockBeat(t, n % 2, o.wet),
      events: [
        [6, 16, (t) => noise(t, 3.2 + Math.random() * 2, { f: 140, f2: 420, q: 0.8, peak: 0.03, a: 1.6, out: o.dry })], // a car passing outside
        [18, 40, (t) => { for (let i = 0; i < 5 + Math.random() * 5; i++) farStep(t + i * 0.52, o.wet); }],
      ],
    }),
    // the museum: air handling, the faint hum of the case lights, footsteps somewhere down the vault
    museum: (o) => ({
      beds: [bed(o.dry, { type: "bandpass", f: 170, q: 0.6, gain: 0.05 }), bed(o.dry, { type: "highpass", f: 5500, gain: 0.003 }), hum(o.dry, 100, 0.0025), hum(o.dry, 200, 0.0012)],
      events: [
        [10, 22, (t) => { for (let i = 0; i < 4 + Math.random() * 6; i++) farStep(t + i * 0.56, o.wet); }],
        [25, 50, (t) => noise(t, 0.6, { f: 300, f2: 180, q: 0.5, peak: 0.012, a: 0.2, out: o.wet })], // a door sighing shut far off
      ],
    }),
    // the study: charcoal ticking in the brazier, the kettle at a simmer, bronze bells at the eaves
    study: (o) => ({
      beds: [bed(o.dry, { f: 200, gain: 0.015 }), bed(o.dry, { type: "bandpass", f: 2600, q: 0.8, gain: 0.006, lfo: 0.6, rate: 0.23 })],
      events: [
        [0.04, 0.5, (t) => noise(t, 0.004 + Math.random() * 0.006, { type: "highpass", f: 2500 + Math.random() * 3000, peak: 0.004 + Math.random() ** 3 * 0.05, a: 0.0005, out: o.dry })],
        [0.3, 1.6, (t) => tone(t, 260 + Math.random() * 320, 0.06, { peak: 0.004, f2: 500 + Math.random() * 400, out: o.dry })], // a bubble
        [9, 22, (t) => { const f = 1180 + Math.random() * 260; for (let i = 0; i < 1 + Math.random() * 3; i++) bell(t + i * (0.25 + Math.random() * 0.5), f * (i % 2 ? 1.122 : 1), o.wet, 0.012); }],
      ],
    }),
    // the cinema: the room holding its breath; the projector has its own loop
    // somebody is always in a cinema: now and then a cough down the rows, a tip-up seat creaking as someone
    // shifts, a coat rustling; all far off and mostly the room's answer
    cinema: (o) => ({
      beds: [bed(o.dry, { f: 110, gain: 0.03 })],
      events: [
        [14, 34, (t) => {
          // a cough: a voiced burst with a chesty formant, often twice
          const n = 1 + (Math.random() < 0.45), f = 380 + Math.random() * 260;
          for (let i = 0; i < n; i++) {
            const at = t + i * (0.24 + Math.random() * 0.1);
            noise(at, 0.13, { f, q: 2.2, peak: 0.016, a: 0.004, out: o.wet });
            noise(at, 0.09, { f: f * 2.6, q: 3, peak: 0.006, a: 0.004, out: o.wet });
            tone(at, 130 + Math.random() * 40, 0.1, { type: "sawtooth", peak: 0.0035, f2: 95, out: o.wet });
          }
        }],
        [9, 26, (t) => tone(t, 240 + Math.random() * 140, 0.28, { type: "sawtooth", peak: 0.0028, f2: 160 + Math.random() * 60, a: 0.05, out: o.wet })], // a seat creaks
        [6, 18, (t) => noise(t, 0.35 + Math.random() * 0.4, { f: 2400, f2: 1500, q: 0.6, peak: 0.004, a: 0.08, out: o.wet })], // a coat rustles
      ],
    }),
  };
  const SPACE_OF = { overview: "hall", hall: "hall", museum: "vault", study: "study", cinema: "cinema" };
  let amb = null, ambWant = null;
  function startAmbience(name) {
    const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(master);
    const wetG = ctx.createGain(); wetG.gain.value = 0.0001; wetG.connect(space(SPACE_OF[name]));
    const dry = ctx.createGain(), wet = ctx.createGain(); dry.connect(bus); wet.connect(bus); wet.connect(wetG);
    const spec = AMBIENCES[name]({ dry, wet });
    bus.gain.setTargetAtTime(1.8, now(), 0.8); wetG.gain.setTargetAtTime(0.6, now(), 0.8);
    const timers = [];
    const a = { name, bus, wetG, wet, srcs: spec.beds || [], timers, live: true };
    for (const [lo, hi, fn] of spec.events || []) {
      const next = () => { if (!a.live) return; fn(now() + 0.02); timers.push(setTimeout(next, (lo + Math.random() * (hi - lo)) * 1000)); };
      timers.push(setTimeout(next, (lo + Math.random() * (hi - lo)) * 500));
    }
    if (spec.beat) {
      // beats on whole seconds of the page's clock, mapped onto the audio clock, so the tick lands when the
      // pendulum on the wall reaches the end of its swing; scheduled ahead, so they stay even on a busy page
      const ctxAt = (ms) => {
        const ts = ctx.getOutputTimestamp?.();
        return ts?.performanceTime ? ts.contextTime + (ms - ts.performanceTime) / 1000 : now() + (ms - performance.now()) / 1000;
      };
      let next = Math.ceil(performance.now() / 1000) * 1000;
      const sched = () => {
        if (!a.live) return;
        for (let at = ctxAt(next); at < now() + 0.6; at = ctxAt((next += 1000))) if (at > now()) spec.beat(at, Math.round(next / 1000));
      };
      sched(); timers.push(setInterval(sched, 250));
    }
    return a;
  }
  function stopAmbience(a, tc = 0.6) {
    if (!a) return;
    a.live = false;
    a.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    a.bus.gain.setTargetAtTime(0.0001, now(), tc); a.wetG.gain.setTargetAtTime(0.0001, now(), tc);
    setTimeout(() => { for (const s of a.srcs) try { s.stop(); } catch {} a.bus.disconnect(); }, tc * 6000);
  }
  function ambience(name) {
    ambWant = name;
    if (!ctx || !on || ctx.state !== "running") return;
    if (amb?.name === name) return;
    stopAmbience(amb);
    amb = name && AMBIENCES[name] ? startAmbience(name) : null;
  }
  let lastPlay = 0;
  function play(name, opts) { lastPlay = performance.now(); if (!wake()) return; RECIPES[name](now() + 0.005, opts); }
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
    if (name === "pour") {
      // water falling into a vessel: a broad splash band, wobbling as the stream breaks up (the gurgle), its
      // centre moved by rate() as the fall lengthens
      lp.type = "bandpass"; lp.frequency.value = 1700; lp.Q.value = 0.8;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 7.5; depth.gain.value = 420;
      lfo.connect(depth).connect(lp.frequency); lfo.start();
      src.addEventListener("ended", () => { try { lfo.stop(); } catch {} });
    }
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
    if (!on) { for (const h of loops.values()) h.stop(0.1); stopAmbience(amb, 0.1); amb = null; if (ctx) ctx.suspend(); } else wake();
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
  return { play, loop, ambience, get lastPlay() { return lastPlay; }, mountToggle, setOn, get on() { return on; }, get ready() { return !!ctx && ctx.state === "running"; } };
})();
