/* BHARAT - world: sky, sun, post effects, props, village layout */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app;

  const SUN_DIR = new pc.Vec3(0.377, 0.742, -0.555).normalize();
  B.SUN_DIR = SUN_DIR;

  /* ---------------------------------------------------------- sky + IBL */
  B.buildSky = function () {
    const faces = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
    const imgs = faces.map((f) => B.img('tex/sky_' + f + '.jpg').catch(() => null));
    return Promise.all(imgs).then((list) => {
      if (list.some((i) => !i)) return null;
      const dev = app.graphicsDevice;
      const sky = new pc.Texture(dev, {
        cubemap: true, width: 512, height: 512,
        format: pc.PIXELFORMAT_SRGBA8, mipmaps: true,
        minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
        addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
        anisotropy: 1
      });
      sky.setSource(list);
      app.scene.skybox = sky;
      app.scene.skyboxIntensity = 0.85;
      B.skyTex = sky;
      // bake the sky into an environment atlas so PBR materials reflect it
      try {
        const size = B.MOBILE ? 64 : 128;
        const atlas = pc.EnvLighting.generateAtlas(sky, {
          size: size,
          numReflectionSamples: B.MOBILE ? 24 : 96,
          numAmbientSamples: B.MOBILE ? 48 : 192
        });
        app.scene.envAtlas = atlas;
      } catch (e) {
        console.warn('env atlas failed', e);
        app.scene.ambientLight = new pc.Color(0.42, 0.36, 0.30);
      }
      return sky;
    });
  };

  /* ---------------------------------------------------------- lights */
  B.buildLights = function () {
    const pitch = Math.acos(Math.max(-1, Math.min(1, SUN_DIR.y))) * 57.2958;
    const yaw = Math.atan2(SUN_DIR.x, SUN_DIR.z) * 57.2958;

    const sun = new pc.Entity('sun');
    sun.addComponent('light', {
      type: 'directional',
      color: new pc.Color(1.0, 0.90, 0.78),
      intensity: 1.8,
      castShadows: true,
      shadowDistance: 62,
      shadowResolution: B.MOBILE ? 1024 : 2048,
      shadowBias: 0.22,
      normalOffsetBias: 0.06,
      shadowType: B.MOBILE ? pc.SHADOW_PCF3_16F : pc.SHADOW_PCF3_32F,
      numCascades: 1,
      penumbraSize: 2
    });
    sun.setEulerAngles(pitch, yaw, 0);
    sun.setPosition(0, 26, 0);
    app.root.addChild(sun);
    B.sun = sun;

    // cool bounce from the opposite side so shadowed faces are not black
    const fill = new pc.Entity('fill');
    fill.addComponent('light', {
      type: 'directional',
      color: new pc.Color(0.62, 0.72, 0.92),
      intensity: 0.22,
      castShadows: false
    });
    fill.setEulerAngles(-52, yaw + 168, 0);
    app.root.addChild(fill);
    B.fill = fill;

    app.scene.fog.type = pc.FOG_EXP2;
    app.scene.fog.color = new pc.Color().fromString('#d9b795');
    app.scene.fog.density = 0.0105;
  };

  /* ---------------------------------------------------------- post */
  B.buildPost = function (camEntity) {
    B.post = null;
    try {
      const f = new pc.CameraFrame(app, camEntity.camera);
      f.rendering.samples = B.MOBILE ? 2 : 4;
      f.rendering.toneMapping = pc.TONEMAP_ACES;
      f.bloom.enabled = true;
      f.bloom.intensity = B.MOBILE ? 0.028 : 0.042;
      f.bloom.threshold = 1.05;
      f.bloom.blurLevel = B.MOBILE ? 8 : 16;
      f.vignette.enabled = true;
      f.vignette.intensity = 0.40;
      f.vignette.inner = 0.58;
      f.vignette.outer = 1.18;
      f.vignette.curvature = 0.9;
      f.ssao.enabled = !B.MOBILE;
      f.ssao.type = pc.SSAOTYPE_COMBINE;
      f.ssao.intensity = 0.75;
      f.ssao.radius = 2.4;
      f.ssao.samples = 12;
      f.ssao.power = 4;
      f.ssao.minAngle = 8;
      f.ssao.blurEnabled = true;
      f.updateOptions && f.updateOptions();
      B.post = f;
    } catch (e) {
      console.warn('post effects unavailable:', e);
    }
  };

  /* ---------------------------------------------------------- prop spawn */
  function walk(n, fn) { fn(n); const c = n.children; for (let i = 0; i < c.length; i++) walk(c[i], fn); }
  B.walk = walk;

  B.spawn = function (name, o) {
    o = o || {};
    const res = B.res[name];
    if (!res) return null;
    const root = res.instantiateRenderEntity();
    const b = B.manifest[name].bounds;
    const dx = b[3] - b[0], dy = b[4] - b[1], dz = b[5] - b[2];
    const s = o.height ? o.height / (o.fit === 'max' ? Math.max(dx, dy, dz) : dy) : 1;
    const cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
    const holder = new pc.Entity(name);
    holder.addChild(root);
    root.setLocalPosition(-cx, -b[1], -cz);
    holder.setLocalScale(s, s, s);
    walk(root, (n) => {
      if (!n.render) return;
      n.render.castShadows = o.cast !== false;
      n.render.receiveShadows = o.receive !== false;
      const mi = n.render.meshInstances;
      for (let i = 0; i < mi.length; i++) {
        const m = mi[i].material;
        if (m && m.name) mi[i].material = B.mat(m.name);
      }
    });
    holder.setPosition(o.x || 0, o.y || 0, o.z || 0);
    if (o.rotY) holder.setEulerAngles(0, o.rotY, 0);
    holder.spawnScale = s;
    return holder;
  };

  /* ---------------------------------------------------------- village */
  B.buildWorld = function () {
    const rand = B.rng(20261217);
    const colliders = [];
    B.colliders = colliders;
    // upright volumes the camera must not pass through (huts, tower, well, stalls)
    const solids = [];
    B.solids = solids;
    const root = new pc.Entity('world');
    app.root.addChild(root);
    B.worldRoot = root;

    // ground
    const ground = new pc.Entity('ground');
    ground.addComponent('model', { type: 'plane', castShadows: false });
    const gm = new pc.StandardMaterial();
    gm.name = 'ground';
    gm.useMetalness = true;
    gm.diffuse = new pc.Color().fromString('#e7e0d4');
    gm.metalness = 0.0;
    gm.gloss = 0.12;
    const gt = B.tex.ground;
    if (gt) {
      gm.diffuseMap = gt.color;
      gm.diffuseMapTiling = new pc.Vec2(26, 26);
      if (gt.normal) { gm.normalMap = gt.normal; gm.normalMapTiling = new pc.Vec2(26, 26); gm.bumpiness = 1.1; }
      if (gt.gloss) { gm.glossMap = gt.gloss; gm.glossMapTiling = new pc.Vec2(26, 26); gm.glossInvert = true; }
    }
    gm.useSkybox = true;
    gm.update();
    ground.model.material = gm;
    ground.setLocalScale(320, 1, 320);
    root.addChild(ground);

    const NO_CAM_BLOCK = { tree1: 1, tree2: 1, tree4: 1, bush1: 1, grass1: 1, path_straight: 1, fence: 1, sculta_pillar: 1, sculta_wall: 1 };
    const add = (name, o, r) => {
      const e = B.spawn(name, o);
      if (!e) return null;
      root.addChild(e);
      if (r) colliders.push({ x: o.x, z: o.z, r: r });
      if (r && !NO_CAM_BLOCK[name]) {
        const b = B.manifest[name].bounds;
        const h = (b[4] - b[1]) * (e.spawnScale || 1) + (o.y || 0);
        if (h > 1.2) solids.push({ x: o.x, z: o.z, r: r * 0.94, h: h });
      }
      return e;
    };

    // packed-earth plaza ring
    const plaza = new pc.Entity('plaza');
    plaza.addComponent('model', { type: 'cylinder', castShadows: false });
    const pm = new pc.StandardMaterial();
    pm.useMetalness = true; pm.metalness = 0; pm.gloss = 0.1;
    pm.diffuse = new pc.Color().fromString('#d8cbb4');
    const st = B.tex.stone;
    if (st) {
      pm.diffuseMap = st.color;
      pm.diffuseMapTiling = new pc.Vec2(9, 9);
      if (st.normal) { pm.normalMap = st.normal; pm.normalMapTiling = new pc.Vec2(9, 9); pm.bumpiness = 0.8; }
      if (st.gloss) { pm.glossMap = st.gloss; pm.glossInvert = true; }
    }
    pm.useSkybox = true;
    pm.update();
    plaza.model.material = pm;
    plaza.setLocalPosition(0, 0.03, 0);
    plaza.setLocalScale(19, 0.06, 19);
    root.addChild(plaza);

    // temple terrace + steps + tower on the rise behind the village
    const TZ = -34;
    const terrace = (y, sx, sy, sz) => {
      const e = new pc.Entity('terrace');
      e.addComponent('model', { type: 'box' });
      e.model.material = B.mat('Stone_Light');
      e.setLocalPosition(0, y, TZ);
      e.setLocalScale(sx, sy, sz);
      root.addChild(e);
      return e;
    };
    terrace(0.55, 17, 1.1, 15);
    terrace(1.75, 13, 1.3, 12);
    terrace(3.05, 9.5, 1.4, 9);
    for (let i = 0; i < 3; i++) {
      const st = new pc.Entity('step');
      st.addComponent('model', { type: 'box' });
      st.model.material = B.mat('Stone_Dark');
      st.setLocalPosition(0, 0.2 + i * 0.36, TZ + 8.6 - i * 0.7);
      st.setLocalScale(6 - i * 0.5, 0.4, 1.1);
      root.addChild(st);
    }
    const tower = add('bell_tower', { x: 0, y: 3.7, z: TZ, height: 9.5, rotY: 180 }, 3.6);
    // carved pillars standing on the top terrace, framing the shrine
    for (const pz of [-30.6, -36.8]) {
      for (const px of [-4.0, -2.2, 2.2, 4.0]) {
        add('sculta_pillar', { x: px, y: 3.75, z: pz, height: 3.4 }, 0.55);
      }
    }
    // saffron banner on a pole beside the tower
    const pole = new pc.Entity('pole');
    pole.addComponent('model', { type: 'cylinder' });
    pole.model.material = B.mat('DarkWood');
    pole.setLocalPosition(4.6, 7.4, TZ + 1.5);
    pole.setLocalScale(0.16, 8, 0.16);
    root.addChild(pole);
    const flag = new pc.Entity('flag');
    flag.addComponent('model', { type: 'box' });
    const fm = new pc.StandardMaterial();
    fm.useMetalness = true; fm.metalness = 0; fm.gloss = 0.5;
    fm.diffuse = new pc.Color().fromString('#e8721e');
    fm.emissive = new pc.Color().fromString('#5a2404');
    fm.emissiveIntensity = 0.4;
    fm.update();
    flag.model.material = fm;
    flag.setLocalPosition(5.45, 10.4, TZ + 1.5);
    flag.setLocalScale(1.7, 1.15, 0.05);
    root.addChild(flag);
    B.flag = flag;

    // well at the heart of the village
    add('sculta_well', { x: 0.5, y: 0, z: -4.5, height: 1.7 }, 1.35);

    // the village gate where the south road leaves Devgarh, with stone wall stubs either side
    const gate = B.spawn('sculta_gate', { x: 0, y: 0, z: 19.6, height: 3.9 });
    if (gate) {
      root.addChild(gate);
      colliders.push({ x: -1.83, z: 19.6, r: 0.55 }, { x: 1.83, z: 19.6, r: 0.55 });
    }
    if (!B.MOBILE) {
      for (let i = 0; i < 2; i++) {
        for (const side of [-1, 1]) {
          add('sculta_wall', { x: side * (3.66 + i * 3.13), z: 19.6, height: 1.10 }, 1.35);
        }
      }
    }

    // houses around the plaza
    const HOUSES = [
      ['house_1', 22, 15.5, 4.6, -22],
      ['house_3', 84, 16.0, 3.9, -84],
      ['house_4', 145, 15.0, 3.6, -145],
      ['house_1', 200, 15.5, 4.4, -200],
      ['house_3', 258, 16.0, 4.0, -258],
      ['house_4', 312, 15.0, 3.7, -312]
    ];
    for (const [m, deg, r, h, rot] of HOUSES) {
      const a = deg * Math.PI / 180;
      add(m, { x: Math.sin(a) * r, z: Math.cos(a) * r, height: h, rotY: rot }, 3.0);
    }

    // market, carts, barrels, crates, hay
    add('marketstand_1', { x: -6.2, y: 0, z: 3.4, height: 2.3, rotY: 28 }, 1.4);
    add('marketstand_1', { x: 6.6, y: 0, z: 2.4, height: 2.2, rotY: -34 }, 1.4);
    add('cart', { x: 8.4, y: 0, z: -6.4, height: 1.7, rotY: 62 }, 1.3);
    add('barrel', { x: -4.2, y: 0, z: -1.6, height: 1.0 }, 0.5);
    add('barrel', { x: -5.0, y: 0, z: -2.3, height: 0.9 }, 0.5);
    add('barrel', { x: 10.2, y: 0, z: -3.2, height: 1.0 }, 0.5);
    add('crate', { x: 9.4, y: 0, z: -8.0, height: 0.8, rotY: 22 }, 0.55);
    add('crate', { x: -10.4, y: 0, z: 6.4, height: 0.75, rotY: -14 }, 0.55);
    add('hay', { x: -12.2, y: 0, z: -2.6, height: 1.1, rotY: 40 }, 0.9);
    add('hay', { x: 12.6, y: 0, z: 5.2, height: 1.0, rotY: -20 }, 0.9);
    add('bench_1', { x: -2.6, y: 0, z: 6.2, height: 0.55, rotY: 12 }, 0.7);
    add('bench_1', { x: 3.2, y: 0, z: 6.4, height: 0.55, rotY: -8 }, 0.7);
    if (!B.MOBILE) add('gazebo', { x: 13.8, y: 0, z: 9.2, height: 2.6, rotY: 35 }, 1.5);
    add('bonfire_lit', { x: -1.4, y: 0, z: 9.6, height: 1.0 }, 0.9);

    // fences framing the south approach
    if (!B.MOBILE) {
      for (let i = 0; i < 6; i++) {
        add('fence', { x: -6.5 + i * 2.4, z: 12.4, height: 1.15, rotY: 0 }, 0.35);
      }
      for (let i = 0; i < 4; i++) {
        add('fence', { x: 11.0, z: 2.0 + i * 2.4, height: 1.15, rotY: 90 }, 0.35);
      }
    }

    // stone path from the plaza to the temple steps
    for (let i = 0; i < (B.MOBILE ? 6 : 9); i++) {
      add('path_straight', { x: 0, y: 0.05, z: -11 - i * 2.1, height: 2.0, fit: 'max', rotY: 0, cast: false }, 0);
    }
    for (let i = 0; i < 5; i++) {
      add('path_straight', { x: 0, y: 0.05, z: 11 + i * 2.1, height: 2.0, fit: 'max', rotY: 0, cast: false }, 0);
    }

    // trees, bushes, rocks: the cheap decorative layer quality can switch off
    const deco = [];
    B.decoEntities = deco;
    const TREES = B.MOBILE ? 12 : 22;
    for (let i = 0; i < TREES; i++) {
      const a = (i / TREES) * Math.PI * 2 + rand() * 0.24;
      const r = 19 + rand() * 13;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 9 && z < -22) continue;
      if (Math.abs(x) < 5.5 && z > 9) continue;   // keep the south gate approach clear
      const kind = i % 3 === 0 ? 'tree4' : (i % 3 === 1 ? 'tree2' : 'tree1');
      const t = add(kind, { x: x, z: z, height: 5.5 + rand() * 4.5, rotY: rand() * 360 }, 0.85);
      if (t) deco.push(t);
    }
    const CLUTTER = B.MOBILE ? 12 : 26;
    for (let i = 0; i < CLUTTER; i++) {
      const a = rand() * Math.PI * 2, r = 11 + rand() * 17;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const c = add(i % 2 ? 'bush1' : 'grass1', { x: x, z: z, height: i % 2 ? 1.1 + rand() * 0.6 : 0.45 + rand() * 0.3, rotY: rand() * 360, cast: false }, 0);
      if (c) deco.push(c);
    }
    const ROCKS = B.MOBILE ? 8 : 14;
    for (let i = 0; i < ROCKS; i++) {
      const a = rand() * Math.PI * 2, r = 8 + rand() * 22;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x, z) < 6) continue;
      const r2 = add(i % 2 ? 'rock_2' : 'rock1', { x: x, z: z, height: 0.7 + rand() * 1.1, rotY: rand() * 360 }, 0.8);
      if (r2) deco.push(r2);
    }

    return { root: root, colliders: colliders };
  };
})();
