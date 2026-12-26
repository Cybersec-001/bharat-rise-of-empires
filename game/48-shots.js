/* BHARAT - prepared shots: four fixed camera angles, a fixed sun and a clean frame, for round-by-round art review */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;
  const P = B.PARAMS;
  const name = P.get('shot');
  if (!name) return;

  // one prepared shot each: where the hero stands, where the camera sits, what it looks at
  const SHOTS = {
    // the shrine pillars on the top terrace, close enough that a capital fills the frame
    pillars: { tod: 0.28, fov: 46, hero: { x: -2.9, z: -24.6, yaw: 0.2 }, cam: { x: -0.6, y: 6.0, z: -25.4 }, look: { x: 2.6, y: 6.1, z: -30.6 } },
    // the village well from a standing eye height, hero at the rim
    well: { tod: 0.30, fov: 48, hero: { x: 4.6, z: -3.0, yaw: -2.4 }, cam: { x: 2.9, y: 1.5, z: -1.3 }, look: { x: 0.3, y: 1.1, z: -4.7 } },
    // the hero's right hand on the sword hilt, front three-quarter
    // front three-quarter: the hero faces +z, so the camera sits in front of him at z>4.
    // The old camera sat behind his back, which is why four rounds never saw the sword.
    hero: { tod: 0.30, fov: 40, hero: { x: 0, z: 4, yaw: 3.35 }, cam: { x: 1.15, y: 1.42, z: 6.35 }, look: { x: 0.0, y: 1.02, z: 4.0 } },
    // the wide street from the south gate towards the temple
    street: { tod: 0.30, fov: 52, hero: { x: 0, z: 6.5, yaw: 3.14 }, cam: { x: 0, y: 2.6, z: 15.6 }, look: { x: 0.2, y: 1.7, z: -6.0 } }
  };
  const shot = SHOTS[name];
  if (!shot) {
    console.warn('unknown shot:', name);
    return;
  }

  window.__BHARAT_SHOT = { name: name, ready: false, frames: 0 };
  window.__BHARAT_SHOT_READY = false;

  function place() {
    // fixed sun: the day cycle is stopped so two rounds are lit identically
    if (B.prog) { B.prog.t = shot.tod; B.prog.speed = 0; }
    if (B.applyTime) B.applyTime();

    const pl = B.player;
    pl.x = shot.hero.x; pl.y = 0; pl.z = shot.hero.z; pl.yaw = shot.hero.yaw;
    pl.hp = pl.maxHp;
    B.G.running = false;
    B.G.over = false;

    // a fixed pose for the hero: idle, held at one moment
    if (B.hero) {
      try {
        B.play(B.hero, 'idle', 0);
        const layer = B.hero.anim.baseLayer;
        if (layer) {
          layer.play('idle');
          if (layer.pause) layer.pause();
        }
      } catch (e) { /* keep whatever pose the actor is in */ }
      B.hero.root.setPosition(pl.x, 0, pl.z);
      B.hero.root.setEulerAngles(0, pl.yaw * 57.2958 + 180, 0);
    }

    // the camera: an exact position and target, re-applied after every tick
    const camEnt = B.camEnt;
    camEnt.camera.fov = shot.fov;
    camEnt.camera.nearClip = 0.06;
    const pos = new pc.Vec3(shot.cam.x, shot.cam.y, shot.cam.z);
    const look = new pc.Vec3(shot.look.x, shot.look.y, shot.look.z);
    const applyCam = () => {
      camEnt.setPosition(pos);
      camEnt.lookAt(look);
    };
    applyCam();
    // 'postupdate' is the engine's own event name; it lands after the game's camera update
    app.on('postupdate', applyCam);
    app.on('update', applyCam);

    // clean frame: no title, no loading screen, no HUD unless asked
    el.title.classList.add('hide');
    el.loading.classList.add('hide');
    el.dead.classList.add('hide');
    if (P.get('hud') === '1') el.hud.classList.add('on');
    else el.hud.classList.remove('on');

    // pin the quality level so the software-rendered capture cannot degrade mid-shot
    const q = P.get('q');
    if (q !== null && B.applyQuality) {
      const want = parseInt(q, 10) || 0;
      const orig = B.applyQuality;
      B.applyQuality = function () { return orig(want); };
      orig(want);
    }

    // one full frame after the camera is set, the shot is ready to capture
    let n = 0;
    const tick = () => {
      n++;
      window.__BHARAT_SHOT.frames = n;
      if (n >= 3) { window.__BHARAT_SHOT.ready = true; window.__BHARAT_SHOT_READY = true; return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  B.initShots = function () {
    // wait for the first frame so the camera override lands after the game's own camera
    requestAnimationFrame(() => requestAnimationFrame(place));
  };
})();
