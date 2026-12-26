# Round 5 state (not deployed)

Uncommitted work in this tree. Nothing was pushed; the live page is unchanged.

## The dark slab = the archer's bow
`game/28-progress.js` `makeBow()` builds two `arm` boxes (DarkWood) and a `string` box (pale).
`spawnArchers()` parents that bow to the archer's `Palm.L` bone. The knight armature is authored at
100x, so the bow rendered ~16 m tall, leaning, with the pale bowstring as the "pale stripe".
Why earlier rounds failed: every bisect walked `render` components only, and the bow is a `model`
component, so it was never in the entity list; hiding Stone_Dark removed it only because the bow sat
in front of stone. Fix: the bow's local scale cancels its parent scale chain.

## Fire (game/50-art/78-fire.js, now in bundle.py ORDER)
Three bugs: `holder` referenced before declaration (step threw every time); disabling by name would
have deleted the log pile; a pc `plane` is authored in XZ with +Y as normal, so height must be the
local Z (a Y scale does nothing) and the canvas texture uploads flipped, so the gradient was upside
down. Quads are stood up at creation with -90 X, scaled in Z, drawn base-down, plus a crossed pair.

## 30-hero-grip was failing live
`new pc.EulerAngles()` does not exist in PlayCanvas 2.24.4 and the value was unused. Removed; the art
log is 14/14 ok.

## Tools added
`tools/probe.mjs` (one prepared shot, optional JS eval before capture), `tools/pick.mjs` (ray vs
world-AABB sweep over render AND model components, prints entity paths at given pixels - this is what
found the bow). Both need puppeteer-core installed and a local `python3 -m http.server 8123`.

## Still to do
Commit 28-progress.js + 50-art.js (minimum), the step sources and tools/bundle.py; deploy once;
verify live at desktop and phone width; phone draw calls at the well angle; four 1080x1920 shots.
Hero swap not attempted.
