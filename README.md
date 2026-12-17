# BHARAT: Rise of Empires — browser prototype

**Play it:** https://cybersec-001.github.io/bharat-rise-of-empires/

A small playable vertical slice of the game vision: one Indian village (Devgarh), the hero Aryaveer,
sword combat against raiders, and one short quest.

## What is in this slice

- One village scene in a warm low-poly style, with a temple on the rise behind it
- Third-person Aryaveer with a camera that follows him
- Sword combat: strike, damage, enemy health bars, enemy death
- One quest: drive three raiders out of Devgarh, with an on-screen objective and a completion state
- Desktop: WASD or arrows to move, drag to look, Space or click to strike, Shift to run
- Phone: left stick to move, drag on the right to look, the strike button to attack
- Title screen that names it a prototype

## Run it locally

No build step. Serve the folder with any static server and open it:

    python3 -m http.server

then open http://localhost:8000

## Files

- `index.html` — the whole game: styles, HUD and game code in one file
- `playcanvas.min.js` — PlayCanvas Engine 2.24.4 (MIT licence), the renderer the game runs on

## Engine and assets

Built on the open-source PlayCanvas Engine. Every model is a primitive built in code, and the sky
gradient and the sound effects are generated at runtime, so there are no third-party art, texture
or music files in this repository.

## Status

Prototype, not the full game: one enemy type, one quest, no saving, no inventory, no open world.
