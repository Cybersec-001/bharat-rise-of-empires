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
    decal2.name = 'moss-terrace';   // its own name: it is a second, smaller pass, not a duplicate
    decal2.setLocalScale(9.0, 9.0, 1);
    decal2.setLocalPosition(0, 0.04, -3.4);
    decal2.rotateLocal(0, 37, 0);
    plaza.addChild(decal2);
  });
})();
