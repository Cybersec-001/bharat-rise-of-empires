/* BHARAT art - light and air: the whole frame sat in one flat sepia value range */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('40-light', function () {
    const app = B.app;

    // the day cycle owns the sun every frame, so the art pass re-tunes it after each update
    const tune = function () {
      if (B.sun && B.sun.light) {
        // a harder key light: the sun does the shaping, the fill only lifts the shadows
        B.sun.light.intensity *= 1.22;
      }
      if (B.fill && B.fill.light) {
        B.fill.light.color = new pc.Color(0.52, 0.63, 0.86);
      }
      const fog = app.scene.fog;
      if (fog) {
        // less haze: the terrace and the tower were dissolving into the sky
        fog.density *= 0.62;
        fog.color = new pc.Color(fog.color.r * 0.99, fog.color.g * 0.96, fog.color.b * 0.90);
      }
      if (app.scene.skybox) app.scene.skyboxIntensity = Math.min(1.25, app.scene.skyboxIntensity * 1.06);
    };
    app.on('postupdate', tune);
    tune();

    if (B.post) {
      // bloom was lifting every pale stone face; keep it for the fire only
      B.post.bloom.threshold = 1.35;
      B.post.bloom.intensity = B.MOBILE ? 0.02 : 0.03;
      B.post.vignette.intensity = 0.26;
      B.post.updateOptions && B.post.updateOptions();
    }

    // cascaded shadow maps: the phone tier keeps one cascade, desktop gets three
    if (B.sun && B.sun.light) {
      B.sun.light.numCascades = 1;
      B.sun.light.shadowDistance = 62;
    }

    // the bonfire was a flat yellow cut-out
    const fire = B.mats.Fire;
    if (fire) {
      fire.diffuse = new pc.Color().fromString('#ff8a2a');
      fire.emissive = new pc.Color().fromString('#ff6a10');
      fire.emissiveIntensity = 1.7;
      fire.update();
    }
  });
})();
