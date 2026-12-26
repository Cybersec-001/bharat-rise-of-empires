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

    // trees: the pack lays them on an even ring in strict rotation of three kinds. Regroup them
    // into a few uneven clumps with varied height and canopy width, so the treeline stops reading
    // as a fence of identical trees.
    const trees = [];
    B.walk(B.worldRoot, function (e) { if (/^tree[0-9]+$/i.test(e.name)) trees.push(e); });
    if (trees.length) {
      const rnd = B.rng(20260101);
      const clumps = [{ a: 0.35, r: 23 }, { a: 1.55, r: 31 }, { a: 2.75, r: 26 }, { a: 4.35, r: 34 }];
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        const c = clumps[i % clumps.length];
        const a = c.a + (rnd() - 0.5) * 0.70;
        const r = c.r + (rnd() - 0.5) * 7;
        t.setPosition(Math.cos(a) * r, 0, Math.sin(a) * r);
        const sc = t.getLocalScale();
        t.setLocalScale(sc.x * (0.80 + rnd() * 0.55), sc.y * (0.78 + rnd() * 0.80), sc.z * (0.80 + rnd() * 0.55));
        t.setLocalEulerAngles(0, rnd() * 360, 0);
      }
      if (B.artLog) B.artLog['55-trees'] = trees.length;
    }
  });
})();
