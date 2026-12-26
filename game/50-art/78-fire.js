/* KNOWN BUG (not deployed - this step is NOT in the bundled game/50-art.js):
   the FX anchor below picks the Fire-material entity, which is a brazier, not the log pile;
   the visible bonfire is `bonfire_lit`. Hiding the model's own flat flame quads without moving
   the anchor here leaves the frame with no fire at all, so this step was pulled from the bundle.
   To finish it: anchor on `bonfire_lit`, keep the -90 X tilt (a pc plane is horizontal, not
   upright), and resolve B.camEnt inside faceCam each frame - it does not exist when art steps run. */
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
    // anchor on the bonfire itself: the Fire-material entity is a brazier, not the log pile
    let anchor = null;
    B.walk(B.worldRoot, function (n) { if (!anchor && /^bonfire_lit$/i.test(n.name)) anchor = n; });
    const p = (anchor || fireEnt).getPosition().clone();
    if (B.artLog) B.artLog['78-anchor'] = anchor ? 'bonfire_lit' : 'fire-mat';

    // the old flat polygon was a red-hot bar across the frame: it goes, the FX replace it
    fireEnt.enabled = false;
    // and the model's own flame quads lie flat on the cobbles, so they go too
    let oldFlames = 0;
    B.walk(B.worldRoot, function (n) {
      if (!n.render || !n.enabled) return;
      if (n === fireEnt || n === holder) return;
      const isFireMat = n.render.meshInstances.some(function (mi) { return mi.material === B.mats.Fire; });
      if (isFireMat || /^(flame|bonfire_lit|Bonfire_Lit|bonfirelight)$/i.test(n.name)) { n.enabled = false; oldFlames++; }
    });
    if (B.artLog) B.artLog['78-old-flames'] = oldFlames;
    const fire = B.mats.Fire;
    if (fire) { fire.emissiveIntensity = 0.0; fire.update(); }

    const holder = new pc.Entity('bonfire-fx');
    holder.setPosition(p);
    B.worldRoot.addChild(holder);

    const fTex = flameTex();
    const layers = [
      { w: 1.55, h: 3.10, o: 0.95, c: '#ff7a18', z: 0.00 },
      { w: 1.05, h: 2.30, o: 0.90, c: '#ffb43c', z: 0.10 },
      { w: 0.62, h: 1.45, o: 0.95, c: '#fff2c8', z: 0.20 }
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
    const embersOn = true;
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
    // a pc plane lies flat (XZ, facing +Y): tilt it upright first, then yaw it at the camera.
    // Without the tilt the flames painted the cobbles instead of standing on them.
    const tilt = new pc.Quat().setFromEulerAngles(-90, 0, 0);   // pc planes are horizontal (XZ): stand them up
    const faceCam = function (e) {
      const camNow = B.camEnt;      // resolved per frame: B.camEnt does not exist yet when this step runs
      if (!camNow) return;
      const a = e.getPosition(), c = camNow.getPosition();
      const q = new pc.Quat().setFromEulerAngles(0, Math.atan2(c.x - a.x, c.z - a.z) * 180 / Math.PI, 0);
      q.mul(tilt);
      e.setRotation(q);
      return;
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
