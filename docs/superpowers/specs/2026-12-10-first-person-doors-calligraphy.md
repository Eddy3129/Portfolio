# First person, doors and calligraphy — refinement pass

Date: 2026-12-10 · Builds on `2026-12-08-immersive-centre-design.md`

## Intent

Make the building feel like a place you stand in, not a model you look down on: eye-level views, real doors that
open as you walk through them, rooms closed in by full-height walls and ceilings, and calligraphy in the study that
reads as brush and ink rather than a system font.

## First person

- **Walls close round the camera.** The shell's partitions and street walls rise from their cutaway heights (4.6 m
  partitions, 1.1 m street sills) to full height as the camera comes down into a room, and sink as it lifts away. The
  rise follows the camera's height (`ENCLOSED.v` in `Shell.jsx`: 0 above 15 m, 1 below 9 m), so the lobby overview
  is unchanged and every flight between them is continuous. Lintels close every doorway over its doors.
- **Ceilings** appear whenever the camera is below them: the study's 井口天花 (zitan joists, coffers painted with a
  lotus roundel), the front desk's plaster coffers, cornice and ceiling roses, the cinema's acoustic tiles with
  downlights. The museum already had its vaults.
- **Walking between rooms.** Moving from one room to a neighbour joined on foot (front desk ↔ study, front desk ↔
  museum, and study ↔ museum through the front desk) is a walk at eye height (1.65 m) along a Catmull-Rom path:
  up to each door, through it, a stride beyond, round obstacles by per-door waypoints (`via`), to the destination's
  shot. The view looks ahead along the path and turns onto the destination in the last stretch; footsteps fall
  every 0.78 m with a slight head bob. Walks take 1.6–3.6 s. The cinema is entered at your seat: its two doors open
  onto the stadium rake, so moves into and out of it (and from the lobby) still lift over the walls.
- **Looking around.** Standing in any room, the view turns a little toward the pointer (±4° yaw, ±2° pitch), as the
  cinema seat already did. Not while reading the desk scroll (its text is pinned flat to the view) or seated at the
  typewriter.
- `prefers-reduced-motion` keeps every move an instant cut and the head still.

## Doors

`Doors.jsx`, placed from `DOORS` in `lib/centre/world.js`. Each doorway has a pair of hinged leaves (the street two
pairs and a mullion), a transom and casings on both faces. Four kinds:

| Doorway | Kind |
|---|---|
| study ↔ cinema, study ↔ front desk | a row of four narrow 隔扇 (the middle pair opens, the outer two are fixed) in cinnabar lacquer with gilt carving: a 燈籠框 lantern-frame lattice with 卡子花 flowers and 角花 brackets over glowing paper, cusped 海棠池 panels with 卷草 scrolls, a 如意 medallion on each skirt, a matching 橫披 transom |
| cinema ↔ museum | padded oxblood leather, buttoned with brass studs, brass edging, porthole and push plates |
| museum ↔ front desk | oak, glazed nearly full height, tall bronze pulls |
| street | bronze-framed glass, brass push bars (shown only from inside) |

Each door is modelled to its real anatomy:

- **隔扇** (Qing 六抹 form; a bay is closed by a row of narrow leaves, about 3:1, never a Western pair): two stiles (邊梃), six rails (抹頭); from the top a small panel (上縧環板), the lattice heart
  (格心), the middle panel (中縧環板) at hand height, the carved skirt (裙板), a low panel (下縧環板), divided 上六下四
  (six to four at the middle panel). No butt hinges: each leaf turns on pins of its hanging stile (門軸) held in a 連楹
  board above and a 門枕 block below, and stands on a raised wooden threshold (門檻). Bronze angle plates (面葉) over
  the joints round the middle panel, a 看葉 with a ring pull (門鈕) on the meeting stile.
- **Cinema**: hung on three butt hinges, a deep brass kick plate, push plates, a round vision panel, an overhead closer
  on the auditorium face.
- **Gallery and street**: on floor springs (a cover plate in the floor, a pivot at the head), no visible hinges; a
  flush threshold.

A door opens while the camera is walking and within reach of it, swinging away from the walker (quick off the
latch, slowing to the stop), and falls shut once they are past, with procedural latch and thump sounds.

## Calligraphy

- The study's characters were drawn with macOS-only fonts (Xingkai, Kaiti); elsewhere they fell back to a plain
  sans. Two subset fonts are now bundled (`public/fonts`, SIL OFL): **Yuji Boku** (a wet brush) for the plaque, the
  couplet, the scroll frontispieces and signatures, and **LXGW WenKai TC** (regular script) for small text, seals and
  any character the brush lacks. `scripts/subset-brush-fonts.mjs` rebuilds the subsets from the characters used.
  The study suspends (its own `Suspense`) until they load, so no texture paints with the wrong face.
- `brushChar` now writes each character as ink on rice paper: uneven tone (paler watery pools, darker wet ones, the
  paper's fibres through the stroke), dry-brush 飛白 as split bristle tracks, ink bleed 洇 as a soft halo, and a
  slight turn and size change per character. The plaque runs from wet to dry across its four characters, as one
  loading of the brush would; gold on the couplet barely bleeds.

## Front desk (/contact): no drawer

The letter form used to sit in a card on the right of the screen, beside the room. It is gone: the room is the form.

- **Standing in the room** the page is a film title over the scene: kicker, "Write me a letter", a short lede, one
  call to action ("Sit at the typewriter") and the email, GitHub and LinkedIn links in a line under it, on a soft
  scrim at the bottom so it reads on the terrazzo. The camera is framed so the writing table sits right of the title.
- **Seated** the camera looks down at the typewriter and the letter is typed straight onto the 3D sheet. The fields
  are real, focusable inputs kept out of sight; a slim bar at the bottom centre switches between Letter, Signed and
  Reply to (each marked once filled), carries the hint or the error, and holds Stand up (Esc) and Post. Empty name
  and email lines on the sheet carry faint pencilled guides. Validation moves focus to the missing field; hCaptcha is
  invisible and runs on Post.
- **Posted** a centred caption replaces the bar while the letter is folded into the tray, with Write another and
  Stand up.
- On phones the bar wraps to two rows.

## Diagnostics

`?cam=x,y,z,tx,ty,tz[,fov]` pins the camera; `?slow=N` plays camera moves N times slower.
