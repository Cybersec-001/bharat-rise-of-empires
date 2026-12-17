/* BHARAT - game: input, camera, combat, quest, adaptive quality */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;
  const MODEL_YAW = 180;        // the knight rig faces -Z; the game faces +Z
  const DEG = 57.2958;

  const G = B.G = {
    running: false, over: false, questDone: false, kills: 0, need: 3,
    bannerTimer: 0, firstAggro: false
  };
  const player = B.player = {
    x: 0, z: 9, yaw: Math.PI, hp: 100, maxHp: 100,
    atkTime: 0, atkDur: 0.62, hitApplied: false, dead: false, hurtT: 0,
    invuln: 0, speed: 5.2, phase: 0, moving: false, running: false
  };
  const cam = B.cam = { yaw: 0, pitch: B.MOBILE ? 0.38 : 0.34, dist: B.MOBILE ? 9.6 : 8.6 };
  let hero = null, enemies = [], particles = null;
  const barPos = new pc.Vec3();

  /* ---------------------------------------------------------- camera */
  const camEnt = new pc.Entity('camera');
  camEnt.addComponent('camera', {
    clearColor: new pc.Color().fromString('#e0bd97'),
    farClip: 320, nearClip: 0.15, fov: 56
  });
  app.root.addChild(camEnt);
  B.camEnt = camEnt;

  const camTarget = new pc.Vec3(0, 1.5, 9);
  const camWant = new pc.Vec3();
  const camShake = { t: 0, mag: 0 };

  function updateCamera(dt) {
    const k = Math.min(1, dt * 7);
    camTarget.x += (player.x - camTarget.x) * k;
    camTarget.z += (player.z - camTarget.z) * k;
    camTarget.y += (1.55 - camTarget.y) * k;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    camWant.set(
      camTarget.x + Math.sin(cam.yaw) * cp * cam.dist,
      Math.max(1.0, camTarget.y + sp * cam.dist),
      camTarget.z + Math.cos(cam.yaw) * cp * cam.dist
    );
    const p = camEnt.getPosition();
    const s = Math.min(1, dt * 8);
    camEnt.setPosition(p.x + (camWant.x - p.x) * s, p.y + (camWant.y - p.y) * s, p.z + (camWant.z - p.z) * s);
    if (camShake.t > 0) {
      camShake.t -= dt;
      const m = camShake.mag * Math.max(0, camShake.t);
      camEnt.translateLocal((Math.random() - 0.5) * m, (Math.random() - 0.5) * m, 0);
    }
    camEnt.lookAt(camTarget);
  }

  /* ---------------------------------------------------------- input */
  const keys = new Set();
  const touchMove = { x: 0, y: 0 };
  const drag = { active: false, id: null, x: 0, y: 0, moved: 0, t: 0 };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space') doAttack();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  el.canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    drag.active = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
    drag.moved = 0; drag.t = performance.now();
    try { el.canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  el.canvas.addEventListener('pointermove', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw -= dx * 0.005;
    cam.pitch = Math.min(1.05, Math.max(0.05, cam.pitch + dy * 0.004));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  el.canvas.addEventListener('pointerup', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    if (drag.moved < 8 && performance.now() - drag.t < 300) doAttack();
  });
  el.canvas.addEventListener('pointercancel', () => { drag.active = false; });
  el.canvas.addEventListener('wheel', (e) => {
    cam.dist = Math.min(13, Math.max(4.5, cam.dist + Math.sign(e.deltaY) * 0.7));
  }, { passive: true });

  const lookTouch = { id: null, x: 0, y: 0 };
  el.canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45) continue;
      if (lookTouch.id === null) { lookTouch.id = t.identifier; lookTouch.x = t.clientX; lookTouch.y = t.clientY; }
    }
  }, { passive: true });
  el.canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== lookTouch.id) continue;
      cam.yaw -= (t.clientX - lookTouch.x) * 0.006;
      cam.pitch = Math.min(1.05, Math.max(0.05, cam.pitch + (t.clientY - lookTouch.y) * 0.005));
      lookTouch.x = t.clientX; lookTouch.y = t.clientY;
    }
  }, { passive: true });
  const endLook = (e) => {
    for (const t of e.changedTouches) if (t.identifier === lookTouch.id) lookTouch.id = null;
  };
  el.canvas.addEventListener('touchend', endLook, { passive: true });
  el.canvas.addEventListener('touchcancel', endLook, { passive: true });

  const joy = { id: null, baseX: 0, baseY: 0 };
  function joyStart(e) {
    const r = el.joy.getBoundingClientRect();
    joy.id = e.pointerId;
    joy.baseX = r.left + r.width / 2;
    joy.baseY = r.top + r.height / 2;
    try { el.joy.setPointerCapture(e.pointerId); } catch (_) {}
    joyMove(e);
    e.preventDefault();
  }
  function joyMove(e) {
    if (joy.id !== e.pointerId) return;
    const dx = e.clientX - joy.baseX, dy = e.clientY - joy.baseY;
    const max = 52, len = Math.hypot(dx, dy) || 1, clamped = Math.min(len, max);
    const nx = (dx / len) * clamped, ny = (dy / len) * clamped;
    el.knob.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
    touchMove.x = nx / max;
    touchMove.y = -ny / max;
    e.preventDefault();
  }
  function joyEnd(e) {
    if (joy.id !== e.pointerId) return;
    joy.id = null; touchMove.x = 0; touchMove.y = 0;
    el.knob.style.transform = 'translate(0,0)';
  }
  el.joy.addEventListener('pointerdown', joyStart);
  el.joy.addEventListener('pointermove', joyMove);
  el.joy.addEventListener('pointerup', joyEnd);
  el.joy.addEventListener('pointercancel', joyEnd);
  el.atk.addEventListener('pointerdown', (e) => { e.preventDefault(); el.atk.classList.add('down'); doAttack(); });
  el.atk.addEventListener('pointerup', () => el.atk.classList.remove('down'));
  el.atk.addEventListener('pointercancel', () => el.atk.classList.remove('down'));

  /* ---------------------------------------------------------- HUD */
  function showBanner(html, gold, ms) {
    el.banner.innerHTML = html;
    el.banner.classList.toggle('gold', !!gold);
    el.banner.classList.add('show');
    clearTimeout(G.bannerTimer);
    G.bannerTimer = setTimeout(() => el.banner.classList.remove('show'), ms || 2600);
  }
  B.showBanner = showBanner;
  function updateHud() {
    el.questCount.textContent = G.questDone ? 'Quest complete' : 'Raiders defeated ' + G.kills + ' / ' + G.need;
    el.hpfill.style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
  }
  B.updateHud = updateHud;

  /* ---------------------------------------------------------- audio */
  let actx = null, master = null;
  function initAudio() {
    if (actx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = 0.4;
    master.connect(actx.destination);
  }
  function tone(freq, dur, type, gain, slide) {
    if (!actx) return;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, actx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), actx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.16, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, actx.currentTime + dur);
    o.connect(g).connect(master);
    o.start(); o.stop(actx.currentTime + dur + 0.02);
  }
  function noiseBurst(dur, freq, q, gain) {
    if (!actx) return;
    const len = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = actx.createBufferSource(); src.buffer = buf;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = actx.createGain(); g.gain.value = gain;
    src.connect(bp).connect(g).connect(master);
    src.start();
  }
  const sfx = B.sfx = {
    swing: () => noiseBurst(0.16, 1900, 1.1, 0.2),
    hit: () => { tone(150, 0.12, 'square', 0.15, 60); noiseBurst(0.1, 900, 0.9, 0.22); },
    hurt: () => tone(220, 0.18, 'sawtooth', 0.13, 90),
    die: () => { tone(300, 0.35, 'triangle', 0.15, 70); noiseBurst(0.25, 500, 0.7, 0.16); },
    quest: () => { tone(523, 0.35, 'sine', 0.15); setTimeout(() => tone(784, 0.5, 'sine', 0.13), 180); setTimeout(() => tone(1046, 0.7, 'sine', 0.1), 360); },
    start: () => tone(392, 0.5, 'sine', 0.11, 523)
  };

  /* ---------------------------------------------------------- collision */
  function collide(px, pz, radius) {
    radius = radius || 0.45;
    let x = px, z = pz;
    const cs = B.colliders || [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (!c.r) continue;
      const dx = x - c.x, dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 0.0001) {
        x = c.x + (dx / d) * min;
        z = c.z + (dz / d) * min;
      }
    }
    const r = Math.hypot(x, z);
    if (r > 31) { x *= 31 / r; z *= 31 / r; }
    return { x: x, z: z };
  }

  /* ---------------------------------------------------------- combat */
  function doAttack() {
    if (!G.running || G.over || player.dead || player.atkTime > 0) return;
    player.atkTime = player.atkDur;
    player.hitApplied = false;
    if (hero) B.play(hero, 'attack', 0.06);
    sfx.swing();
  }
  B.doAttack = doAttack;

  function applySwordHit() {
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    let landed = false;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - player.x, dz = e.z - player.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist > 3.2) continue;
      if ((dx / dist) * fx + (dz / dist) * fz < 0.12) continue;
      landed = true;
      damageEnemy(e, 34, dx / dist, dz / dist);
    }
    if (landed) { sfx.hit(); camShake.t = 0.18; camShake.mag = 0.09; }
  }

  function damageEnemy(e, dmg, nx, nz) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hurtT = 0.18;
    e.x += nx * 0.5; e.z += nz * 0.5;
    e.aggro = true;
    particles.burst(new pc.Vec3(e.x, 1.25, e.z), '#b8301f', 7, 3.2, 0.09);
    if (e.hp <= 0) killEnemy(e);
    updateHud();
  }

  function killEnemy(e) {
    e.dead = true; e.deadT = 0; e.hp = 0;
    e.bar.enabled = false;
    B.play(e.actor, 'death', 0.12);
    particles.burst(new pc.Vec3(e.x, 1.0, e.z), '#6b4a2c', 10, 4.2, 0.12);
    sfx.die();
    G.kills++;
    updateHud();
    if (G.kills >= G.need && !G.questDone) completeQuest();
  }

  function completeQuest() {
    G.questDone = true;
    el.quest.classList.add('done');
    el.questTitle.textContent = 'Devgarh is safe';
    el.questObj.textContent = 'The last raider is down. The well is quiet again, and the temple bells ring over Devgarh.';
    updateHud();
    sfx.quest();
    showBanner('Quest complete<small>Devgarh is safe. The prototype ends here.</small>', true, 5200);
  }

  function hurtPlayer(dmg) {
    if (player.dead || G.over || player.invuln > 0) return;
    player.invuln = 0.5;
    player.hp -= dmg;
    player.hurtT = 0.26;
    el.flash.classList.add('hit');
    setTimeout(() => el.flash.classList.remove('hit'), 90);
    sfx.hurt();
    camShake.t = 0.22; camShake.mag = 0.12;
    updateHud();
    if (player.hp <= 0) {
      player.hp = 0;
      player.dead = true;
      G.over = true;
      if (hero) B.play(hero, 'death', 0.1);
      el.dead.classList.remove('hide');
    }
  }

  /* ---------------------------------------------------------- actors */
  const HERO_TINT = { Armor: '#a8adb4', Boots: '#3a2416', Skin: '#a9714a' };
  const RAIDER_TINT = { Armor: '#6d5546', Boots: '#2a1a10', Skin: '#8f5f3c' };
  const SPAWNS = [
    { x: -13, z: -11, yaw: 30 },
    { x: 14, z: -4, yaw: -70 },
    { x: 2, z: -19, yaw: 140 }
  ];

  B.buildActors = function () {
    particles = B.particles = new B.Particles();
    hero = B.hero = B.makeActor({ height: 1.8, tint: HERO_TINT, weapon: 'sword', weaponLength: 1.15 });
    B.spawnEnemies();
  };

  B.spawnEnemies = function () {
    enemies.forEach((e) => { e.root.destroy(); if (e.bar) e.bar.destroy(); });
    enemies = B.enemies = SPAWNS.map((s, i) => {
      const actor = B.makeActor({ height: 1.78, tint: RAIDER_TINT, weapon: 'axe', weaponLength: 1.05 });
      actor.root.setPosition(s.x, 0, s.z);
      actor.root.setEulerAngles(0, s.yaw + MODEL_YAW, 0);
      const bar = B.makeHealthBar(1.25);
      app.root.addChild(bar);
      return {
        id: i, actor: actor, root: actor.root, bar: bar,
        x: s.x, z: s.z, yaw: s.yaw, hp: 100, maxHp: 100,
        dead: false, deadT: 0, atkCd: 0.9 + i * 0.5, windup: 0,
        aggro: false, phase: Math.random() * 6, hurtT: 0
      };
    });
  };

  /* ---------------------------------------------------------- update */
  function updatePlayer(dt) {
    let ix = 0, iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (Math.abs(touchMove.x) > 0.05 || Math.abs(touchMove.y) > 0.05) { ix += touchMove.x; iy += touchMove.y; }
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    const fwdX = -Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
    const rightX = -fwdZ, rightZ = fwdX;
    const mx = fwdX * iy + rightX * ix;
    const mz = fwdZ * iy + rightZ * ix;
    const moving = Math.hypot(mx, mz) > 0.06;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = player.speed * (sprint ? 1.5 : 1);

    if (moving) {
      const len = Math.hypot(mx, mz);
      const nx = mx / len, nz = mz / len;
      const solved = collide(player.x + nx * speed * dt, player.z + nz * speed * dt);
      player.x = solved.x; player.z = solved.z;
      const targetYaw = Math.atan2(nx, nz);
      let d = targetYaw - player.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      player.yaw += d * Math.min(1, dt * 14);
    }
    player.moving = moving;
    player.running = sprint && moving;

    if (player.invuln > 0) player.invuln -= dt;
    if (player.hurtT > 0) player.hurtT -= dt;

    if (player.atkTime > 0) {
      player.atkTime -= dt;
      const t = 1 - Math.max(0, player.atkTime) / player.atkDur;
      if (!player.hitApplied && t > 0.4) { player.hitApplied = true; applySwordHit(); }
      if (player.atkTime <= 0) player.atkTime = 0;
    } else {
      B.play(hero, moving ? (sprint ? 'run' : 'walk') : 'idle', 0.16);
    }

    // footstep dust
    if (moving) {
      player.phase += dt * (sprint ? 10 : 7);
      if (player.phase > 1) {
        player.phase = 0;
        particles.burst(new pc.Vec3(player.x, 0.08, player.z), '#c9ad86', 2, 0.9, 0.07);
      }
    }

    hero.root.setPosition(player.x, 0, player.z);
    hero.root.setEulerAngles(0, player.yaw * DEG + MODEL_YAW, 0);
    hero.root.enabled = true;
  }

  function updateEnemies(dt) {
    const camP = camEnt.getPosition();
    for (const e of enemies) {
      if (e.dead) {
        e.deadT += dt;
        if (e.deadT > 2.2) e.root.enabled = false;
        continue;
      }
      const dx = player.x - e.x, dz = player.z - e.z;
      const dist = Math.hypot(dx, dz);

      if (!e.aggro && dist < 20 && G.running) {
        e.aggro = true;
        if (!G.firstAggro) {
          G.firstAggro = true;
          showBanner('Raiders in Devgarh<small>Strike them down</small>', false, 2400);
        }
      }
      if (e.hurtT > 0) e.hurtT -= dt;

      if (e.aggro && !player.dead) {
        const speed = 3.1;
        if (dist > 1.9) {
          const nx = dx / (dist || 1), nz = dz / (dist || 1);
          const solved = collide(e.x + nx * speed * dt, e.z + nz * speed * dt, 0.42);
          e.x = solved.x; e.z = solved.z;
        }
        const ty = Math.atan2(dx, dz);
        let d = ty - e.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        e.yaw += d * Math.min(1, dt * 9);

        e.atkCd -= dt;
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            if (dist < 2.5 && !player.dead) hurtPlayer(9);
          }
        } else if (e.atkCd <= 0 && dist < 2.3) {
          e.windup = 0.5;
          e.atkCd = 1.9;
          B.play(e.actor, 'attack', 0.08);
        } else if (dist > 1.9) {
          B.play(e.actor, 'walk', 0.2);
        } else {
          B.play(e.actor, 'idle', 0.2);
        }
      } else {
        B.play(e.actor, 'idle', 0.3);
      }

      e.root.setPosition(e.x, 0, e.z);
      e.root.setEulerAngles(0, e.yaw * DEG + MODEL_YAW, 0);

      const frac = Math.max(0, e.hp / e.maxHp);
      barPos.set(e.x, 2.35, e.z);
      e.bar.setPosition(barPos);
      e.bar.setRotation(camEnt.getRotation());
      e.bar.fill.setLocalScale(e.bar.barWidth * frac, 0.065, 0.03);
      e.bar.fill.setLocalPosition(-(e.bar.barWidth * (1 - frac)) / 2, 0, 0.012);
      e.bar.fillMat.diffuse = frac > 0.5 ? new pc.Color().fromString('#d8452a') : new pc.Color().fromString('#e8a020');
      e.bar.fillMat.update();
    }
    void camP;
  }

  /* ---------------------------------------------------------- quality */
  const perf = B.perf = { fps: 0, frames: 0, acc: 0, level: 0, samples: 0 };
  function adapt(dt) {
    perf.acc += dt; perf.frames++;
    if (perf.frames >= 45) {
      perf.fps = Math.round(perf.frames / perf.acc);
      perf.samples++;
      if (perf.fps < 42 && perf.level < 3) {
        perf.level++;
        if (perf.level === 1 && B.post) B.post.ssao.enabled = false;
        else if (perf.level === 2) app.graphicsDevice.maxPixelRatio = Math.min(app.graphicsDevice.maxPixelRatio, 1.0);
        else if (perf.level === 3 && B.post) B.post.bloom.enabled = false;
      }
      perf.frames = 0; perf.acc = 0;
    }
  }

  /* ---------------------------------------------------------- lifecycle */
  B.startGame = function () {
    initAudio();
    sfx.start();
    el.title.classList.add('hide');
    el.dead.classList.add('hide');
    el.hud.classList.add('on');
    G.running = true; G.over = false; player.dead = false;
    setTimeout(() => showBanner('Defend Devgarh<small>Three raiders at the village edge</small>', false, 2800), 500);
  };

  B.resetGame = function () {
    player.x = 0; player.z = 9; player.yaw = Math.PI;
    player.hp = player.maxHp; player.dead = false; player.atkTime = 0; player.invuln = 0;
    G.kills = 0; G.questDone = false; G.over = false; G.firstAggro = false;
    el.quest.classList.remove('done');
    el.questTitle.textContent = 'Drive the raiders out of Devgarh';
    el.questObj.textContent = 'The village well is quiet. Three raiders prowl the edge of Devgarh. Strike them down and the village is safe.';
    B.spawnEnemies();
    if (hero) { hero.root.enabled = true; B.play(hero, 'idle', 0); }
    updateHud();
  };

  el.startBtn.addEventListener('click', B.startGame);
  el.againBtn.addEventListener('click', () => { B.resetGame(); B.startGame(); });

  const DT_MAX = B.PARAMS.get('test') === '1' ? 0.2 : 0.05;

  B.tick = function (rawDt) {
    const dt = Math.min(DT_MAX, rawDt);
    if (G.running && !G.over) {
      updatePlayer(dt);
      updateEnemies(dt);
    } else if (!G.over) {
      if (hero) {
        hero.root.setPosition(player.x, 0, player.z);
        hero.root.setEulerAngles(0, player.yaw * DEG + MODEL_YAW, 0);
      }
    }
    if (particles) particles.update(dt);
    if (B.flag) {
      B.flag.setLocalScale(1.7 + Math.sin(performance.now() * 0.004) * 0.12, 1.15, 0.05);
    }
    if (B.sun) B.sun.setPosition(player.x, 26, player.z);
    updateCamera(dt);
    adapt(dt);
  };
})();
