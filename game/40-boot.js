/* BHARAT - boot: load everything, build the village, start the loop */
'use strict';
(function () {
  const B = window.B, app = B.app, el = B.el;
  if (!app) return;

  function setProgress(p) {
    const v = Math.max(0, Math.min(1, p));
    if (el.bar) el.bar.style.width = Math.round(v * 100) + '%';
    if (el.pct) el.pct.textContent = Math.round(v * 100) + '%';
  }

  (async function boot() {
    try {
      setProgress(0.03);
      await B.loadAll(setProgress);
      setProgress(0.93);
      B.buildMaterials();
      await B.buildSky();
      B.buildLights();
      B.buildWorld();
      B.buildActors();
      B.buildPost(B.camEnt);
      B.updateHud();
      setProgress(1);
      el.loading.classList.add('hide');
      app.on('update', (dt) => B.tick(dt));

      B.stats = function () {
        const s = app.stats || {};
        const dc = s.drawCalls, tr = s.triangles;
        return {
          drawCalls: dc ? (dc.total !== undefined ? dc.total : dc) : null,
          triangles: tr ? (tr.total !== undefined ? tr.total : tr) : null,
          fps: B.perf.fps,
          qualityLevel: B.perf.level,
          mobile: B.MOBILE,
          post: !!B.post,
          ssao: B.post ? B.post.ssao.enabled : false,
          bloom: B.post ? B.post.bloom.enabled : false,
          pixelRatio: app.graphicsDevice.maxPixelRatio
        };
      };
      window.__BHARAT = {
        app: app, pc: B.pc, G: B.G, player: B.player, enemies: B.enemies, cam: B.cam,
        hero: B.hero, doAttack: B.doAttack, startGame: B.startGame, resetGame: B.resetGame,
        stats: B.stats, play: B.play, B: B
      };
      setTimeout(() => B.repairTextures(0), 1500);
      if (B.PARAMS.get('auto') === '1') setTimeout(B.startGame, 250);
      console.log('BHARAT ready', JSON.stringify(B.stats()));
    } catch (e) {
      console.error('boot failed', e);
      B.fail('The village could not be loaded: ' + (e && e.message ? e.message : 'unknown error'));
    }
  })();
})();
