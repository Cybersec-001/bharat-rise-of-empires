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
          // ray-picked the speckles: every speckle pixel hits the plaza mesh itself, not a decal. The
          // normal map at bumpiness 1.15 tilts facets into the sun at grazing angles and those facets
          // blow out to white; at 0.1 the field is gone and the cobble relief still reads.
          if (set.normal) { m.normalMap = set.normal; m.normalMapTiling = new pc.Vec2(11, 11); m.bumpiness = 0.1; }
          if (set.gloss) { m.glossMap = set.gloss; m.glossMapTiling = new pc.Vec2(11, 11); m.glossInvert = true; }
          B.artPOM(m, set, 0.45);
        }
        // the white speckle field across the square was specular fireflies: a metalness workflow
        // with metalness 0 has almost no specular lobe, which is what kills them
        m.useMetalness = true;
        m.metalness = 0.0;
        m.glossMap = null;
        matte(m, 0.02);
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
