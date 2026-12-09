# Museum exhibit standard (3D maquettes)

Date: 2026-12-08 · Applies to: every work in the museum hall (`/projects`).

The museum is a real exhibition: each project is a **3D maquette standing on a turntable plinth** in the hall, with a printed text board beside it. Seven works read as one collection only if they share a material language, a scale and a presentation, while each keeps its own mechanism and brand colour.

## Presentation (fixed by the hall)

- The hall follows Kahn's Kimbell Art Museum: oak parquet, travertine walls, two concrete barrel vaults with skylight slots that rise into place on entering (`components/centre/rooms/Museum.jsx`).
- Layout (`PLINTHS` in `lib/centre/world.js`): the works loop round the hall oldest first, up the left, across the back, down the right, with No. 04 alone on a centre island. Each entry has a position, a facing (`ry`) and the depth of the freestanding wall behind it (`wall`, 0 for none).
- Pedestal: square, pale, recessed dark kick, `No. 0n` plate; a turntable on top under a glass vitrine creeps round and can be dragged when the visitor stands at it.
- Behind most works, a freestanding travertine wall hangs the project's first CMS photograph in a walnut and gilt frame, washed by a halo of light.
- Text board to the right of the pedestal (`BOARD_LOCAL`): number and year, title, summary, medium, the opening of the description (`components/centre/exhibits/InfoBoard.jsx`).
- A short track and light over each work; the one you hover or stand at is lit brightest.
- Catalogue numbers run oldest first: No. 01 SnapSolve … No. 07 Emergency Intelligence.
- At a work: the large **magnifier** button (right side) (or double-click the model, or `I`) flies close to inspect it; drag orbits, wheel or pinch zooms, the turntable pauses, Esc backs out a layer at a time. The text board's **DETAILS · n PHOTOS →** strip opens the wall label: a printed museum label (catalogue number, title, a tombstone of date / made for / medium / notes, the summary as lede, the story, numbered plates that open a lightbox, links).
- The pedestal plaque carries the work's name, its entity (`ENTITIES` in `components/centre/exhibits/index.js`, from the CMS text) and its month and year.
- Bench: `/maquette?m=<title prefix>&az=&el=&d=&y=&speed=` shows one model alone under fixed lights (`app/maquette`); `speed` fast-forwards its loop for slow headless captures.

## The maquette (each project's own)

- **Material language** (`components/centre/exhibits/maquette.jsx`): warm-white clay (`MAT.clay`, `MAT.shade`), brass fittings, wood where wood helps, glass for vessels, dark for openings, and fine dark outlines on every part (`<Part>`, drei `Edges`). One brand colour (`brand(hex)`) on the part that carries the idea, nothing else coloured.
- **Scale:** the model fits on the 1.46 m turntable (about 1.4 × 1.0 m footprint at most, under 0.9 m tall); pass a `scale` in `MODELS` if needed.
- **Mechanism:** a real, recognisable machine whose working *is* what the project does, from research into the project first (description, photos, repo, demo). Write the logic as plain constants and functions at the top of the file (the water mill's `PATTERN`, `PER_COIN`).
- **Motion:** runs gently in the hall, at full pace when the visitor stands at it (`running` prop); calm, looping, no flashes.
- **Detail:** 40–80 parts; every region worth a close look when the camera stands 4 m away.
- **Performance:** shared materials, no per-frame geometry rebuilds, refs not React state per frame; the whole hall must hold 60 fps on an M-series MacBook.

## Adding a work

1. Research the project; write the one-sentence mapping (what moves, and what that motion means).
2. Build `components/centre/exhibits/<Name>.jsx` from the maquette kit.
3. Register it in `MODELS` in `components/centre/exhibits/index.js` (title prefix, component, scale).
4. Check it at its plinth on `/projects`, at 1440 and 390 wide, and while dragging.

## Status

| No. | Project | Maquette (v2, 2026-12-09) |
|---|---|---|
| 01 | SnapSolve | KL shophouse street: camera photo → petition board with the photo and live "x / 15 VOTES · y SOL", voters as distinct wallets, escrow vault coin by coin, chain rail blocks, 0.1 SOL reward, repair van and crew (numbers from lib.rs) |
| 02 | MyTaxMate | Home studio receipt line: OCR hood + monitor reading the receipt fields, category stamp and tags, Income Tax Act bookcase with a reaching arm, flap to relief tray or bin, column to RM 3,050, tablet assistant |
| 03 | Give Protocol | Water-mill diorama: padlocked principal reservoir (never spent), yield sluice, overshot wheel, gear train and coin press in a cutaway mill, 50/75/100 splitter at 75, campaign and you jars with live counts |
| 04 | Vouchie | Cut-away living room: pushups or sofa, orange vault with USDC, alarm-clock deadline, squad of three with phones and paddles, payout per VouchieVault.sol (success / 10% tax and split) |
| 05 | FinIntel | KL fintech floor: Playwright arm, three-stage ETL into Milvus, supervisor routing to four colour-coded agents with live findings, evidence tray, reinforced report with 4 citations to the analyst |
| 06 | CareerOS | Two pavilions on the Career DNA core: four-strand helix, Career Tree with readiness and the ML bridge, Jobby.ai, Career Root under glass, Talent Match and retention from the product's sample data |
| 07 | Emergency Intelligence | KL street block: MERS 999 call centre with live wall map, P1 scoring board (repo formula, AMB-07 0.950), large tracked ambulances with GPS rings and breadcrumbs, live ETA, pre-empted lights, yielding traffic, crash scene, trauma hospital |

Rooms with walls give each wall a camera-facing cutaway (it drops to a dado while it faces the viewer), since the turntable spins 360°. Outlines (`<Part>` edges) draw only on the work the visitor stands at (`Outlines` context), to keep the hall's draw calls down. Swap sign pictures with `setMap` so emissive layers follow.
