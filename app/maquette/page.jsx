import Preview from "./Preview";

// A dev bench for the museum's maquettes: one model under fixed lights and a fixed camera, so a moment of its
// motion can be captured from a chosen side. /maquette?m=SnapSolve&az=30&el=35&d=2.2&speed=1 (speed fast-forwards the loop for slow headless captures)
export const metadata = { title: "Maquette bench", robots: { index: false, follow: false } };

export default async function Page({ searchParams }) {
  const { m = "SnapSolve", az = "35", el = "32", d = "2.3", y = "0.2", speed = "1" } = await searchParams;
  return <Preview m={m} az={+az} el={+el} d={+d} y={+y} speed={+speed} />;
}
