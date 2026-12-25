/* BHARAT: Rise of Empires - core: engine boot, asset loading, materials, sky, post */
'use strict';
window.B = {};
(function () {
  const B = window.B, pc = window.pc;
  B.pc = pc;

  const $ = (id) => document.getElementById(id);
  B.$ = $;
  B.PARAMS = new URLSearchParams(location.search);
  B.IS_TOUCH = window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 || 'ontouchstart' in window || window.innerWidth < 820;
  // one tier for "phone class" devices: fewer pixels, cheaper shadows, no SSAO
  B.MOBILE = B.IS_TOUCH || window.innerWidth < 900 ||
    (navigator.hardwareConcurrency || 4) <= 4 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  // ?tier=desktop / ?tier=phone pins the detail tier, so an art check on a desktop browser
  // can still look at the phone build and the other way round
  if (B.PARAMS.get('tier') === 'desktop') B.MOBILE = false;
  else if (B.PARAMS.get('tier') === 'phone') B.MOBILE = true;

  B.el = {
    canvas: $('c'), hud: $('hud'), quests: $('quests'), hpfill: $('hpfill'),
    banner: $('banner'), flash: $('flash'), joy: $('joy'), knob: $('knob'), atk: $('atk'),
    blk: $('blk'), roll: $('roll'), jump: $('jump'), lockb: $('lockb'), talkb: $('talkb'),
    lock: $('lock'), dmg: $('dmg'), prompt: $('prompt'), bossbar: $('bossbar'), bossfill: $('bossfill'), bossName: $('bossName'),
    dlg: $('dlg'), dlgWho: $('dlgWho'), dlgSay: $('dlgSay'), dlgOpts: $('dlgOpts'),
    lvlRow: $('lvlRow'), lvlTxt: $('lvlTxt'), xpfill: $('xpfill'),
    title: $('title'), dead: $('dead'), loading: $('loading'), err: $('err'),
    startBtn: $('startBtn'), againBtn: $('againBtn'), newBtn: $('newBtn'), freshBtn: $('freshBtn'),
    keyhint: $('keyhint'), foot: $('foot'),
    bar: $('loadbar'), pct: $('loadpct')
  };

  if (B.IS_TOUCH) document.body.classList.add('touch');
  window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  if (B.el.keyhint) {
    B.el.keyhint.innerHTML = B.IS_TOUCH
      ? '<span>Left stick: move</span><span>Drag right: look</span><span>Strike &middot; Block &middot; Roll &middot; Jump</span><span>Lock: nearest raider</span>'
      : '<span>WASD move</span><span>Space jump</span><span>Click / J strike</span><span>K or right-click block</span><span>Q roll</span><span>T lock on</span><span>E talk</span><span>Shift run</span>';
  }

  B.fail = function (msg) {
    B.el.err.style.display = 'flex';
    B.el.err.textContent = msg;
    B.el.loading.classList.add('hide');
  };

  if (!pc) { B.fail('The game engine could not load. Check the internet connection and reload.'); return; }

  /* ---------------------------------------------------------- engine */
  let app;
  try {
    app = new pc.Application(B.el.canvas, {
      graphicsDeviceOptions: { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }
    });
    app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, B.MOBILE ? 1.3 : 1.8);
    app.start();
  } catch (e) {
    B.fail('This browser could not start WebGL, so the prototype cannot run here. Try Chrome on desktop or Android.');
    throw e;
  }
  B.app = app;

  const BASE = './assets/';
  const VER = '?v=20';
  B.VER = VER;   // bump when assets change, so a phone never keeps a stale copy
  // fetched as blobs and decoded with createImageBitmap: this does not depend on
  // the <img> loader, which stalls while the WebGL context is warming up
  async function img(url, tries) {
    tries = tries || 0;
    const u = BASE + url + VER + (tries ? '&r=' + tries : '');
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error('http ' + r.status);
      const blob = await r.blob();
      if (typeof createImageBitmap === 'function') return await createImageBitmap(blob);
      return await new Promise((res, rej) => {
        const im = new Image();
        const bu = URL.createObjectURL(blob);
        im.onload = () => { URL.revokeObjectURL(bu); res(im); };
        im.onerror = () => { URL.revokeObjectURL(bu); rej(new Error('decode ' + url)); };
        im.src = bu;
      });
    } catch (e) {
      if (tries < 3) {
        await new Promise((r2) => setTimeout(r2, 400 * (tries + 1)));
        return img(url, tries + 1);
      }
      throw new Error('image ' + url);
    }
  }
  B.img = img;

  function tex(image, srgb) {
    const dev = app.graphicsDevice;
    const t = new pc.Texture(dev, {
      width: image.width, height: image.height,
      format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
      mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_REPEAT,
      addressV: pc.ADDRESS_REPEAT,
      anisotropy: B.MOBILE ? 2 : 4
    });
    t.setSource(image);
    return t;
  }

  B.tex = {};
  B.manifest = null;

  const SETS = [
    ['ground', 'tex/ground_color.jpg', 'tex/ground_normal.jpg', 'tex/ground_rough.jpg'],
    ['plaster', 'tex/plaster_color.jpg', 'tex/plaster_normal.jpg', 'tex/plaster_rough.jpg'],
    ['wood', 'tex/wood_color.jpg', 'tex/wood_normal.jpg', 'tex/wood_rough.jpg'],
    ['stone', 'tex/stone_color.jpg', 'tex/stone_normal.jpg', 'tex/stone_rough.jpg'],
    ['rock', 'tex/rock_color.jpg', 'tex/rock_normal.jpg', 'tex/rock_rough.jpg'],
    ['thatch', 'tex/thatch_color.jpg', 'tex/thatch_normal.jpg', null],
    // Poly Haven CC0 scanned sets, each with a displacement map for parallax
    ['cobble', 'tex/cobble_color.jpg', 'tex/cobble_normal.jpg', 'tex/cobble_rough.jpg', 'tex/cobble_disp.jpg'],
    ['sand', 'tex/sand_color.jpg', 'tex/sand_normal.jpg', 'tex/sand_rough.jpg', 'tex/sand_disp.jpg'],
    ['wellstone', 'tex/wellstone_color.jpg', 'tex/wellstone_normal.jpg', 'tex/wellstone_rough.jpg', 'tex/wellstone_disp.jpg']
  ];

  /* every GLB in the repo, loaded as a PlayCanvas container asset */
  const MODELS = ['knight', 'sword', 'axe', 'shield', 'house_1', 'house_3', 'house_4', 'bell_tower',
    'well', 'sculta_well', 'sculta_pillar', 'sculta_gate', 'sculta_wall', 'cart', 'barrel', 'crate', 'marketstand_1', 'bonfire_lit', 'fence', 'hay', 'gazebo',
    'bench_1', 'stairs', 'path_straight', 'rock_2', 'rock1', 'tree1', 'tree2', 'tree4',
    'bush1', 'grass1'];
  B.res = {};

  function loadGlb(name) {
    return new Promise((res, rej) => {
      const a = new pc.Asset(name, 'container', { url: BASE + name + '.glb' + VER });
      a.on('load', () => { B.res[name] = a.resource; res(a.resource); });
      a.on('error', () => rej(new Error('model ' + name)));
      app.assets.add(a);
      app.assets.load(a);
    });
  }

  B.loadAll = async function (onProgress) {
    if (document.readyState !== 'complete') {
      await new Promise((r) => window.addEventListener('load', r, { once: true }));
    }
    const total = SETS.length * 4 + MODELS.length + 1;
    let done = 0;
    const tick = () => { done++; if (onProgress) onProgress(done / total); };

    const man = await new Promise((res, rej) => {
      const x = new XMLHttpRequest();
      x.open('GET', BASE + 'models.json' + VER);
      x.onload = () => { try { res(JSON.parse(x.responseText)); } catch (e) { rej(e); } };
      x.onerror = () => rej(new Error('manifest'));
      x.send();
    });
    B.manifest = man; tick();

    for (const [key, c, n, g, d] of SETS) {
      try {
        const ci = await img(c);
        const ni = await img(n);
        const gi = g ? await img(g) : null;
        const di = d ? await img(d) : null;
        B.tex[key] = {
          color: tex(ci, true), normal: tex(ni, false),
          gloss: gi ? tex(gi, false) : null, disp: di ? tex(di, false) : null
        };
      } catch (e) {
        console.warn('texture set unavailable:', key, e.message);
        B.tex[key] = null;
      }
      done += 4; if (onProgress) onProgress(done / total);
    }
    // a few at a time keeps the main thread breathing on phones
    for (let i = 0; i < MODELS.length; i += 3) {
      const batch = MODELS.slice(i, i + 3);
      await Promise.all(batch.map((m) => loadGlb(m).then(tick).catch((e) => { console.warn('model unavailable:', m); tick(); })));
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  /* ---------------------------------------------------------- materials */
  // name -> look. 'map' picks a texture set, 'tint' multiplies it.
  const LOOK = {
    Wood: { map: 'wood', tint: '#7d5231', rough: 0.86, tile: 2 },
    Wood_Side: { map: 'wood', tint: '#9a6a3c', rough: 0.84, tile: 2 },
    Wood_Light: { map: 'wood', tint: '#c08a52', rough: 0.82, tile: 2 },
    WoodSide: { map: 'wood', tint: '#7d5231', rough: 0.86, tile: 2 },
    DarkWood: { map: 'wood', tint: '#42291a', rough: 0.9, tile: 2 },
    LightWood: { map: 'wood', tint: '#c9a06a', rough: 0.8, tile: 2 },
    Tree: { map: 'wood', tint: '#6a4a2c', rough: 0.9, tile: 2 },
    Plaster: { map: 'plaster', tint: '#f4ecdd', rough: 0.93, tile: 2 },
    Beige: { map: 'plaster', tint: '#e6cca4', rough: 0.9, tile: 2 },
    Stone: { map: 'stone', tint: '#cdb896', rough: 0.9, tile: 2 },
    Stone_Light: { map: 'stone', tint: '#e0d2b6', rough: 0.88, tile: 2 },
    Stone_Dark: { map: 'stone', tint: '#a08d72', rough: 0.9, tile: 2 },
    Rock: { map: 'rock', tint: '#b3a189', rough: 0.95, tile: 2 },
    RoofTiles: { map: 'thatch', tint: '#c9a45e', rough: 0.95, tile: 3 },
    RoofTiles_Red: { map: 'thatch', tint: '#b8703f', rough: 0.95, tile: 3 },
    Hay: { map: 'thatch', tint: '#d8b96a', rough: 0.95, tile: 2 },
    Leaves: { tint: '#5b7538', rough: 0.9 },
    Armor: { metal: 0.85, tint: '#8d9299', rough: 0.38 },
    Metal: { metal: 0.95, tint: '#b6bac0', rough: 0.3 },
    Steel: { metal: 0.95, tint: '#c2c6cb', rough: 0.3 },
    LightSteel: { metal: 0.95, tint: '#d6dade', rough: 0.26 },
    Gold: { metal: 1.0, tint: '#d2a13f', rough: 0.32 },
    Bell: { metal: 0.95, tint: '#c69a45', rough: 0.35 },
    Boots: { tint: '#33200f', rough: 0.85 },
    Skin: { tint: '#a9714a', rough: 0.72 },
    Red: { tint: '#9c3128', rough: 0.86 },
    Brown: { tint: '#63452b', rough: 0.86 },
    Bag: { tint: '#bd9a63', rough: 0.9 },
    Windows: { tint: '#241610', rough: 0.55, metal: 0.15 },
    Fire: { tint: '#ff9a3c', rough: 0.6, emissive: '#ff7a18', emit: 3.4 }
  };

  B.mats = {};
  function makeMat(name, cfg) {
    const m = new pc.StandardMaterial();
    m.name = name;
    m.useMetalness = true;
    m.diffuse = new pc.Color().fromString(cfg.tint || '#ffffff');
    m.metalness = cfg.metal !== undefined ? cfg.metal : 0.02;
    m.gloss = 1 - (cfg.rough !== undefined ? cfg.rough : 0.85);
    m.specular = new pc.Color(1, 1, 1);
    m.useSkybox = true;
    const set = cfg.map ? B.tex[cfg.map] : null;
    if (set) {
      const t = cfg.tile || 2;
      m.diffuseMap = set.color;
      m.diffuseMapTiling = new pc.Vec2(t, t);
      m.diffuseMapOffset = new pc.Vec2(0, 0);
      if (set.normal) {
        m.normalMap = set.normal;
        m.normalMapTiling = new pc.Vec2(t, t);
        m.bumpiness = cfg.bump !== undefined ? cfg.bump : 1.0;
      }
      if (set.gloss) {
        m.glossMap = set.gloss;
        m.glossMapTiling = new pc.Vec2(t, t);
        m.glossInvert = true;
      }
    }
    if (cfg.emissive) {
      m.emissive = new pc.Color().fromString(cfg.emissive);
      m.emissiveIntensity = cfg.emit || 1;
    }
    m.update();
    return m;
  }
  // if a texture set could not be fetched during boot, keep trying quietly in the
  // background and patch the materials that use it once it arrives
  B.repairTextures = function (tries) {
    const missing = SETS.filter((s2) => !B.tex[s2[0]]);
    if (!missing.length || (tries || 0) > 4) return;
    const s2 = missing[0];
    const [key, c, n, g] = s2;
    Promise.all([img(c), img(n), g ? img(g) : Promise.resolve(null)]).then(([ci, ni, gi]) => {
      B.tex[key] = { color: tex(ci, true), normal: tex(ni, false), gloss: gi ? tex(gi, false) : null };
      for (const k in B.mats) {
        const m = B.mats[k], cfg = LOOK[k];
        if (!m || !cfg || cfg.map !== key) continue;
        const t = cfg.tile || 2;
        m.diffuseMap = B.tex[key].color;
        m.diffuseMapTiling = new pc.Vec2(t, t);
        if (B.tex[key].normal) { m.normalMap = B.tex[key].normal; m.normalMapTiling = new pc.Vec2(t, t); m.bumpiness = 1.0; }
        if (B.tex[key].gloss) { m.glossMap = B.tex[key].gloss; m.glossMapTiling = new pc.Vec2(t, t); m.glossInvert = true; }
        m.update();
      }
      console.log('texture repaired:', key);
      B.repairTextures(tries);
    }).catch(() => setTimeout(() => B.repairTextures((tries || 0) + 1), 2000));
  };

  B.buildMaterials = function () {
    for (const k in LOOK) B.mats[k] = makeMat(k, LOOK[k]);
    B.mats._default = makeMat('_default', { tint: '#cbb99a', rough: 0.9 });
  };
  B.mat = (name) => B.mats[name] || B.mats._default;

  B.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  B.lerp = (a, b, t) => a + (b - a) * t;
  // shortest-arc angle interpolation, so yaw never spins the long way round
  B.angleLerp = function (a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };

  B.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})();
