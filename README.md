# Galehaven: Stormwright

A physics sandbox game for the make.fun competition
**best-physics-sandbox-game-20261129-0300** — build a complete, original
physics sandbox game that plays offline in a desktop browser.

## The game

A cliffside harbour at dusk. The lighthouse isle waits across the bay, and
the storm is coming. Build with beams, planks, ropes, balloons, wheels,
weights, bombs and gusts of wind — then prove each build works.

- **Bridge the Gap** — span the bay so the test ball rolls to the lighthouse isle.
- **Storm Tower** — raise a tower 240 px tall and hold its top above the storm line for 3 s.
- **Sky Lift** — tie balloons to the cargo crate and float it up to the beacon.
- **Demolish the Old Pier** — plant bombs and bring the rotten pier down.
- **The Perfect Storm** — finish all four trials to unlock the finale: a 10 s super-storm, wind half again as strong. Keep the bridge standing and the tower top above the storm line until it passes (+500).
- **Free play** — build whatever you like: carts (bolt a motor wheel onto a joint), cranes, catapults, collapsing towers. Things that hit the bay throw up a splash.

## Play

Open `game/index.html` in a desktop browser (or serve the folder with any
static server). Drag with the mouse to lay parts, keys 1–9 switch tools,
`T` tests the bridge, `S` calls the storm. No network requests, no libraries:
a hand-written verlet engine (`game/src/physics.js`), parts, challenges,
rendering, toolbar and sound in separate modules.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots under `screenshots/` are real renders of the game's own code
(headless Chromium, deterministic `?shot=…&seed=7` staging).

## License

MIT — see `LICENSE`.
