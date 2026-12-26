# Local tooling for the art rounds

Everything here is dev-only; the site never loads it.

- `bundle.py` - rebuild `game/50-art.js` from `game/50-art/*.js`. Run from anywhere; it finds the
  repo root itself. Deploy the bundle afterwards.
- `one.mjs` - render one prepared shot at 1080x1920 against a local server
  (`python3 -m http.server 8123` in the repo root, then `node one.mjs street`).
  Shots are defined in `game/48-shots.js`.
- `wide.mjs` - the same camera at a desktop viewport: `node wide.mjs street 1600 813`.
- `shoot.mjs` - batch runner for all prepared shots.
- `add_uv.py` - patches a GLB to add UVs (box or cylindrical) when a model shipped without them.
  The engine here cannot read mesh positions at runtime, so UVs have to be baked offline.

`node` scripts need `puppeteer-core` and a Chrome binary; set the executable path at the top.
