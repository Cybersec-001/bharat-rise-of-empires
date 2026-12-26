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

      // the two original roof planes stop short of each other and leave an open V at the ridge;
      // lay a matching pair of thatch boards that actually meet on the ridge line (z -4.5, y 1.67)
      for (const sgn of [-1, 1]) {
        const pl = new pc.Entity('well_roof_plane');
        pl.addComponent('model', { type: 'box' });
        pl.model.material = thatch;
        pl.setLocalPosition(0, 1.861, sgn * 0.259);
        pl.setLocalEulerAngles(sgn * 44.3, 0, 0);
        pl.setLocalScale(2.05, 0.076, 0.76);
        well.addChild(pl);
      }
    // a thatch ridge along the top: a deep cap board so the two planes meet, not a thin bar above a gap
    if (roofMesh) {
      const cap = new pc.Entity('well_ridge_cap');
      cap.addComponent('model', { type: 'box' });
      cap.model.material = thatch;
      cap.setLocalPosition(0, 2.05, 0);
      cap.setLocalScale(2.10, 0.33, 0.56);
      well.addChild(cap);
      // a slim batten along the very top of the cap, so the ridge has an edge
      const batten = new pc.Entity('well_ridge_batten');
      batten.addComponent('model', { type: 'box' });
      batten.model.material = wood;
      batten.setLocalPosition(0, 2.23, 0);
      batten.setLocalScale(2.16, 0.08, 0.15);
      well.addChild(batten);
      // a straw skirt hanging off the eaves
      for (const s of [-1, 1]) {
        const skirt = new pc.Entity('well_eave');
        skirt.addComponent('model', { type: 'box' });
        skirt.model.material = thatch;
        skirt.setLocalPosition(0, 1.55, s * 0.50);
        skirt.setLocalScale(2.0, 0.14, 0.06);
        well.addChild(skirt);
      }
      // braces from the post heads down onto the stone rim, so nothing stops in mid air
      for (const sgn of [-1, 1]) {
        const br = new pc.Entity('well_brace');
        br.addComponent('model', { type: 'box' });
        br.model.material = wood;
        br.setLocalPosition(sgn * 0.78, 1.475, 0);
        br.setLocalEulerAngles(0, 0, sgn * 28.4);
        br.setLocalScale(0.10, 0.99, 0.10);
        well.addChild(br);
      }
    }
  });
})();
