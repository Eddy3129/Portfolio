"use client";

// The text board beside each plinth, as a museum prints it: number and year, the title in the display serif,
// the summary, the medium, and the opening of the story, set on a dark board on a slim brass stand.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Part, MAT } from "./maquette";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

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

function drawBoard(c, { no, year, title, summary, medium, story, photos, fonts }) {
  const g = c.getContext("2d");
  g.fillStyle = "#141210";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(233,201,143,0.35)";
  g.lineWidth = 2;
  g.strokeRect(28, 28, W - 56, H - 56);
  let y = 120;
  const X = 90, M = W - 180;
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
  if (summary) {
    g.fillStyle = "#e7dfd2";
    g.font = `500 34px ${fonts.sans}`;
    for (const line of wrap(g, summary, M).slice(0, 5)) { g.fillText(line, X, y); y += 48; }
    y += 26;
  }
  if (medium) {
    g.fillStyle = "#8f877b";
    g.font = `600 22px ${fonts.mono}`;
    g.fillText("MEDIUM", X, y);
    y += 38;
    g.fillStyle = "#cfc6b8";
    g.font = `400 30px ${fonts.sans}`;
    for (const line of wrap(g, medium, M).slice(0, 2)) { g.fillText(line, X, y); y += 42; }
    y += 30;
  }
  if (story) {
    g.fillStyle = "#b9b1a4";
    g.font = `400 29px ${fonts.sans}`;
    const lines = wrap(g, story, M);
    const room = Math.floor((H - 210 - y) / 42); // leave the foot of the board for the details strip
    lines.slice(0, room).forEach((line, k, all) => {
      g.fillText(k === all.length - 1 && lines.length > room ? `${line.replace(/[\s,.;:]+$/, "")}…` : line, X, y);
      y += 42;
    });
  }
  // the foot of the board: a strip that opens the full label and the photographs
  g.fillStyle = "#e9c98f";
  g.fillRect(X, H - 150, M, 76);
  g.fillStyle = "#141210";
  g.font = `600 30px ${fonts.mono}`;
  g.textBaseline = "middle";
  const label = `DETAILS${photos ? `  ·  ${photos} PHOTOS` : ""}  →`;
  g.fillText(label.split("").join(String.fromCharCode(8202)), X + 28, H - 112);
  g.textBaseline = "alphabetic";
}

const OAK = new THREE.MeshStandardMaterial({ color: "#9a7046", roughness: 0.7, emissive: "#6b4a2a", emissiveIntensity: 0.12 });
export default function InfoBoard({ project, index, position, rotationY }) {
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
        title: project.title,
        summary: project.summary,
        medium: (project.stack ?? []).join(", "),
        story: project.description,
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
      {/* stand: weighted base, two slim brass posts */}
      <Part position-y={0.02} material={MAT.dark}><boxGeometry args={[0.7, 0.04, 0.34]} /></Part>
      {[-0.3, 0.3].map((x) => (
        <Part key={x} position={[x, 0.55, 0]} material={MAT.brass} edges={false}><cylinderGeometry args={[0.012, 0.012, 1.02, 12]} /></Part>
      ))}
      <Part position-y={1.5} material={MAT.dark}><boxGeometry args={[0.88, 1.2, 0.03]} /></Part>
      {/* its back, seen by anyone who walks round it: an oak panel in the dark frame, braced across */}
      <Part position={[0, 1.5, -0.017]} material={OAK}><boxGeometry args={[0.8, 1.12, 0.008]} /></Part>
      {[1.18, 1.82].map((y) => <Part key={y} position={[0, y, -0.026]} material={MAT.dark}><boxGeometry args={[0.8, 0.05, 0.016]} /></Part>)}
      <mesh position={[0, 1.5, 0.017]}>
        <planeGeometry args={[0.84, 1.155]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}
