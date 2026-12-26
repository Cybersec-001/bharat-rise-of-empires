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
