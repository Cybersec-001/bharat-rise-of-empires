/* BHARAT - art steps: one job per asset, each wrapped so a broken asset cannot take the rest.
   Split from the per-asset files in game/50-art/ for the site: one request, same isolation. */
'use strict';
/* ---- 10-pillar ---- */
/* BHARAT art - shrine pillar: give the carved column a real stone surface instead of flat plastic */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('10-pillar', function () {
    const root = B.worldRoot;
    if (!root) return;

    // warm sandstone, matte: low sun must not blow the capital out to white
    const m = new pc.StandardMaterial();
    m.name = 'Pillar_Stone';
    m.useMetalness = true;
    m.diffuse = new pc.Color().fromString('#c8b394');
    m.metalness = 0.0;
    m.gloss = 0.05;
    m.specular = new pc.Color(0.09, 0.085, 0.075);
    m.useSkybox = true;
    const st = B.tex.sand || B.tex.stone;
    if (st) {
      m.diffuseMap = st.color;
      m.diffuseMapTiling = new pc.Vec2(1.1, 1.1);
      if (st.normal) { m.normalMap = st.normal; m.normalMapTiling = new pc.Vec2(1.1, 1.1); m.bumpiness = 1.2; }
      if (st.gloss) { m.glossMap = st.gloss; m.glossMapTiling = new pc.Vec2(1.1, 1.1); m.glossInvert = true; }
    }
    m.update();
    // parallax occlusion: the mortar lines cut in instead of sitting flat
    B.artPOM(m, B.tex.sand, 0.5);

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'sculta_pillar' || !e.enabled) return;
      n++;
      B.artMeshes(e, function (mi) {
        // the Sculta export has no UVs, so the texture had nothing to sit on
        B.artUV(mi, 1.0);
        mi.material = m;
        mi.castShadow = true;
        mi.receiveShadow = true;
      });
    });
    if (!n) console.warn('no pillars found');
  });
})();

/* ---- 15-terrace ---- */
/* BHARAT art - shrine terrace: the stacked platforms read as a brick retaining wall */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('15-terrace', function () {
    const root = B.worldRoot;
    if (!root) return;
    // the box platforms were textured at two tiles across seventeen metres, so each brick
    // was a metre wide. Retile per metre and warm the stone so it matches the pillars.
    const m = new pc.StandardMaterial();
    m.name = 'Terrace_Stone';
    m.useMetalness = true;
    m.diffuse = new pc.Color().fromString('#bfa98a');
    m.metalness = 0.0;
    m.gloss = 0.04;
    m.specular = new pc.Color(0.08, 0.075, 0.07);
    m.useSkybox = true;
    const st = B.tex.wellstone || B.tex.stone;
    if (st) {
      m.diffuseMap = st.color;
      m.diffuseMapTiling = new pc.Vec2(5, 5);
      if (st.normal) { m.normalMap = st.normal; m.normalMapTiling = new pc.Vec2(5, 5); m.bumpiness = 1.0; }
      if (st.gloss) { m.glossMap = st.gloss; m.glossMapTiling = new pc.Vec2(5, 5); m.glossInvert = true; }
    }
    m.update();
    B.artPOM(m, B.tex.wellstone, 0.35);
    B.terraceMat = m;

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'terrace') return;
      n++;
      if (e.model) e.model.material = m;
    });
    if (!n) console.warn('no terraces found');
  });
})();

/* ---- 20-well ---- */
/* BHARAT art - village well: thatch over the drum, stone under it */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('20-well', function () {
    const root = B.worldRoot;
    if (!root) return;
    let well = null;
    B.walk(root, function (e) { if (!well && e.name === 'sculta_well') well = e; });
    if (!well) { console.warn('no well found'); return; }

    // thatch: coarse straw, no shine, a shade darker than the pack's hay
    const thatch = new pc.StandardMaterial();
    thatch.name = 'Well_Thatch';
    thatch.useMetalness = true;
    thatch.diffuse = new pc.Color().fromString('#b8935f');
    thatch.metalness = 0.0;
    thatch.gloss = 0.02;
    thatch.specular = new pc.Color(0.05, 0.045, 0.04);
    thatch.useSkybox = true;
    const th = B.tex.thatch;
    if (th) {
      thatch.diffuseMap = th.color;
      thatch.diffuseMapTiling = new pc.Vec2(3, 3);
      if (th.normal) { thatch.normalMap = th.normal; thatch.normalMapTiling = new pc.Vec2(3, 3); thatch.bumpiness = 1.4; }
    }
    thatch.update();

    const stone = new pc.StandardMaterial();
    stone.name = 'Well_Stone';
    stone.useMetalness = true;
    stone.diffuse = new pc.Color().fromString('#b8a684');
    stone.metalness = 0.0;
    stone.gloss = 0.06;
    stone.specular = new pc.Color(0.08, 0.075, 0.07);
    stone.useSkybox = true;
    const st = B.tex.wellstone || B.tex.stone;
    if (st) {
      stone.diffuseMap = st.color;
      stone.diffuseMapTiling = new pc.Vec2(1.6, 1.6);
      if (st.normal) { stone.normalMap = st.normal; stone.normalMapTiling = new pc.Vec2(1.6, 1.6); stone.bumpiness = 1.2; }
      if (st.gloss) { stone.glossMap = st.gloss; stone.glossMapTiling = new pc.Vec2(1.6, 1.6); stone.glossInvert = true; }
    }
    stone.update();
    B.artPOM(stone, B.tex.wellstone, 0.5);

    let roofMesh = null;
    B.artMeshes(well, function (mi, e) {
      B.artUV(mi, 1.2);
      const nm = e.name;
      if (nm === 'roof') { mi.material = thatch; roofMesh = mi; }
      else if (nm === 'drum' || nm === 'rim') mi.material = stone;
      else if (nm === 'water') {
        // a dark pool with a slow ripple: the well mouth stops reading as concrete
        const w = new pc.StandardMaterial();
        w.useMetalness = true; w.metalness = 0.1; w.gloss = 0.85;
        w.diffuse = new pc.Color().fromString('#101d20');
        w.specular = new pc.Color(0.55, 0.6, 0.6);
        w.useSkybox = true;
        const ws = B.tex.wellstone || B.tex.stone;
        if (ws && ws.normal) {
          w.normalMap = ws.normal;
          w.normalMapTiling = new pc.Vec2(2.4, 2.4);
          w.bumpiness = 0.55;
        }
        w.update();
        mi.material = w;
        // two counter-drifting normal offsets read as a slow ripple without a shader
        const t0 = performance.now();
        B.app.on('postupdate', function () {
          if (!ws || !ws.normal) return;
          const t = (performance.now() - t0) * 0.00004;
          w.normalMapOffset = new pc.Vec2(t * 0.6, t);
          w.update();
        });
      }
    });

    // a thatch ridge along the top, so the roof is not two bare planes
    if (roofMesh) {
      const ridge = new pc.Entity('well_ridge');
      ridge.addComponent('model', { type: 'box' });
      ridge.model.material = thatch;
      ridge.setLocalPosition(0, 2.12, 0);
      ridge.setLocalScale(2.02, 0.11, 0.30);
      well.addChild(ridge);
      // a straw skirt hanging off the eaves
      for (const s of [-1, 1]) {
        const skirt = new pc.Entity('well_eave');
        skirt.addComponent('model', { type: 'box' });
        skirt.model.material = thatch;
        skirt.setLocalPosition(0, 1.55, s * 0.50);
        skirt.setLocalScale(2.0, 0.14, 0.06);
        well.addChild(skirt);
      }
    }
  });
})();

/* ---- 25-gate-wall ---- */
/* BHARAT art - village gate and boundary wall: same missing-UV problem as the pillars */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('25-gate-wall', function () {
    const root = B.worldRoot;
    if (!root) return;
    const stone = new pc.StandardMaterial();
    stone.name = 'Gate_Stone';
    stone.useMetalness = true;
    stone.diffuse = new pc.Color().fromString('#b09a7c');
    stone.metalness = 0.0;
    stone.gloss = 0.05;
    stone.specular = new pc.Color(0.08, 0.075, 0.07);
    stone.useSkybox = true;
    const st = B.tex.stone;
    if (st) {
      stone.diffuseMap = st.color;
      stone.diffuseMapTiling = new pc.Vec2(2.4, 2.4);
      if (st.normal) { stone.normalMap = st.normal; stone.normalMapTiling = new pc.Vec2(2.4, 2.4); stone.bumpiness = 1.0; }
    }
    stone.update();

    const tile = new pc.StandardMaterial();
    tile.name = 'Gate_Tile';
    tile.useMetalness = true;
    tile.diffuse = new pc.Color().fromString('#8d5a3a');
    tile.metalness = 0.0;
    tile.gloss = 0.12;
    tile.specular = new pc.Color(0.1, 0.09, 0.08);
    tile.useSkybox = true;
    const th = B.tex.thatch;
    if (th) {
      tile.diffuseMap = th.color;
      tile.diffuseMapTiling = new pc.Vec2(2, 2);
      if (th.normal) { tile.normalMap = th.normal; tile.normalMapTiling = new pc.Vec2(2, 2); tile.bumpiness = 1.2; }
    }
    tile.update();

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'sculta_gate' && e.name !== 'sculta_wall') return;
      n++;
      B.artMeshes(e, function (mi, node) {
        B.artUV(mi, 1.1);
        mi.material = node.name === 'roof' ? tile : stone;
      });
    });
    if (!n) console.warn('no gate or wall found');
  });
})();

/* ---- 30-hero-grip ---- */
/* BHARAT art - sword grip: the hand must hold the hilt, not float beside it */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  // metres along the hilt, measured from the pommel, and a small twist so the blade
  // leaves the fist at the angle the idle clip was authored for
  const GRIP = { y: 0.13, z: 0.015, rx: 0, ry: 0, rz: 0 };

  function fix(actor) {
    if (!actor || !actor.weapon || !actor.cfg || !actor.cfg.weapon) return false;
    const palm = actor.model.findByName('Palm.R');
    if (!palm) return false;
    const w = actor.weapon;

    // the armature is authored at 100x, so a metre offset inside it became metres of drift.
    // an anchor that cancels the inherited scale makes the offsets below real metres.
    let k = 1, e = palm;
    while (e) { const s = e.getLocalScale(); k *= s.x; e = e.parent; }
    const anchor = new pc.Entity('grip');
    anchor.setLocalScale(1 / k, 1 / k, 1 / k);
    palm.addChild(anchor);
    anchor.addChild(w);

    const b = B.manifest[actor.cfg.weapon].bounds;
    const dy = b[4] - b[1];
    const len = actor.cfg.weaponLength || 1.1;
    const t = len / dy;
    w.setLocalScale(t, t, t);
    w.setLocalPosition(0, -GRIP.y, GRIP.z);
    w.setLocalEulerAngles(GRIP.rx, GRIP.ry, GRIP.rz);
    return true;
  }

  B.artStep('30-hero-grip', function () {
    let n = 0;
    for (const a of B.actors) if (fix(a)) n++;
    if (!n) console.warn('no actor weapon could be re-gripped');
  });
})();

/* ---- 40-light ---- */
/* BHARAT art - light and air: the whole frame sat in one flat sepia value range */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('40-light', function () {
    const app = B.app;

    // the day cycle owns the sun every frame, so the art pass re-tunes it after each update
    const tune = function () {
      if (B.sun && B.sun.light) {
        // a harder key light: the sun does the shaping, the fill only lifts the shadows
        B.sun.light.intensity *= 1.22;
      }
      if (B.fill && B.fill.light) {
        B.fill.light.color = new pc.Color(0.52, 0.63, 0.86);
      }
      const fog = app.scene.fog;
      if (fog) {
        // less haze: the terrace and the tower were dissolving into the sky
        fog.density *= 0.62;
        fog.color = new pc.Color(fog.color.r * 0.99, fog.color.g * 0.96, fog.color.b * 0.90);
      }
      if (app.scene.skybox) app.scene.skyboxIntensity = Math.min(1.25, app.scene.skyboxIntensity * 1.06);
    };
    app.on('postupdate', tune);
    tune();

    if (B.post) {
      // bloom was lifting every pale stone face; keep it for the fire only
      B.post.bloom.threshold = 1.35;
      B.post.bloom.intensity = B.MOBILE ? 0.02 : 0.03;
      B.post.vignette.intensity = 0.26;
      B.post.updateOptions && B.post.updateOptions();
    }

    // cascaded shadow maps: the phone tier keeps one cascade, desktop gets three
    if (B.sun && B.sun.light) {
      B.sun.light.numCascades = B.MOBILE ? 1 : 2;
      B.sun.light.shadowDistance = 62;
    }

    // the bonfire was a flat yellow cut-out
    const fire = B.mats.Fire;
    if (fire) {
      fire.diffuse = new pc.Color().fromString('#ff8a2a');
      fire.emissive = new pc.Color().fromString('#ff6a10');
      fire.emissiveIntensity = 1.7;
      fire.update();
    }
  });
})();

/* ---- 50-ground ---- */
/* BHARAT art - ground: the plaza read as wet cobbles and the path as black glass */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('50-ground', function () {
    const root = B.worldRoot;
    if (!root) return;

    const matte = function (mat, gloss) {
      if (!mat) return;
      mat.gloss = gloss;
      mat.specular = new pc.Color(0.06, 0.055, 0.05);
      mat.update();
    };

    B.walk(root, function (e) {
      if (e.name === 'plaza' && e.model) {
        const m = e.model.material;
        const set = B.tex.cobble;
        if (set) {
          // scanned cobbles instead of one photo tiled across the whole square
          m.diffuse = new pc.Color().fromString('#cfc4b0');
          m.diffuseMap = set.color;
          m.diffuseMapTiling = new pc.Vec2(11, 11);
          if (set.normal) { m.normalMap = set.normal; m.normalMapTiling = new pc.Vec2(11, 11); m.bumpiness = 1.15; }
          if (set.gloss) { m.glossMap = set.gloss; m.glossMapTiling = new pc.Vec2(11, 11); m.glossInvert = true; }
          B.artPOM(m, set, 0.45);
        }
        matte(m, 0.03);
      }
      if (e.name === 'path_straight') {
        B.artMeshes(e, function (mi) {
          const src = mi.material;
          if (!src || src._groundFixed) return;
          const m = src.clone();
          m._groundFixed = true;
          matte(m, 0.02);
          mi.material = m;
        });
      }
    });

    // the pack's stone materials carried a white specular that flared in low sun
    for (const key of ['Stone', 'Stone_Light', 'Stone_Dark', 'Rock']) {
      const m = B.mats[key];
      if (!m) continue;
      m.specular = new pc.Color(0.07, 0.065, 0.06);
      m.update();
    }
  });
})();

/* ---- 55-foliage ---- */
/* BHARAT art - foliage: low sun should glow through leaves.
   PlayCanvas StandardMaterial has no translucency term, so this is an honest stand-in:
   a warm emissive that rises as the sun drops, not real light transmission. */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('55-foliage', function () {
    const leaves = B.mats.Leaves;
    if (!leaves) return;
    leaves.diffuse = new pc.Color().fromString('#6f8a44');
    leaves.emissive = new pc.Color().fromString('#2c3a16');
    leaves.emissiveIntensity = 0.15;
    leaves.update();

    const app = B.app;
    app.on('postupdate', function () {
      const p = B.prog;
      if (!p || !B.sun) return;
      // the day cycle: 0.25 is sunrise, 0.75 is sunset, 0.5 is noon
      const t = p.t % 1;
      const low = Math.max(0, 1 - Math.abs(Math.sin((t - 0.25) * Math.PI * 2)) * 2.2);
      const warm = B.MOBILE ? 0.22 : 0.34;
      leaves.emissiveIntensity = 0.12 + low * warm;
      leaves.update();
    });
  });
})();

/* ---- 60-sword-metal ---- */
/* BHARAT art - sword metal: a polished blade needs a coat, not a flat grey gradient */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('60-sword-metal', function () {
    const keys = ['Steel', 'LightSteel', 'Metal', 'Gold', 'Armor'];
    let n = 0;
    for (const k of keys) {
      const m = B.mats[k];
      if (!m) continue;
      m.useMetalness = true;
      m.clearCoat = k === 'Armor' ? 0.15 : 0.45;
      m.clearCoatGlossiness = k === 'Gold' ? 0.7 : 0.85;
      m.update();
      n++;
    }
    if (!n) console.warn('no metal materials found');
  });
})();
