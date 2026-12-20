# BHARAT: Rise of Empires — browser prototype

**Play it:** https://cybersec-001.github.io/bharat-rise-of-empires/

A small playable vertical slice of the game vision: one Indian village (Devgarh), the hero Aryaveer,
sword combat against raiders, and one short quest.

## What is in this slice

- One village scene, built from low-poly models with PBR materials, an HDRI sky and fog
- Third-person Aryaveer: a rigged character with blended idle / walk / run / attack / jump / roll / block / death animation
- Movement with a jump arc, a dodge roll that carries short invulnerability, and a block that becomes a parry
  in its first quarter-second
- Sword combat: strike, damage, hit flash on the enemy, screen shake, hitstop, a visible swing arc,
  impact sparks, floating damage numbers and enemy health bars
- Camera that pulls in instead of clipping through huts, the tower and the well, plus a lock-on that
  frames the nearest raider
- Three quests with objectives and completion states: drive the raiders out, gather firewood for the
  village, and face the raider chief
- One villager, Kamala, with a short branching dialogue that hands out two of those quests
- A mini-boss: the raider chief, more health, a heavy attack telegraphed by a red ring on the ground
  for just over a second before it lands
- XP and levels: kills and quests give XP, each level raises max health and heals you
- A weapon pickup: the iron sword hits for 54 instead of 34 and the blade visibly grows
- A Devgarh of its own: the well, the shrine pillars, the village gate, the boundary wall and the hero's
  iron sword are modelled for this game with Sculta (see the licence table) instead of shared pack models
- A five minute day and night cycle: sun angle, sun colour, sky intensity, fog and torch light all follow it
- Raider archers that keep their distance and shoot arrows you can block, parry or roll through
- Two houses with doors that open and interiors you can walk around in: floor, walls, ceiling and beams,
  table, stools, bed, chest and a lit hearth, with a fade in and out and a way back to the village
- Saving in localStorage: health, max health, level, XP, weapon, quest progress, door and house state,
  and position, restored on reload, with a New game button that clears it
- Desktop: WASD or arrows to move, Space jump, click or J strike, K or right-click block, Q roll,
  T or Tab lock on, E talk or open a door, Shift run, drag to look
- Phone: left stick to move, drag on the right to look, and buttons for strike, block, roll, jump,
  lock-on and talk

## Run it locally

No build step. Serve the folder with any static server and open it:

    python3 -m http.server

then open http://localhost:8000

## Files

- `index.html` — the page: styles, HUD, dialogue panel, touch controls, loading screen
- `game/00-core.js` — engine boot, asset loading, material library
- `game/10-world.js` — sky, sun, post effects, props and the village layout
- `game/20-actors.js` — the rigged character, weapon attachment, hit flash, health bars, particles
- `game/25-content.js` — Kamala and her dialogue, the firewood and raider-chief quests, the chief's AI
- `game/28-progress.js` — XP and levels, the iron sword, the day and night cycle, archers and their arrows
- `game/29-doors.js` — the two house doors and the interiors behind them
- `game/30-game.js` — input, camera, combat, quests, saving, adaptive quality
- `game/40-boot.js` — load, build, start
- `assets/*.glb` — the 3D models, `assets/tex/` — PBR textures and sky faces
- `assets/models.json` — model bounds, used to scale each model to a real-world size
- `playcanvas.min.js` — PlayCanvas Engine 2.24.4 (MIT licence)

## Rendering

- **Materials:** PBR metalness/roughness. Every model material is remapped by name onto a texture set
  (albedo + normal + roughness) with its own tint, so the same house model reads as plaster, timber and
  thatch rather than one flat colour.
- **Sky and lighting:** an HDRI sky (Poly Haven) baked to six cube faces, used as the skybox and as the
  source of a runtime environment atlas, so materials reflect the sky and pick up its ambient colour.
  A directional sun aligned with the sky's sun casts the shadows; exp2 fog matches the horizon haze.
- **Post:** PlayCanvas `CameraFrame` with ACES tone mapping, bloom, SSAO (desktop) and a light vignette.
- **Ground:** one blended material — dirt, dry grass and stone grit composited into a single 1024²
  albedo with a matching normal and roughness map.

## Saving

The run is written to `localStorage` under `bharat.save.v1` every five seconds and after every kill, quest,
pickup and door, and it is read back on load: the title button becomes **Continue**, with **New game**
beside it. It stores position, health, max health, level, XP, the weapon, quest progress, whether you are
inside a house and which doors are open.

## Phone performance

The page ships about 4.6 MB (engine 2.9 MB, models 2.9 MB, textures 0.8 MB). Rendering is sized for a
mid-range Android: pixel ratio capped at 1.3, 1024 shadow map, 2× MSAA, no SSAO, cheaper bloom.
If the frame rate stays under 42 fps the game steps down on its own — first SSAO, then pixel ratio, then
bloom. `window.__BHARAT.stats()` reports draw calls, triangles, fps and the current quality level.

Measured after the content pass: about 392 draw calls on the phone tier at 900 px wide, and 141 inside a
house (the village is hidden while you are in one). The cloud browser used for verification renders in
software, so its frame rate says nothing about a real phone; the adaptive step-down does fire there, which
is the behaviour intended for a device that cannot keep up.

## Assets and licences

All art is third-party under CC0 / public domain, or generated for this prototype. Nothing is ripped and
nothing has an unclear licence.

| Asset | Author | Licence | Source |
| --- | --- | --- | --- |
| Knight character (rig, 12 animation clips) | Quaternius | CC0 1.0 | https://quaternius.com/packs/singleknight.html |
| Sword, axe, shield | Quaternius | CC0 1.0 | https://quaternius.com/packs/medievalweapons.html |
| Houses, bell tower, well, cart, barrels, crates, market stand, bonfire, fence, hay, gazebo, bench, stairs, path, rocks | Quaternius | CC0 1.0 | https://quaternius.com/packs/medievalvillage.html |
| Trees, bushes, grass, rocks | Quaternius | CC0 1.0 | https://quaternius.com/packs/simplenature.html |
| GLB conversions of the packs above | CodePawl (quaternius-glb) | CC0 1.0 | https://huggingface.co/datasets/rxr1/quaternius-glb |
| Ground dirt | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=Ground037 |
| Dry grass | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=Grass004 |
| Stone paving | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=PavingStones070 |
| Rock | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=Rock030 |
| Painted plaster | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=PaintedPlaster017 |
| Wood | ambientCG | CC0 1.0 | https://ambientcg.com/view?id=Wood051 |
| HDRI sky | Greg Zaal / Poly Haven | CC0 1.0 | https://polyhaven.com/a/kloofendal_48d_partly_cloudy |
| Well, pillars, gate, wall, iron sword (modelled with Sculta) | this project | generated, tool GPL-3.0-or-later | https://github.com/wrong-nebula/sculta |
| PlayCanvas Engine 2.24.4 | PlayCanvas | MIT | https://github.com/playcanvas/engine |

Generated for this prototype: the thatch texture, the blended ground albedo/normal/roughness
composite, the sky grade, the sword-arc sprite (drawn into a canvas at load), the house interiors and
doors, the archers' bows, the torches and their light, and all sound effects (synthesised in the browser
at runtime).

### Props modelled with Sculta

The well, the shrine pillars, the village gate, the boundary wall and the iron sword are generated for
this game, not taken from a pack. They are modelled with [Sculta](https://github.com/wrong-nebula/sculta)
(`sculta-3d` on npm, GPL-3.0-or-later), a headless 3D modelling engine driven by a declarative pipe
script. The scripts live in `props/*.sculta`; each one builds a watertight solid, exports `.glb` (Y-up
metres, straight into PlayCanvas) and renders a four-view PNG. Sculta's licence covers the tool; the
meshes it produced are this project's own art, and the credit is recorded here as the licence asks.

## What this is not

- The hero is a stylised low-poly knight, not a realistic Indian warrior. A photoreal human with
  production animation is not something a free browser prototype can carry.
- Hero, raiders, archers, the chief and the villager share one body with different tints.
- Interiors are separate small rooms reached through a door and a fade, not a seamless cut in the
  village geometry. The house wall is not actually opened.
- One village. Three quests, one boss, one weapon upgrade, no inventory, no open world.

## Status

Prototype, not the full game.
