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
      B.initQuests();
      B.buildPost(B.camEnt);
      B.updateHud();
      if (B.buildContent) B.buildContent();
      if (B.buildProgress) B.buildProgress();
      if (B.buildDayNight) B.buildDayNight();
      // per-asset art pass: each step runs on its own, one failure does not stop the rest
      if (B.applyArt) B.applyArt();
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
        hero: B.hero, doAttack: B.doAttack, doJump: B.doJump, doRoll: B.doRoll,
        setBlock: B.setBlock, toggleLock: B.toggleLock, interact: B.interact,
        startGame: B.startGame, resetGame: B.resetGame, saveNow: B.saveNow,
        readSave: B.readSave, clearSave: B.clearSave, quests: () => B.G.quests,
        stats: B.stats, play: B.play, project: B.project, sim: B.sim, damageEnemy: B.damageEnemy, hurtPlayer: B.hurtPlayer, B: B
      };
      setTimeout(() => B.repairTextures(0), 1500);
      // prepared-shot mode (?shot=...): fixed camera, fixed sun, for round-by-round art review
      if (B.initShots) B.initShots();
      // a saved run turns the title button into Continue, with New game beside it
      const saved = B.readSave();
      if (saved && el.startBtn) {
        el.startBtn.textContent = 'Continue';
        if (el.newBtn) el.newBtn.style.display = '';
        if (el.foot) el.foot.textContent = 'Saved run \u00b7 Devgarh';
      }
      if (B.PARAMS.get('fresh') === '1') B.clearSave();
      if (B.PARAMS.get('auto') === '1') {
        setTimeout(() => B.startGame(!!B.readSave()), 250);
      }
      console.log('BHARAT ready', JSON.stringify(B.stats()));
    } catch (e) {
      console.error('boot failed', e);
      B.fail('The village could not be loaded: ' + (e && e.message ? e.message : 'unknown error'));
    }
  })();
})();
