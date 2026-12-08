# Museum exhibit standard (3D maquettes)

Date: 2026-12-08 · Applies to: every work in the museum hall (`/projects`).

The museum is a real exhibition: each project is a **3D maquette standing on a turntable plinth** in the hall, with a printed text board beside it. Seven works read as one collection only if they share a material language, a scale and a presentation, while each keeps its own mechanism and brand colour.

## Presentation (fixed by the hall)

- Plinth: round, pale drum on a dark kick, brass collar, `No. 0n` plaque; a turntable on top creeps round and can be dragged when the visitor stands at it (`components/centre/rooms/Museum.jsx`).
- Text board to the right of the plinth: number and year, title in the display serif, summary, medium (stack), the opening of the description (`components/centre/exhibits/InfoBoard.jsx`).
- Track light over each plinth; the work you hover or stand at is lit brightest.
- Catalogue numbers run oldest first: No. 01 SnapSolve … No. 07 Emergency Intelligence.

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
3. Register it in `MODELS` in `components/centre/rooms/Museum.jsx` (title prefix, component, scale).
4. Check it at its plinth on `/projects`, at 1440 and 390 wide, and while dragging.

## Status

| No. | Project | Maquette |
|---|---|---|
| 01 | SnapSolve | draped (to build) |
| 02 | MyTaxMate | draped (to build) |
| 03 | Give Protocol | built: the water mill (stake reservoir, yield millrace, 75 / 25 splitter, two jars) |
| 04 | Vouchie | draped (to build) |
| 05 | FinIntel | draped (to build) |
| 06 | CareerOS | draped (to build) |
| 07 | Emergency Intelligence | draped (to build) |
