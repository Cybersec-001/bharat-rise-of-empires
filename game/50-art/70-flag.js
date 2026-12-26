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
