"use client";

// Each work's text, as a museum sets it: straight on the wall behind the work, or on an upright slab where there is no
// wall (`slab`). Number and year, the title in the display serif,
// then the problem, what was built and what came of it, large enough to read from the plinth.
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SLAB, wallTextWidth } from "@/lib/centre/world";
import { SFX } from "@/lib/sfx";
import { briefOf } from "@/lib/centre/briefs";

const W = 1920, H = 2640; // texture size: a pixel of it for a pixel of a large screen, standing at the work

function wrap(g, text, max) {
  const out = [];
  for (const para of String(text ?? "").split(/\n+/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width > max && line) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}

// The same setting as the page's words at the work (.wall-text in globals.css), box for box, so that the one can
// fade into the other unseen as you walk up. `px` is a pixel of the page at the work, in the texture's own.
function drawBoard(c, { no, year, title, summary, brief, medium, photos, fonts, px }) {
  const g = c.getContext("2d"), cq = W / 100;
  g.clearRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  let y = 0;
  // where a line's letters stand: a browser counts a font's height, and sets its lines, in whole pixels
  const foot = (top, box) => {
    const m = g.measureText("x"), up = Math.round(m.fontBoundingBoxAscent / px), down = Math.round(m.fontBoundingBoxDescent / px);
    return Math.floor(top / px + (box / px - up - down) / 2 + up) * px;
  };
  // a block of text as CSS sets it: each line's box `lead` times the size, the letters centred in it
  const say = (text, min, size, lead, color, weight, face = fonts.sans) => {
    const s = Math.max(min * px, size * cq);
    g.fillStyle = color;
    g.font = `${weight} ${s}px ${face}`;
    g.letterSpacing = face === fonts.mono ? `${s * 0.12}px` : "0px";
    for (const line of wrap(g, text, W)) {
      g.fillText(line, 0, foot(y, s * lead));
      y += s * lead;
    }
    return s;
  };
  say(`${no} · ${year}`.toUpperCase(), 12, 2.75, 1.3, "#e9c98f", 500, fonts.mono);
  y += 3.4 * cq;
  g.fillRect(0, y, 9 * cq, px);
  y += px + 3.4 * cq;
  say(title, 32, 11.4, 1, "#fbf7ef", 400, fonts.display);
  y += 6 * cq;
  const rows = brief ? [["Problem", brief.problem], ["Built", brief.built], ["Result", brief.result]] : [["", summary]];
  for (const [head, text] of rows) {
    if (!text) continue;
    if (head) say(head.toUpperCase(), 12, 2.75, 1.3, "#b9ac98", 500, fonts.mono);
    const s = Math.max(16 * px, 4.6 * cq);
    y += 0.3 * s;
    say(text, 16, 4.6, 1.4, head === "Result" ? "#ffd99a" : "#f4ede2", 400);
    y += 1.1 * s;
  }
  if (medium) say(medium, 13, 3.2, 1.45, "#cfc6b8", 400);
  // the foot of the text: the way into the full label and the photographs
  y += 3.6 * cq + 4.5 * px; // 6px of padding, less what a button sits higher by
  const label = `Details${photos ? ` and ${photos} photos` : ""} →`, top = y;
  const s = say(label, 15, 3.8, 1.4, "#e9c98f", 500);
  g.fillRect(0, foot(top, s * 1.4) + 6 * px, g.measureText(label).width, px);
  // the lamp's light, falling off down the wall
  const fall = g.createLinearGradient(0, 0, 0, H);
  fall.addColorStop(0.45, "#000");
  fall.addColorStop(1, "rgb(0 0 0 / 0.82)");
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = fall;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
}

const BRONZE = new THREE.MeshStandardMaterial({ color: "#2a2623", roughness: 0.55, metalness: 0.25 });
export default function InfoBoard({ project, index, position, rotationY, width = SLAB.text, slab = false }) {
  const near = useCentre((s) => s.exhibit === index && !!s.screenRect);
  // the drawn words stay up under the page's until those have faded in
  const [asPage, setAsPage] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAsPage(near), near ? 450 : 0);
    return () => clearTimeout(id);
  }, [near]);
  const [tall, setTall] = useState(() => innerHeight);
  useEffect(() => {
    const set = () => setTall(innerHeight);
    addEventListener("resize", set);
    return () => removeEventListener("resize", set);
  }, []);
  const { tex, canvas } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return { tex: t, canvas: c };
  }, []);
  // draw once the page's fonts are ready, so the board is set in the site's own faces
  useEffect(() => {
    if (!project) return;
    let live = true;
    const brief = briefOf(project.title);
    const css = getComputedStyle(document.documentElement);
    const fonts = {
      display: css.getPropertyValue("--font-display").trim() || "Georgia, serif",
      sans: css.getPropertyValue("--font-sans").trim() || "system-ui, sans-serif",
      mono: css.getPropertyValue("--font-mono").trim() || "ui-monospace, monospace",
    };
    document.fonts.ready.then(() => {
      if (!live) return;
      drawBoard(canvas, {
        no: `No. ${String(index + 1).padStart(2, "0")}`,
        year: project.date ? new Date(project.date).getFullYear() : "",
        title: brief?.title ?? project.title,
        summary: project.summary,
        brief,
        medium: (project.stack ?? []).join(", "),
        photos: project.photo?.length ?? 0,
        fonts,
        px: W / (wallTextWidth(index) * tall),
      });
      tex.needsUpdate = true;
    });
    return () => { live = false; };
  }, [project, index, canvas, tex, tall]);
  return (
    <group
      position={position}
      rotation-y={rotationY}
      // the board is the way into the work's full label: a click (at the work) opens the details drawer
      onPointerOver={(e) => { if (getCentre().exhibit === index) { e.stopPropagation(); document.body.style.cursor = "pointer"; } }}
      onPointerOut={() => { if (getCentre().exhibit === index) document.body.style.cursor = ""; }}
      onClick={(e) => {
        if (getCentre().exhibit !== index) return;
        e.stopPropagation();
        SFX.play("tick");
        setCentre({ details: !getCentre().details });
      }}
    >
      {slab && <mesh position-y={SLAB.h / 2} material={BRONZE}><boxGeometry args={[SLAB.w, SLAB.h, 0.07]} /></mesh>}
      {/* standing at the work, its words are the page's own (components/projects/MuseumHall.jsx), sharp at any size */}
      <mesh name="wall-drawn" visible={!(near && asPage)} position={[0, slab ? SLAB.y : 0, slab ? 0.038 : 0]}>
        <planeGeometry args={[width, (width * H) / W]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}
