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
