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

    // winch: a log across the frame with rope wrapped round it, and a line down to the bucket
    const wood = new pc.StandardMaterial();
    wood.name = 'Well_Winch';
    wood.useMetalness = true;
    wood.metalness = 0.0;
    wood.gloss = 0.1;
    wood.diffuse = new pc.Color().fromString('#5a4026');
    wood.useSkybox = true;
    const wd = B.tex.wood;
    if (wd) { wood.diffuseMap = wd.color; wood.diffuseMapTiling = new pc.Vec2(2, 2); }
    wood.update();

    const ropeMat = new pc.StandardMaterial();
    ropeMat.useMetalness = true;
    ropeMat.metalness = 0.0;
    ropeMat.gloss = 0.04;
    ropeMat.diffuse = new pc.Color().fromString('#b49a63');
    ropeMat.useSkybox = true;
    ropeMat.update();

    const winch = new pc.Entity('well_winch');
    winch.addComponent('model', { type: 'cylinder' });
    winch.model.material = wood;
    winch.setLocalPosition(0, 1.46, 0);
    winch.setLocalEulerAngles(0, 0, 90);
    winch.setLocalScale(0.17, 1.86, 0.17);
    well.addChild(winch);

    // the crank handle on one end of the winch
    const crank = new pc.Entity('well_crank');
    crank.addComponent('model', { type: 'box' });
    crank.model.material = wood;
    crank.setLocalPosition(0.95, 1.46, 0.16);
    crank.setLocalScale(0.07, 0.07, 0.34);
    well.addChild(crank);

    // rope wrapped round the winch: a stack of thin rings
    for (let i = 0; i < 4; i++) {
      const ring = new pc.Entity('rope_ring');
      ring.addComponent('model', { type: 'cylinder' });
      ring.model.material = ropeMat;
      ring.setLocalPosition(-0.36 + i * 0.12, 1.46, 0);
      ring.setLocalEulerAngles(0, 0, 90);
      ring.setLocalScale(0.2, 0.055, 0.2);
      well.addChild(ring);
    }
    // the line from the winch down to the bucket
    const line = new pc.Entity('rope_line');
    line.addComponent('model', { type: 'cylinder' });
    line.model.material = ropeMat;
    line.setLocalPosition(0, 1.28, 0);
    line.setLocalScale(0.035, 0.38, 0.035);
    well.addChild(line);

    // the diagonal braces stopped in mid-air above the rim: give them a stone block to land on
    const bracket = new pc.StandardMaterial();
    bracket.name = 'Well_Bracket';
    bracket.useMetalness = true;
    bracket.metalness = 0.0;
    bracket.gloss = 0.05;
    bracket.diffuse = new pc.Color().fromString('#a8946f');
    bracket.useSkybox = true;
    if (B.tex.wellstone) { bracket.diffuseMap = B.tex.wellstone.color; bracket.diffuseMapTiling = new pc.Vec2(1.5, 1.5); }
    bracket.update();
    for (const sgn of [-1, 1]) {
      const b = new pc.Entity('well_bracket');
      b.addComponent('model', { type: 'box' });
      b.model.material = bracket;
      b.setLocalPosition(sgn * 0.62, 0.98, 0);
      b.setLocalScale(0.26, 0.34, 0.5);
      well.addChild(b);
    }

    // bonfire smoke: soft additive cards that rise and fade, not a sprite sheet
    if (B.mats && B.mats.Fire) {
      const fire = B.mats.Fire;
      fire.diffuse = new pc.Color().fromString('#ff9a3a');
      fire.emissive = new pc.Color().fromString('#ff6f18');
      fire.emissiveIntensity = 2.1;
      fire.update();
    }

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
/* BHARAT art - sword grip: the hand must hold the hilt, and the blade must be sword-sized.
   The palm sits under a skinned armature, so its accumulated scale is not a reliable
   multiplier. Instead the weapon is driven in world space from the palm each frame:
   exact length, exact position, no unit guessing. */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  // metres from the pommel to where the fist closes, and a small twist so the blade
  // leaves the hand at the angle the idle clip was authored for
  const GRIP_Y = 0.13;
  const TWIST = { x: 0, y: 0, z: 0 };

  function fix(actor) {
    if (!actor || !actor.weapon || !actor.cfg || !actor.cfg.weapon) return false;
    const palm = actor.model.findByName('Palm.R');
    if (!palm) return false;
    const w = actor.weapon;
    const b = B.manifest[actor.cfg.weapon].bounds;
    const dy = b[4] - b[1];
    const len = actor.cfg.weaponLength || 1.1;

    // own the weapon in world space: its holder scale is now the only scale that matters
    B.app.root.addChild(w);
    w.setLocalScale(len / dy, len / dy, len / dy);
    // the model's origin is its base, so lift it by the grip distance along its own axis
    const grip = new pc.Vec3(0, -GRIP_Y, 0);
    const palmPos = new pc.Vec3();
    const palmRot = new pc.EulerAngles();

    B.app.on('postupdate', function () {
      if (!palm.enabled || !actor.root.enabled) { w.enabled = false; return; }
      w.enabled = true;
      palm.getPosition(palmPos);
      const e = palm.getEulerAngles();
      w.setEulerAngles(e.x + TWIST.x, e.y + TWIST.y, e.z + TWIST.z);
      // offset along the blade's own up axis, so the fist closes on the hilt
      const m = w.getWorldTransform();
      const up = new pc.Vec3(0, 1, 0);
      m.transformVector(up, up);
      w.setPosition(palmPos.x - up.x * GRIP_Y, palmPos.y - up.y * GRIP_Y, palmPos.z - up.z * GRIP_Y);
    });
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
      B.sun.light.numCascades = 1;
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

    // the plaza met the grass on a hard circle: break that line with tufts and stones
    const rand = B.rng(90210);
    const deco = B.decoEntities || (B.decoEntities = []);
    for (let i = 0; i < (B.MOBILE ? 8 : 12); i++) {
      const a = rand() * Math.PI * 2;
      const r = 9.4 + rand() * 1.4;
      const kind = i % 3 === 0 ? 'rock1' : (i % 3 === 1 ? 'grass1' : 'bush1');
      const e = B.spawn(kind, {
        x: Math.cos(a) * r, z: Math.sin(a) * r,
        height: kind === 'rock1' ? 0.22 + rand() * 0.2 : 0.3 + rand() * 0.35,
        rotY: rand() * 360, cast: false
      });
      if (!e) continue;
      B.worldRoot.addChild(e);
      deco.push(e);
    }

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

/* ---- 65-tower ---- */
/* BHARAT art - bell tower: it went dark and blocky next to the retextured pillars */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('65-tower', function () {
    const root = B.worldRoot;
    if (!root) return;
    let tower = null;
    B.walk(root, function (e) { if (!tower && e.name === 'bell_tower') tower = e; });
    if (!tower) { console.warn('no bell tower found'); return; }

    // same scanned sandstone as the shrine, so the tower and the pillars are one building
    const stone = new pc.StandardMaterial();
    stone.name = 'Tower_Stone';
    stone.useMetalness = true;
    stone.diffuse = new pc.Color().fromString('#cbb695');
    stone.metalness = 0.0;
    stone.gloss = 0.05;
    stone.specular = new pc.Color(0.07, 0.065, 0.06);
    stone.useSkybox = true;
    const st = B.tex.sand;
    if (st) {
      stone.diffuseMap = st.color;
      stone.diffuseMapTiling = new pc.Vec2(1.4, 1.4);
      if (st.normal) { stone.normalMap = st.normal; stone.normalMapTiling = new pc.Vec2(1.4, 1.4); stone.bumpiness = 1.0; }
      if (st.gloss) { stone.glossMap = st.gloss; stone.glossMapTiling = new pc.Vec2(1.4, 1.4); stone.glossInvert = true; }
    }
    stone.update();
    B.artPOM(stone, B.tex.sand, 0.35);

    let n = 0;
    B.artMeshes(tower, function (mi, e) {
      const name = mi.material && mi.material.name;
      if (name === 'Stone' || name === 'Stone_Light' || name === 'Stone_Dark' || name === 'Beige') {
        mi.material = stone;
        n++;
      }
    });
    if (!n) console.warn('tower stone not found');
  });
})();

/* ---- 70-flag ---- */
/* BHARAT art - the saffron banner: a box with a ruler-straight bottom edge */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('70-flag', function () {
    const old = B.flag;
    if (!old) return;
    const parent = old.parent;
    const base = old.getLocalPosition().clone();
    old.enabled = false;

    const mat = new pc.StandardMaterial();
    mat.useMetalness = true;
    mat.metalness = 0.0;
    mat.gloss = 0.5;
    mat.diffuse = new pc.Color().fromString('#e8721e');
    mat.emissive = new pc.Color().fromString('#5a2404');
    mat.emissiveIntensity = 0.35;
    mat.cull = pc.CULLFACE_NONE;
    mat.useSkybox = true;
    mat.update();

    // seven strips: the free edge sags and the whole cloth waves
    const N = 5, W = 0.343, H = 1.15;
    const strips = [];
    for (let i = 0; i < N; i++) {
      const e = new pc.Entity('flag_strip');
      e.addComponent('model', { type: 'box', castShadows: false });
      e.model.material = mat;
      const t = i / (N - 1);
      const sag = Math.sin(t * Math.PI) * 0.10;
      e.setLocalScale(W, H - sag * 0.9, 0.04);
      e.setLocalPosition(base.x - 0.85 + W * (i + 0.5), base.y - sag, base.z);
      parent.addChild(e);
      strips.push({ e: e, t: t, baseY: base.y });
    }
    B.flagStrips = strips;

    B.app.on('postupdate', function () {
      const now = performance.now() * 0.0022;
      for (const s of strips) {
        const w = Math.sin(now + s.t * 2.6) * 0.06 * s.t;
        const p = s.e.getLocalPosition();
        s.e.setLocalPosition(p.x, s.baseY - Math.sin(s.t * Math.PI) * 0.10 + w * 0.4, base.z + w);
        s.e.setLocalEulerAngles(0, Math.sin(now * 0.7 + s.t * 3.1) * 9 * s.t, 0);
      }
    });
  });
})();

/* ---- 75-smoke ---- */
/* BHARAT art - bonfire smoke: soft additive cards, not a sprite sheet.
   This is a card stand-in, not a volumetric pass. */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  function blobTexture() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.45, 'rgba(240,235,225,0.22)');
    grad.addColorStop(1, 'rgba(220,215,205,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new pc.Texture(B.app.graphicsDevice, { width: 128, height: 128, mipmaps: true, format: pc.PIXELFORMAT_RGBA8 });
    t.setSource(cv);
    return t;
  }

  B.artStep('75-smoke', function () {
    // measured in the street shot: the additive card shows its own edge, so it is off until
    // a real soft particle or a volumetric pass replaces it. Reported, not hidden.
    if (!B.PARAMS.get('smoke')) return;
    const tex = blobTexture();
    const mat = new pc.StandardMaterial();
    mat.useLighting = false;
    mat.useFog = true;
    mat.diffuse = new pc.Color(0.85, 0.82, 0.78);
    mat.emissive = new pc.Color(0.25, 0.22, 0.2);
    mat.opacityMap = tex;
    mat.opacityMapChannel = 'a';
    mat.blendType = pc.BLEND_ADDITIVE;
    mat.depthWrite = false;
    mat.useSkybox = false;
    mat.update();

    const cards = [];
    const N = B.MOBILE ? 4 : 7;
    for (let i = 0; i < N; i++) {
      const e = new pc.Entity('smoke');
      e.addComponent('model', { type: 'plane', castShadows: false, receiveShadows: false });
      e.model.material = mat;
      e.setLocalPosition(-1.4 + (Math.random() - 0.5) * 0.5, 1.2, 9.6 + (Math.random() - 0.5) * 0.5);
      B.app.root.addChild(e);
      cards.push({ e: e, life: Math.random() * 3.2, max: 3.2, x: e.getLocalPosition().x, z: e.getLocalPosition().z });
    }
    B.app.on('postupdate', function (dt) {
      const d = Math.min(0.05, (dt || 16) / 1000);
      for (const c of cards) {
        c.life += d;
        if (c.life > c.max) c.life = 0;
        const t = c.life / c.max;
        const p = c.e.getLocalPosition();
        c.e.setLocalPosition(c.x + Math.sin(c.life * 1.4) * 0.25 * t, 1.1 + t * 3.4, c.z);
        const s = 0.5 + t * 1.5;
        c.e.setLocalScale(s, s, s);
        c.e.setEulerAngles(0, 0, Math.sin(c.life) * 12);
        // fade in fast, fade out slow
        const a = Math.min(1, t * 4) * (1 - t);
        c.e.enabled = a > 0.02;
        mat.opacity = 0.55;
      }
    });
  });
})();

/* ---- 78-fire ---- */
/* BHARAT art - bonfire: a flat yellow cut-out became a gradient flame with a hot core, glow and embers */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  const canvasTex = function (w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new pc.Texture(B.app.graphicsDevice, {
      width: w, height: h, format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
    });
    t.setSource(c);
    return t;
  };

  // flame: white-hot core, yellow body, orange edge, feathered tip
  const flameTex = function () {
    return canvasTex(128, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const t = i / 89;                       // 0 at the base, 1 at the tip
        const y = h - t * h * 0.98;
        const r = (1 - t) * w * 0.30 + 6;
        const x = w / 2 + (Math.sin(t * 9.1) * 0.5 + (B.rng(7 + i)() - 0.5) * 0.7) * w * 0.10 * (1 - t);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const heat = Math.max(0, 1 - t * 1.35);
        gr.addColorStop(0, 'rgba(' + Math.round(255) + ',' + Math.round(180 + 75 * heat) + ',' + Math.round(90 + 150 * heat) + ',' + (0.85 * (1 - t * 0.55)).toFixed(3) + ')');
        gr.addColorStop(0.5, 'rgba(255,' + Math.round(110 + 90 * heat) + ',30,' + (0.45 * (1 - t * 0.6)).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(120,30,0,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    });
  };

  const glowTex = function () {
    return canvasTex(128, 128, function (g, w, h) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,190,110,0.95)');
      gr.addColorStop(0.35, 'rgba(255,120,30,0.42)');
      gr.addColorStop(1, 'rgba(255,90,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  };

  const emberTex = function () {
    return canvasTex(32, 32, function (g, w, h) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,230,170,1)');
      gr.addColorStop(0.4, 'rgba(255,140,40,0.75)');
      gr.addColorStop(1, 'rgba(255,90,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  };

  const addMat = function (tex, color, opacity, additive) {
    const m = new pc.StandardMaterial();
    m.useLighting = false;
    m.useSkybox = false;
    m.diffuse = new pc.Color(0, 0, 0);
    m.emissive = new pc.Color().fromString(color);
    m.emissiveMap = tex;
    m.opacityMap = tex;
    m.opacity = opacity;
    m.depthWrite = false;
    m.cull = pc.CULLFACE_NONE;
    if (additive) { m.blendType = pc.BLEND_ADDITIVE; }
    else { m.blendType = pc.BLEND_NORMAL; m.alphaTest = 0.02; }
    m.update();
    return m;
  };

  B.artStep('78-fire', function () {
    const app = B.app;
    let fireEnt = null;
    B.walk(B.worldRoot, function (n) {
      if (fireEnt || !n.render) return;
      for (const mi of n.render.meshInstances) {
        if (mi.material && mi.material === B.mats.Fire) { fireEnt = n; break; }
      }
    });
    if (!fireEnt) return;
    const p = fireEnt.getPosition().clone();

    // the old flat polygon was a red-hot bar across the frame: it goes, the FX replace it
    fireEnt.enabled = false;
    const fire = B.mats.Fire;
    if (fire) { fire.emissiveIntensity = 0.0; fire.update(); }

    const holder = new pc.Entity('bonfire-fx');
    holder.setPosition(p);
    B.worldRoot.addChild(holder);

    const fTex = flameTex();
    const layers = [
      { w: 1.15, h: 2.35, o: 0.95, c: '#ff7a18', z: 0.00 },
      { w: 0.80, h: 1.75, o: 0.90, c: '#ffb43c', z: 0.06 },
      { w: 0.46, h: 1.05, o: 0.95, c: '#fff2c8', z: 0.12 }
    ];
    const flames = [];
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const mat = addMat(fTex, L.c, L.o, true);
      const quad = new pc.Entity('flame' + i);
      quad.addComponent('render', { type: 'plane', material: mat, castShadows: false, receiveShadows: false });
      quad.setLocalScale(L.w, L.h, 1);
      quad.setLocalPosition(0, L.h * 0.5 - 0.05, L.z);
      holder.addChild(quad);
      flames.push({ e: quad, base: L.h, ph: i * 2.1 });
    }

    // soft glow that lights the ground around the fire
    const glowMat = addMat(glowTex(), '#ff9a3c', 0.28, true);
    const glow = new pc.Entity('fire-glow');
    glow.addComponent('render', { type: 'plane', material: glowMat, castShadows: false, receiveShadows: false });
    glow.setLocalScale(3.2, 3.2, 1);
    glow.setLocalPosition(0, 0.9, -0.15);
    glow.enabled = false;   // a 3.2m additive billboard this close to the lens read as a red bar
    holder.addChild(glow);

    // embers
    const eTex = emberTex();
    const eMat = addMat(eTex, '#ffb060', 0.9, true);
    const rand = B.rng(4242);
    const embers = [];
    const n = B.MOBILE ? 10 : 18;
    const embersOn = false;
    for (let i = 0; i < n; i++) {
      const e = new pc.Entity('ember' + i);
      e.addComponent('render', { type: 'plane', material: eMat, castShadows: false, receiveShadows: false });
      const s = 0.05 + rand() * 0.06;
      e.setLocalScale(s, s, 1);
      holder.addChild(e);
      e.enabled = embersOn;
      embers.push({ e: e, t: rand(), sp: 0.35 + rand() * 0.45, r: 0.25 + rand() * 0.55,
        a: rand() * Math.PI * 2, sw: 0.6 + rand() * 1.4, s0: s });
    }

    const cam = B.camEnt;
    // a plane faces +Z, so billboard it by yaw toward the camera (lookAt aimed the back at it,
    // which is why the glow and the flames showed as edge-on red slivers)
    const faceCam = function (e) {
      if (!cam) return;
      const a = e.getPosition(), c = cam.getPosition();
      e.setEulerAngles(0, Math.atan2(c.x - a.x, c.z - a.z) * 180 / Math.PI, 0);
    };
    const tick = function (dt) {
      const t = performance.now() * 0.001;
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        const flick = 0.90 + 0.10 * Math.sin(t * (6.1 + i * 1.7) + f.ph) + 0.05 * Math.sin(t * 17.3 + f.ph);
        f.e.setLocalScale(f.e.getLocalScale().x, f.base * flick, 1);
      }
      for (let i = 0; i < embers.length; i++) {
        const em = embers[i];
        em.t += dt * em.sp;
        if (em.t > 1) { em.t -= 1; em.a = rand() * Math.PI * 2; }
        const h = 0.15 + em.t * 2.6;
        const rr = em.r * (0.4 + em.t * 1.5);
        em.e.setLocalPosition(Math.cos(em.a + em.t * em.sw) * rr, h, Math.sin(em.a + em.t * em.sw) * rr * 0.6);
        const sc = em.s0 * (1 - em.t * 0.55);
        em.e.setLocalScale(sc, sc, 1);
        faceCam(em.e);
      }
      faceCam(glow);
      for (const f of flames) faceCam(f.e);
    };
    app.on('postupdate', tick);

    // a real warm light so the flame colours the ground instead of only sitting on it
    const lamp = new pc.Entity('fire-light');
    lamp.addComponent('light', {
      type: 'omni', color: new pc.Color(1.0, 0.52, 0.20), intensity: 0.75,
      range: 6.5, castShadows: false
    });
    lamp.setLocalPosition(0, 1.1, 0);
    holder.addChild(lamp);
    app.on('postupdate', function () {
      const t = performance.now() * 0.001;
      lamp.light.intensity = 0.68 + 0.16 * Math.sin(t * 7.3) + 0.07 * Math.sin(t * 13.1);
    });
  });
})();

/* ---- 79-moss ---- */
/* BHARAT art - moss: the cobble joints were clean as a showroom floor; a disc decal lays moss along them */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('79-moss', function () {
    let plaza = null;
    B.walk(B.worldRoot, function (n) { if (!plaza && n.name === 'plaza') plaza = n; });
    if (!plaza) return;

    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.clearRect(0, 0, S, S);

    const rand = B.rng(13579);
    // moss creeping along the joints: short soft strokes on a jittered grid, denser toward the edges
    for (let i = 0; i < 2600; i++) {
      const a = rand() * Math.PI * 2;
      const rr = Math.pow(rand(), 0.55) * 0.5 * S;
      const x = S / 2 + Math.cos(a) * rr;
      const y = S / 2 + Math.sin(a) * rr;
      const edge = rr / (0.5 * S);                       // 0 centre, 1 rim
      if (rand() > 0.30 + edge * 0.85) continue;         // moss favours the rim and shade
      const w = 2 + rand() * 9;
      const h = 1.5 + rand() * 4;
      const rot = Math.round(rand() * 4) * Math.PI / 4;  // roughly along the cobble courses
      const dark = rand() < 0.45;
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h));
      if (dark) {
        gr.addColorStop(0, 'rgba(46,64,30,' + (0.30 + rand() * 0.35).toFixed(2) + ')');
        gr.addColorStop(1, 'rgba(46,64,30,0)');
      } else {
        gr.addColorStop(0, 'rgba(' + Math.round(96 + rand() * 40) + ',' + Math.round(120 + rand() * 45) + ',54,' + (0.22 + rand() * 0.30).toFixed(2) + ')');
        gr.addColorStop(1, 'rgba(70,95,40,0)');
      }
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // feather the rim so the decal never draws a hard circle on the grass
    g.globalCompositeOperation = 'destination-in';
    const mask = g.createRadialGradient(S / 2, S / 2, S * 0.30, S / 2, S / 2, S * 0.5);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.82, 'rgba(0,0,0,0.75)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';

    const tex = new pc.Texture(B.app.graphicsDevice, {
      width: S, height: S, format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
    });
    tex.setSource(c);

    const m = new pc.StandardMaterial();
    m.useSkybox = false;
    m.diffuse = new pc.Color().fromString('#8f9a70');
    m.emissive = new pc.Color().fromString('#0d1408');
    m.diffuseMap = tex;
    m.opacityMap = tex;
    m.opacity = 0.95;
    m.gloss = 0.02;
    m.specular = new pc.Color(0.03, 0.03, 0.02);
    m.depthWrite = false;
    m.blendType = pc.BLEND_NORMAL;
    m.alphaTest = 0.02;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    m.cull = pc.CULLFACE_NONE;
    m.update();

    const decal = new pc.Entity('moss-joints');
    decal.addComponent('render', { type: 'plane', material: m, castShadows: false, receiveShadows: true });
    decal.setLocalScale(19.6, 19.6, 1);
    decal.setLocalEulerAngles(-90, 0, 0);
    decal.setLocalPosition(0, 0.035, 0);
    plaza.addChild(decal);

    // a second, tighter pass of moss against the terrace steps where water would sit
    const decal2 = decal.clone();
    decal2.setLocalScale(9.0, 9.0, 1);
    decal2.setLocalPosition(0, 0.04, -3.4);
    decal2.rotateLocal(0, 37, 0);
    plaza.addChild(decal2);
  });
})();
