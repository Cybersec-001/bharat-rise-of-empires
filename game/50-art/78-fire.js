/* BHARAT art - bonfire: the model's own flame quads lie flat on the cobbles (they read as
   orange paint), so they are hidden inside the bonfire subtree only and replaced with
   standing, billboarded gradient flames, embers and a warm light.
   Notes that cost a round to learn: a pc plane is horizontal (XZ), so each quad needs the
   -90 X tilt before it is yawed at the camera; and B.camEnt does not exist when art steps
   run, so the camera is looked up inside the per-frame billboard, never at step time. */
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
      const rnd = B.rng(77);
      for (let i = 0; i < 110; i++) {
        const t = i / 109;                       // 0 at the base, 1 at the tip
        const y = t * h * 0.96;   // canvas y runs down and the engine uploads it flipped, so the wide base goes at the canvas top
        const r = (1 - t) * w * 0.34 + 5;
        const x = w / 2 + (Math.sin(t * 8.3) * 0.55 + (rnd() - 0.5) * 0.7) * w * 0.12 * (1 - t * 0.8);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const heat = Math.max(0, 1 - t * 1.3);
        gr.addColorStop(0, 'rgba(255,' + Math.round(190 + 65 * heat) + ',' + Math.round(120 + 130 * heat) + ',' + (0.80 * (1 - t * 0.45)).toFixed(3) + ')');
        gr.addColorStop(0.45, 'rgba(255,' + Math.round(120 + 80 * heat) + ',40,' + (0.42 * (1 - t * 0.5)).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(140,40,0,0)');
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
    // the log pile itself. The Fire-material meshes live under it and are the flat quads.
    let anchor = null;
    B.walk(B.worldRoot, function (n) { if (!anchor && /^bonfire_lit$/i.test(n.name)) anchor = n; });
    if (!anchor) { console.warn('78-fire: no bonfire_lit found'); return; }
    const base = anchor.getPosition().clone();

    // hide the model's own flat flame quads, and only those: never the log pile
    let hidden = 0;
    B.walk(anchor, function (n) {
      if (!n.render) return;
      if (n.render.meshInstances.some(function (mi) { return mi.material === B.mats.Fire; })) {
        n.enabled = false; hidden++;
      }
    });
    if (B.artLog) B.artLog['78-old-flames'] = hidden;
    const fire = B.mats.Fire;
    if (fire) { fire.emissiveIntensity = 0.0; fire.update(); }

    const holder = new pc.Entity('bonfire-fx');
    holder.setPosition(base.x, base.y + 0.30, base.z);
    B.worldRoot.addChild(holder);

    const fTex = flameTex();
    const layers = [
      { w: 0.78, h: 1.15, o: 0.62, c: '#ff7a18', z: 0.00 },
      { w: 0.54, h: 0.88, o: 0.58, c: '#ffb43c', z: 0.06 },
      { w: 0.30, h: 0.56, o: 0.60, c: '#fff2c8', z: 0.12 }
    ];
    const flames = [];
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const mat = addMat(fTex, L.c, L.o, true);
      const quad = new pc.Entity('flame' + i);
      quad.addComponent('render', { type: 'plane', material: mat, castShadows: false, receiveShadows: false });
      // a pc plane is authored in XZ with +Y as its normal: the flame's HEIGHT is the local Z,
      // and a Y scale on this mesh does nothing (that is why the first cards came out squat)
      quad.setLocalScale(L.w, 1, L.h);
      quad.setLocalPosition(0, L.h * 0.5 - 0.10, L.z);
      // a pc 'plane' is authored flat in XZ facing +Y, so it must be stood up once, here:
      // the per-frame billboard alone never got applied and the flames stayed on the ground
      quad.setLocalEulerAngles(-90, 0, 0);
      holder.addChild(quad);
      flames.push({ e: quad, base: L.h, ph: i * 2.1 });
    }
    // a second, crossed flame plane set: two planes at right angles give the fire volume
    // from any camera angle instead of a card that vanishes edge-on
    for (let i = 0; i < 2; i++) {
      const L = layers[i];
      const mat = addMat(fTex, L.c, L.o * 0.75, true);
      const quad = new pc.Entity('flameX' + i);
      quad.addComponent('render', { type: 'plane', material: mat, castShadows: false, receiveShadows: false });
      quad.setLocalScale(L.w * 0.85, 1, L.h * 0.92);
      quad.setLocalPosition(0, L.h * 0.46 - 0.10, 0);
      quad.setLocalEulerAngles(-90, 90, 0);
      holder.addChild(quad);
      flames.push({ e: quad, base: L.h * 0.92, ph: 1.3 + i * 2.7, crossed: true });
    }

    // soft glow: kept off, at this distance it read as a red bar across the frame
    const glowMat = addMat(glowTex(), '#ff9a3c', 0.22, true);
    const glow = new pc.Entity('fire-glow');
    glow.addComponent('render', { type: 'plane', material: glowMat, castShadows: false, receiveShadows: false });
    glow.setLocalScale(2.4, 2.4, 1);
    glow.setLocalPosition(0, 0.75, -0.1);
    glow.enabled = false;
    holder.addChild(glow);

    // embers
    const eTex = emberTex();
    const eMat = addMat(eTex, '#ffb060', 0.9, true);
    const rand = B.rng(4242);
    const embers = [];
    const n = B.MOBILE ? 10 : 16;
    for (let i = 0; i < n; i++) {
      const e = new pc.Entity('ember' + i);
      e.addComponent('render', { type: 'plane', material: eMat, castShadows: false, receiveShadows: false });
      const s = 0.05 + rand() * 0.06;
      e.setLocalScale(s, s, 1);
      holder.addChild(e);
      embers.push({ e: e, t: rand(), sp: 0.35 + rand() * 0.45, r: 0.22 + rand() * 0.5,
        a: rand() * Math.PI * 2, sw: 0.6 + rand() * 1.4, s0: s });
    }

    // measured in this engine build: pc 'plane' is already authored upright in XY facing +Z,
    // so a -90 X tilt lays it flat on the cobbles (that was the orange paint). Yaw only.
    const tilt = new pc.Quat();
    const faceCam = function (e) {
      const camNow = B.camEnt;      // per frame: it does not exist yet when art steps run
      if (!camNow) return;
      const a = e.getPosition(), c = camNow.getPosition();
      const q = new pc.Quat().setFromEulerAngles(0, Math.atan2(c.x - a.x, c.z - a.z) * 180 / Math.PI, 0);
      q.mul(tilt);
      e.setRotation(q);
    };
    const tick = function (dt) {
      const t = performance.now() * 0.001;
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        const flick = 0.90 + 0.10 * Math.sin(t * (6.1 + i * 1.3) + f.ph) + 0.05 * Math.sin(t * 17.3 + f.ph);
        const ls = f.e.getLocalScale();
        f.e.setLocalScale(ls.x, ls.y, f.base * flick);
      }
      for (let i = 0; i < embers.length; i++) {
        const em = embers[i];
        em.t += (dt || 0.016) * em.sp;
        if (em.t > 1) { em.t -= 1; em.a = rand() * Math.PI * 2; }
        const h = 0.20 + em.t * 2.4;
        const rr = em.r * (0.4 + em.t * 1.4);
        em.e.setLocalPosition(Math.cos(em.a + em.t * em.sw) * rr, h, Math.sin(em.a + em.t * em.sw) * rr * 0.6);
        const sc = em.s0 * (1 - em.t * 0.5);
        em.e.setLocalScale(sc, sc, 1);
        faceCam(em.e);
      }
      faceCam(glow);
    };
    app.on('update', tick);   // 'postupdate' never fires in this build

    // a real warm light so the flame colours the ground instead of only sitting on it
    const lamp = new pc.Entity('fire-light');
    lamp.addComponent('light', {
      type: 'omni', color: new pc.Color(1.0, 0.52, 0.20), intensity: 0.75,
      range: 6.5, castShadows: false
    });
    lamp.setLocalPosition(0, 1.1, 0);
    holder.addChild(lamp);
    app.on('update', function () {
      const t = performance.now() * 0.001;
      lamp.light.intensity = 0.68 + 0.16 * Math.sin(t * 7.3) + 0.07 * Math.sin(t * 13.1);
    });
  });
})();
