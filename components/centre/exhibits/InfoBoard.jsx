"use client";

// Each work's text, as a museum sets it: straight on the wall behind the work, or on an upright slab where there is no
// wall (`slab`). Number and year, the title in the display serif,
// then the problem, what was built and what came of it, large enough to read from the plinth.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { briefOf } from "@/lib/centre/briefs";

const W = 1024, H = 1408; // texture size (the board is 0.84 × 1.155 m)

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

function drawBoard(c, { no, year, title, summary, brief, medium, photos, fonts }) {
  const g = c.getContext("2d");
  g.clearRect(0, 0, W, H);
  let y = 70;
  const X = 20, M = W - 40;
  g.fillStyle = "#e9c98f";
  g.font = `600 30px ${fonts.mono}`;
  g.fillText(`${no}   ·   ${year}`.split("").join(String.fromCharCode(8202)), X, y);
  y += 40;
  g.fillStyle = "#e9c98f";
  g.fillRect(X, y, 70, 3);
  y += 92;
  g.fillStyle = "#fbf7ef";
  g.font = `400 84px ${fonts.display}`;
  for (const line of wrap(g, title, M).slice(0, 3)) { g.fillText(line, X, y); y += 88; }
  y += 24;
  const rows = brief ? [["THE PROBLEM", brief.problem], ["WHAT I BUILT", brief.built], ["RESULT", brief.result]] : [["", summary]];
  for (const [head, text] of rows) {
    if (!text) continue;
    const won = head === "RESULT";
    if (head) {
      g.fillStyle = won ? "#e9c98f" : "#a39a8c";
      g.font = `600 26px ${fonts.mono}`;
      g.fillText(head.split("").join(String.fromCharCode(8202)), X, y);
      y += 52;
    }
    g.fillStyle = won ? "#ffd99a" : "#f1eadf";
    g.font = `500 43px ${fonts.sans}`;
    for (const line of wrap(g, text, M).slice(0, 5)) { g.fillText(line, X, y); y += 56; }
    y += 32;
  }
  if (medium) {
    g.fillStyle = "#8f877b";
    g.font = `600 22px ${fonts.mono}`;
    g.fillText("MEDIUM", X, y);
    y += 38;
    g.fillStyle = "#cfc6b8";
    g.font = `400 30px ${fonts.sans}`;
    for (const line of wrap(g, medium, M).slice(0, 2)) { g.fillText(line, X, y); y += 42; }
  }
  // the foot of the text: the way into the full label and the photographs
  g.fillStyle = "#e9c98f";
  g.font = `500 38px ${fonts.sans}`;
  const label = `Details${photos ? ` and ${photos} photos` : ""}  →`;
  g.fillText(label, X, H - 60);
  g.fillRect(X, H - 42, g.measureText(label).width, 2);
}

const SLAB = new THREE.MeshStandardMaterial({ color: "#2a2623", roughness: 0.55, metalness: 0.25 });
export default function InfoBoard({ project, index, position, rotationY, width = 0.84, slab = false }) {
  const { tex, canvas } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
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
        no: `NO. ${String(index + 1).padStart(2, "0")}`,
        year: project.date ? new Date(project.date).getFullYear() : "",
        title: brief?.title ?? project.title,
        summary: project.summary,
        brief,
        medium: (project.stack ?? []).join(", "),
        photos: project.photo?.length ?? 0,
        fonts,
      });
      tex.needsUpdate = true;
    });
    return () => { live = false; };
  }, [project, index, canvas, tex]);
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
      {slab && <mesh position-y={1.15} material={SLAB}><boxGeometry args={[1, 2.3, 0.07]} /></mesh>}
      <mesh position={[0, slab ? 1.5 : 0, slab ? 0.038 : 0]}>
        <planeGeometry args={[width, (width * H) / W]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}
