/* BHARAT - game: input, camera, combat, quests, save, adaptive quality */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;
  const MODEL_YAW = 180;        // the knight rig faces -Z; the game faces +Z
  const DEG = 57.2958;
  const SAVE_KEY = 'bharat.save.v1';

  /* ---------------------------------------------------------- state */
  const G = B.G = {
    running: false, over: false, kills: 0, need: 3,
    bannerTimer: 0, firstAggro: false, hitstop: 0, fresh: false,
    saveT: 0, parryFlash: 0, lastSaveAt: 0,
    quests: []
  };

  const player = B.player = {
    x: 0, y: 0, z: 9, yaw: Math.PI, vy: 0, onGround: true,
    hp: 100, maxHp: 100, level: 1, xp: 0,
    atkTime: 0, atkDur: 0.52, hitApplied: false,
    rollTime: 0, rollDur: 0.42, rollCd: 0, rollX: 0, rollZ: 0,
    blocking: false, blockT: 0, blockLock: 0,
    invuln: 0, hurtT: 0, speed: 5.2,
    weapon: { id: 'village', name: 'Village Sword', dmg: 34, len: 1.15, tint: null },
    phase: 0, moving: false, running: false, dead: false
  };

  const cam = B.cam = {
    yaw: 0, pitch: B.MOBILE ? 0.38 : 0.34, dist: B.MOBILE ? 9.6 : 8.6,
    lock: null, camT: 1, shakeT: 0, shakeMag: 0, wantY: 1.55
  };
  const PARRY_WINDOW = 0.26;    // first quarter-second of a block is a parry
  const GRAV = 26, JUMP_V = 7.6, ROLL_SPEED = 11.5;

  let hero = null, enemies = [], particles = null, slash = null;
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
  const camPos = new pc.Vec3();

  // how far along the target->camera ray the view stays clear of huts, the tower, the well
  function camClear(tx, ty, tz, wx, wy, wz) {
    const solids = B.solids || [];
    let best = 1;
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const x = tx + (wx - tx) * t, y = ty + (wy - ty) * t, z = tz + (wz - tz) * t;
      if (y < 0.55) { best = Math.max(0.16, t - 0.10); break; }
      let hit = false;
      for (let s = 0; s < solids.length; s++) {
        const o = solids[s];
        const dx = x - o.x, dz = z - o.z;
        if (y < o.h && dx * dx + dz * dz < o.r * o.r) { hit = true; break; }
      }
      if (hit) { best = Math.max(0.16, t - 0.12); break; }
    }
    return best;
  }

  function updateCamera(dt) {
    // lock-on swings the camera behind the hero, facing the marked raider
    const lock = cam.lock;
    if (lock && !lock.dead) {
      const dx = player.x - lock.x, dz = player.z - lock.z;
      if (Math.hypot(dx, dz) > 0.4) {
        const want = Math.atan2(dx, dz);
        cam.yaw = B.angleLerp(cam.yaw, want, Math.min(1, dt * 3.4));
      }
    }
    const k = Math.min(1, dt * 7);
    camTarget.x += (player.x - camTarget.x) * k;
    camTarget.z += (player.z - camTarget.z) * k;
    camTarget.y += (player.y + cam.wantY - camTarget.y) * k;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    camWant.set(
      camTarget.x + Math.sin(cam.yaw) * cp * cam.dist,
      Math.max(0.9, camTarget.y + sp * cam.dist),
      camTarget.z + Math.cos(cam.yaw) * cp * cam.dist
    );
    const clear = camClear(camTarget.x, camTarget.y, camTarget.z, camWant.x, camWant.y, camWant.z);
    // pull in fast when a hut blocks the view, ease back out slowly
    cam.camT = clear < cam.camT ? clear : cam.camT + (clear - cam.camT) * Math.min(1, dt * 2.6);
    camPos.set(
      camTarget.x + (camWant.x - camTarget.x) * cam.camT,
      camTarget.y + (camWant.y - camTarget.y) * cam.camT,
      camTarget.z + (camWant.z - camTarget.z) * cam.camT
    );
    if (B.clampCamera) B.clampCamera(camPos);
    const p = camEnt.getPosition();
    const s = Math.min(1, dt * 8);
    camEnt.setPosition(p.x + (camPos.x - p.x) * s, p.y + (camPos.y - p.y) * s, p.z + (camPos.z - p.z) * s);
    if (cam.shakeT > 0) {
      cam.shakeT -= dt;
      const m = cam.shakeMag * Math.max(0, cam.shakeT);
      camEnt.translateLocal((Math.random() - 0.5) * m, (Math.random() - 0.5) * m, 0);
    }
    camEnt.lookAt(camTarget);
  }

  B.camTargetSet = function () {
    camTarget.set(player.x, player.y + cam.wantY, player.z);
    camEnt.setPosition(
      camTarget.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      Math.max(0.9, camTarget.y + Math.sin(cam.pitch) * cam.dist),
      camTarget.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist
    );
  };

  function shake(t, mag) {
    if (t > cam.shakeT) { cam.shakeT = t; cam.shakeMag = mag; }
  }
  B.shake = shake;

  /* ---------------------------------------------------------- input */
  const keys = new Set();
  const touchMove = { x: 0, y: 0 };
  const drag = { active: false, id: null, x: 0, y: 0, moved: 0, t: 0 };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') doJump();
    else if (e.code === 'KeyJ') doAttack();
    else if (e.code === 'KeyQ' || e.code === 'ControlLeft') doRoll();
    else if (e.code === 'KeyK') setBlock(true);
    else if (e.code === 'Tab' || e.code === 'KeyT') toggleLock();
    else if (e.code === 'KeyE') interact();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyK') setBlock(false);
  });
  window.addEventListener('blur', () => { keys.clear(); setBlock(false); });

  el.canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 2) { setBlock(true); return; }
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
    if (e.button === 2) { setBlock(false); return; }
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    if (drag.moved < 8 && performance.now() - drag.t < 300) doAttack();
  });
  el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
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

  function tapBtn(node, down, up) {
    if (!node) return;
    node.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      node.classList.add('down');
      down();
    });
    const rel = (e) => { if (e) e.stopPropagation(); node.classList.remove('down'); if (up) up(); };
    node.addEventListener('pointerup', rel);
    node.addEventListener('pointercancel', rel);
    node.addEventListener('pointerleave', rel);
  }
  tapBtn(el.atk, doAttack);
  tapBtn(el.blk, () => setBlock(true), () => setBlock(false));
  tapBtn(el.roll, doRoll);
  tapBtn(el.jump, doJump);
  tapBtn(el.lockb, toggleLock);
  tapBtn(el.talkb, interact);

  /* ---------------------------------------------------------- HUD */
  function showBanner(html, gold, ms) {
    el.banner.innerHTML = html;
    el.banner.classList.toggle('gold', !!gold);
    el.banner.classList.add('show');
    clearTimeout(G.bannerTimer);
    G.bannerTimer = setTimeout(() => el.banner.classList.remove('show'), ms || 2600);
  }
  B.showBanner = showBanner;

  function renderQuests() {
    if (!el.quests) return;
    let html = '';
    const now = performance.now();
    for (const q of G.quests) {
      if (!q.active && !q.done) continue;                       // not offered yet
      if (q.done && now - (q.doneAt || 0) > 7000) continue;      // finished quests fade off the phone HUD
      const cls = 'quest' + (q.done ? ' done' : '') + (q.active ? '' : ' locked');
      const count = q.done ? 'Complete' : (q.count ? q.count() : '');
      html += '<div class="' + cls + '">' +
        '<div class="kicker">' + (q.done ? 'Quest complete' : 'Quest') + '</div>' +
        '<div class="title">' + q.title + '</div>' +
        '<div class="obj">' + q.obj + '</div>' +
        (count ? '<div class="count">' + count + '</div>' : '') +
        '</div>';
    }
    el.quests.innerHTML = html;
  }
  B.renderQuests = renderQuests;

  function updateHud() {
    if (el.hpfill) el.hpfill.style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
    if (el.lvlTxt && el.lvlRow && el.lvlRow.style.display !== 'none') {
      el.lvlTxt.textContent = 'Lv ' + player.level;
      const need = B.xpNeed ? B.xpNeed(player.level) : 100;
      el.xpfill.style.width = Math.min(100, (player.xp / need) * 100) + '%';
    }
    renderQuests();
  }
  B.updateHud = updateHud;

  /* screen projection for the reticle and floating numbers */
  const projM = new pc.Mat4();
  const projV = new pc.Vec4();
  function project(wx, wy, wz) {
    const c = camEnt.camera;
    if (!c) return null;
    projM.mul2(c.projectionMatrix, c.viewMatrix);
    projV.set(wx, wy, wz, 1);
    projM.transformVec4(projV, projV);
    const w = projV.w;
    if (w <= 0.0001) return null;
    return {
      x: (projV.x / w * 0.5 + 0.5) * window.innerWidth,
      y: (1 - (projV.y / w * 0.5 + 0.5)) * window.innerHeight
    };
  }
  B.project = project;

  const dnums = [];
  function spawnDamage(pos, text, cls) {
    if (!el.dmg) return;
    let item = dnums.find((d) => !d.live);
    if (!item) {
      if (dnums.length > 14) return;
      const node = document.createElement('div');
      el.dmg.appendChild(node);
      item = { node: node, live: false, t: 0, pos: new pc.Vec3(), vy: 0 };
      dnums.push(item);
    }
    item.live = true; item.t = 0.85; item.vy = 1.6;
    item.pos.copy(pos);
    item.node.className = 'dnum' + (cls ? ' ' + cls : '');
    item.node.textContent = text;
    item.node.style.opacity = '1';
  }
  B.spawnDamage = spawnDamage;

  function updateDamageNumbers(dt) {
    for (const d of dnums) {
      if (!d.live) continue;
      d.t -= dt;
      d.pos.y += d.vy * dt;
      d.vy -= 2.4 * dt;
      const s = project(d.pos.x, d.pos.y, d.pos.z);
      if (!s || d.t <= 0) {
        d.live = false; d.node.style.opacity = '0';
        continue;
      }
      d.node.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) translate(-50%,-50%)';
      d.node.style.opacity = String(Math.min(1, d.t * 2.2));
    }
  }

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
  function noiseBurst(dur, freq, q, gain, type) {
    if (!actx) return;
    const len = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = actx.createBufferSource(); src.buffer = buf;
    const bp = actx.createBiquadFilter(); bp.type = type || 'bandpass';
    bp.frequency.value = freq; bp.Q.value = q;
    const g = actx.createGain(); g.gain.value = gain;
    src.connect(bp).connect(g).connect(master);
    src.start();
  }
  const sfx = B.sfx = {
    swing: () => noiseBurst(0.16, 1900, 1.1, 0.18),
    hit: () => { tone(150, 0.12, 'square', 0.15, 60); noiseBurst(0.1, 900, 0.9, 0.24); },
    crit: () => { tone(190, 0.2, 'square', 0.18, 70); noiseBurst(0.16, 700, 0.7, 0.3); },
    block: () => { tone(880, 0.09, 'triangle', 0.14, 520); noiseBurst(0.08, 3200, 2.2, 0.16); },
    parry: () => { tone(1320, 0.14, 'sine', 0.18, 900); setTimeout(() => tone(1760, 0.18, 'sine', 0.12), 60); },
    hurt: () => tone(220, 0.18, 'sawtooth', 0.13, 90),
    jump: () => tone(300, 0.14, 'sine', 0.1, 460),
    roll: () => noiseBurst(0.22, 700, 0.6, 0.14, 'lowpass'),
    land: () => noiseBurst(0.1, 260, 0.7, 0.12, 'lowpass'),
    die: () => { tone(300, 0.35, 'triangle', 0.15, 70); noiseBurst(0.25, 500, 0.7, 0.16); },
    quest: () => { tone(523, 0.35, 'sine', 0.15); setTimeout(() => tone(784, 0.5, 'sine', 0.13), 180); setTimeout(() => tone(1046, 0.7, 'sine', 0.1), 360); },
    level: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.13), i * 110)); },
    start: () => tone(392, 0.5, 'sine', 0.11, 523)
  };

  /* ---------------------------------------------------------- save */
  function snapshot() {
    return {
      v: 1, t: Date.now(),
      p: { x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3) },
      hp: Math.round(player.hp), maxHp: player.maxHp, level: player.level, xp: player.xp,
      weapon: player.weapon.id,
      quests: G.quests.map((q) => ({ id: q.id, done: !!q.done, active: !!q.active, got: q.got || 0 })),
      kills: G.kills,
      flags: B.saveFlags ? B.saveFlags() : {}
    };
  }
  function saveNow() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot()));
      G.lastSaveAt = performance.now();
    } catch (e) { /* private mode or a full quota: the run still plays */ }
  }
  B.saveNow = saveNow;

  function readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !s.p) return null;
      return s;
    } catch (e) { return null; }
  }
  B.readSave = readSave;
  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }
  B.clearSave = clearSave;

  function applySave(s) {
    player.x = s.p.x; player.z = s.p.z; player.y = s.p.y || 0;
    player.yaw = s.p.yaw;
    player.maxHp = s.maxHp || 100;
    player.hp = Math.max(1, Math.min(player.maxHp, s.hp || player.maxHp));
    player.level = s.level || 1;
    player.xp = s.xp || 0;
    if (s.weapon && B.weapons && B.weapons[s.weapon]) player.weapon = B.weapons[s.weapon];
    G.kills = s.kills || 0;
    if (s.quests) {
      for (const qs of s.quests) {
        const q = G.quests.find((x) => x.id === qs.id);
        if (!q) continue;
        q.done = !!qs.done; q.active = !!qs.active; q.got = qs.got || 0;
      }
    }
    if (B.applySaveFlags) B.applySaveFlags(s.flags || {});
    camTarget.set(player.x, player.y + 1.55, player.z);
  }
  B.applySave = applySave;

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
  B.collide = collide;

  /* ---------------------------------------------------------- combat */
  function doAttack() {
    if (!G.running || G.over || player.dead) return;
    if (player.atkTime > 0 || player.rollTime > 0 || player.blockLock > 0) return;
    player.atkTime = player.atkDur;
    player.hitApplied = false;
    player.blocking = false;
    // face the locked raider, or the nearest one in front, so a swing lands where the player is looking
    const aim = cam.lock && !cam.lock.dead ? cam.lock : null;
    if (aim) player.yaw = Math.atan2(aim.x - player.x, aim.z - player.z);
    if (hero) B.play(hero, 'attack', 0.06);
    sfx.swing();
    showSlash();
  }
  B.doAttack = doAttack;

  function showSlash() {
    if (!slash) return;
    slash.t = 0;
    slash.live = true;
    slash.root.enabled = true;
  }

  function applySwordHit() {
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    let landed = 0;
    const reach = 3.0 + (player.weapon.len - 1.15) * 0.8;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - player.x, dz = e.z - player.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist > reach + (e.radius || 0)) continue;
      if ((dx / dist) * fx + (dz / dist) * fz < 0.10) continue;
      landed++;
      damageEnemy(e, player.weapon.dmg, dx / dist, dz / dist);
    }
    if (landed) {
      sfx.hit();
      shake(0.16, 0.10);
      G.hitstop = Math.max(G.hitstop, 0.055);
      if (landed > 1) G.hitstop = 0.075;
    }
  }

  function damageEnemy(e, dmg, nx, nz, opts) {
    if (e.dead) return;
    opts = opts || {};
    e.hp -= dmg;
    e.hurtT = 0.16;
    e.aggro = true;
    const kb = (e.boss ? 0.14 : 0.42);
    e.x += nx * kb; e.z += nz * kb;
    const p = new pc.Vec3(e.x - nx * 0.25, (e.y || 0) + 1.15, e.z - nz * 0.25);
    particles.burst(p, '#b8301f', e.boss ? 9 : 7, 3.4, 0.09);
    particles.burst(p, '#ffd27a', 3, 2.2, 0.05);
    spawnDamage(new pc.Vec3(e.x, (e.y || 0) + 2.0, e.z), String(Math.round(dmg)), opts.crit ? 'crit' : '');
    if (e.hp <= 0) killEnemy(e);
    updateHud();
  }
  B.damageEnemy = damageEnemy;

  function killEnemy(e) {
    e.dead = true; e.deadT = 0; e.hp = 0;
    if (e.bar) e.bar.enabled = false;
    B.play(e.actor, 'death', 0.12);
    B.setActorGlow(e.actor, 0);
    particles.burst(new pc.Vec3(e.x, 1.0, e.z), '#6b4a2c', 10, 4.2, 0.12);
    sfx.die();
    shake(0.18, 0.08);
    if (cam.lock === e) cam.lock = null;
    G.kills++;
    if (B.onEnemyKilled) B.onEnemyKilled(e);
    updateHud();
    saveNow();
  }
  B.killEnemy = killEnemy;

  function setBlock(on) {
    if (!G.running || G.over || player.dead) { player.blocking = false; return; }
    if (on && (player.rollTime > 0 || player.atkTime > 0)) return;
    if (on && !player.blocking) player.blockT = 0;
    player.blocking = !!on;
    if (hero && on) B.play(hero, 'block', 0.12);
  }
  B.setBlock = setBlock;

  function doRoll() {
    if (!G.running || G.over || player.dead) return;
    if (player.rollTime > 0 || player.rollCd > 0 || player.atkTime > 0) return;
    let ix = 0, iz = 0;
    const v = readMove();
    if (Math.abs(v.x) > 0.05 || Math.abs(v.y) > 0.05) {
      const fwdX = -Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
      ix = fwdX * v.y + (-fwdZ) * v.x;
      iz = fwdZ * v.y + fwdX * v.x;
    } else {
      ix = Math.sin(player.yaw); iz = Math.cos(player.yaw);
    }
    const len = Math.hypot(ix, iz) || 1;
    player.rollX = ix / len; player.rollZ = iz / len;
    player.yaw = Math.atan2(player.rollX, player.rollZ);
    player.rollTime = player.rollDur;
    player.rollCd = player.rollDur + 0.42;
    player.invuln = Math.max(player.invuln, 0.34);   // i-frames through the roll
    player.blocking = false;
    if (hero) B.play(hero, 'roll', 0.05);
    sfx.roll();
  }
  B.doRoll = doRoll;

  function doJump() {
    if (!G.running || G.over || player.dead) return;
    if (!player.onGround || player.rollTime > 0) return;
    player.vy = JUMP_V;
    player.onGround = false;
    if (hero) B.play(hero, 'jump', 0.06);
    sfx.jump();
  }
  B.doJump = doJump;

  function toggleLock() {
    if (!G.running || G.over) return;
    if (cam.lock && !cam.lock.dead) { cam.lock = null; showBanner('Lock released', false, 900); return; }
    let best = null, bd = 1e9;
    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (d < 17 && d < bd) { bd = d; best = e; }
    }
    cam.lock = best;
    if (best) { sfx.block(); showBanner('Locked on<small>' + (best.name || 'Raider') + '</small>', false, 1100); }
    else showBanner('No raider in range', false, 1100);
  }
  B.toggleLock = toggleLock;

  function interact() {
    if (!G.running || G.over) return;
    if (B.tryTalk && B.tryTalk()) return;
    if (B.tryPickup && B.tryPickup()) return;
  }
  B.interact = interact;

  function hurtPlayer(dmg, sx, sz, src) {
    if (player.dead || G.over) return;
    if (player.invuln > 0) return;
    const dx = (sx === undefined ? player.x + 1 : sx) - player.x;
    const dz = (sz === undefined ? player.z : sz) - player.z;
    const d = Math.hypot(dx, dz) || 1;
    const facing = (dx / d) * Math.sin(player.yaw) + (dz / d) * Math.cos(player.yaw);

    if (player.blocking && facing > 0.15) {
      // in front of the guard: parry inside the window, chip damage outside it
      if (player.blockT <= PARRY_WINDOW) {
        sfx.parry();
        shake(0.12, 0.06);
        B.setActorGlow(hero, 0.8, 'parry');
        player.invuln = 0.3;
        spawnDamage(new pc.Vec3(player.x, player.y + 2.1, player.z), 'PARRY', 'crit');
        if (src) {
          // a parry breaks the attacker's swing and leaves it open for a moment
          src.stagger = 1.0; src.windup = 0; src.atkCd = 1.4;
          damageEnemy(src, 18, Math.sin(player.yaw), Math.cos(player.yaw), { crit: true });
        }
        if (B.onParry) B.onParry(sx, sz);
        return;
      }
      const chip = Math.max(1, dmg * 0.12);
      player.hp -= chip;
      sfx.block();
      shake(0.1, 0.05);
      spawnDamage(new pc.Vec3(player.x, player.y + 2.0, player.z), 'Blocked', '');
      updateHud();
      if (player.hp <= 0) die();
      return;
    }

    player.invuln = 0.55;
    player.hp -= dmg;
    player.hurtT = 0.26;
    el.flash.classList.add('hit');
    setTimeout(() => el.flash.classList.remove('hit'), 90);
    sfx.hurt();
    shake(0.22, 0.13);
    spawnDamage(new pc.Vec3(player.x, player.y + 2.1, player.z), '-' + Math.round(dmg), '');
    updateHud();
    if (player.hp <= 0) die();
  }
  B.hurtPlayer = hurtPlayer;

  function die() {
    player.hp = 0;
    player.dead = true;
    G.over = true;
    player.blocking = false;
    if (hero) B.play(hero, 'death', 0.1);
    el.dead.classList.remove('hide');
    el.dlg.classList.remove('on');
  }
  B.die = die;

  /* ---------------------------------------------------------- quests */
  function questById(id) { return G.quests.find((q) => q.id === id); }
  B.questById = questById;

  function completeQuest(q, banner) {
    if (q.done) return;
    q.done = true; q.active = false; q.doneAt = performance.now();
    sfx.quest();
    if (banner !== false) showBanner((q.doneTitle || 'Quest complete') + '<small>' + (q.doneSub || '') + '</small>', true, 4200);
    if (B.onQuestComplete) B.onQuestComplete(q);
    updateHud();
    saveNow();
  }
  B.completeQuest = completeQuest;

  /* ---------------------------------------------------------- weapons */
  B.weapons = {
    village: { id: 'village', name: 'Village Sword', dmg: 34, len: 1.15 },
    iron: { id: 'iron', name: 'Iron Sword', dmg: 54, len: 1.42 }
  };

  /* ---------------------------------------------------------- actors */
  const HERO_TINT = { Armor: '#a8adb4', Boots: '#3a2416', Skin: '#a9714a' };
  const RAIDER_TINT = { Armor: '#6d5546', Boots: '#2a1a10', Skin: '#8f5f3c' };
  const SPAWNS = [
    { x: -13, z: -11, yaw: 30 },
    { x: 14, z: -4, yaw: -70 },
    { x: 2, z: -19, yaw: 140 }
  ];

  // a soft arc, drawn once into a canvas: the visible edge of the sword swing
  function makeSlash() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = 'rgba(255,236,190,' + (0.85 - i * 0.26) + ')';
      g.lineWidth = 15 - i * 4;
      g.beginPath();
      g.arc(64, 64, 52 - i * 5, -1.15, 1.15);
      g.stroke();
    }
    const tex = new pc.Texture(app.graphicsDevice, {
      width: 128, height: 128, format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
    });
    tex.setSource(cv);
    const m = new pc.StandardMaterial();
    m.name = 'slash';
    m.useLighting = false; m.useFog = false;
    m.emissive = new pc.Color(1, 0.95, 0.82);
    m.emissiveIntensity = 2.2;
    m.opacityMap = tex;
    m.opacity = 1;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
    m.cull = pc.CULLFACE_NONE;
    m.update();

    const root = new pc.Entity('slashroot');
    const plane = new pc.Entity('slashplane');
    plane.addComponent('model', { type: 'plane', castShadows: false, receiveShadows: false });
    plane.model.material = m;
    plane.setLocalEulerAngles(90, 0, 0);
    plane.setLocalPosition(0, 0, 1.15);
    plane.setLocalScale(2.1, 2.1, 1);
    root.addChild(plane);
    app.root.addChild(root);
    root.enabled = false;
    return { root: root, plane: plane, mat: m, t: 0, live: false };
  }

  B.buildActors = function () {
    particles = B.particles = new B.Particles();
    hero = B.hero = B.makeActor({ height: 1.8, tint: HERO_TINT, weapon: 'sword', weaponLength: 1.15 });
    slash = makeSlash();
    B.slash = slash;
    B.spawnEnemies();
  };

  B.spawnEnemies = function () {
    for (const e of enemies) { if (e.root) e.root.destroy(); if (e.bar) e.bar.destroy(); }
    enemies = B.enemies = SPAWNS.map((s, i) => {
      const actor = B.makeActor({ height: 1.78, tint: RAIDER_TINT, weapon: 'axe', weaponLength: 1.05 });
      actor.root.setPosition(s.x, 0, s.z);
      actor.root.setEulerAngles(0, s.yaw + MODEL_YAW, 0);
      const bar = B.makeHealthBar(1.25);
      app.root.addChild(bar);
      return {
        id: i, name: 'Raider', actor: actor, root: actor.root, bar: bar,
        x: s.x, y: 0, z: s.z, yaw: s.yaw, hp: 100, maxHp: 100, radius: 0.55,
        dead: false, deadT: 0, atkCd: 0.9 + i * 0.5, windup: 0,
        aggro: false, phase: Math.random() * 6, hurtT: 0, stagger: 0, glow: 0
      };
    });
  };

  /* ---------------------------------------------------------- player update */
  function readMove() {
    let ix = 0, iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (Math.abs(touchMove.x) > 0.05 || Math.abs(touchMove.y) > 0.05) { ix += touchMove.x; iy += touchMove.y; }
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    return { x: ix, y: iy };
  }

  function updatePlayer(dt) {
    const inp = readMove();
    const fwdX = -Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
    const rightX = -fwdZ, rightZ = fwdX;
    let mx = fwdX * inp.y + rightX * inp.x;
    let mz = fwdZ * inp.y + rightZ * inp.x;
    const moving = Math.hypot(mx, mz) > 0.06;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');

    if (player.rollCd > 0) player.rollCd -= dt;
    if (player.blockLock > 0) player.blockLock -= dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.hurtT > 0) player.hurtT -= dt;
    if (player.blocking) player.blockT += dt;

    if (player.rollTime > 0) {
      // a committed roll: fixed direction, easing out, no steering
      player.rollTime -= dt;
      const t = Math.max(0, player.rollTime) / player.rollDur;
      const sp = ROLL_SPEED * (0.35 + 0.65 * t);
      const solved = collide(player.x + player.rollX * sp * dt, player.z + player.rollZ * sp * dt);
      player.x = solved.x; player.z = solved.z;
      if (player.rollTime <= 0) {
        player.rollTime = 0;
        if (hero) B.play(hero, 'idle', 0.12);
      }
    } else if (moving) {
      const len = Math.hypot(mx, mz);
      const nx = mx / len, nz = mz / len;
      let speed = player.speed * (sprint ? 1.5 : 1) * (player.blocking ? 0.42 : 1);
      const solved = collide(player.x + nx * speed * dt, player.z + nz * speed * dt);
      player.x = solved.x; player.z = solved.z;
      const targetYaw = Math.atan2(nx, nz);
      player.yaw = B.angleLerp(player.yaw, targetYaw, Math.min(1, dt * 14));
    }
    player.moving = moving;
    player.running = sprint && moving;

    // vertical: jump arc, gravity, landing
    if (!player.onGround || player.vy !== 0) {
      player.vy -= GRAV * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) {
        player.y = 0; player.vy = 0;
        if (!player.onGround) { sfx.land(); particles.burst(new pc.Vec3(player.x, 0.08, player.z), '#c9ad86', 3, 1.2, 0.07); }
        player.onGround = true;
      }
    }

    if (player.atkTime > 0) {
      player.atkTime -= dt;
      const t = 1 - Math.max(0, player.atkTime) / player.atkDur;
      if (!player.hitApplied && t > 0.38) { player.hitApplied = true; applySwordHit(); }
      if (player.atkTime <= 0) player.atkTime = 0;
    } else if (player.rollTime <= 0 && !player.blocking && player.onGround) {
      B.play(hero, moving ? (sprint ? 'run' : 'walk') : 'idle', 0.16);
    }

    // the swing arc follows the blade for the length of the attack
    if (slash && slash.live) {
      slash.t += dt;
      const t = Math.min(1, slash.t / (player.atkDur * 0.85));
      slash.root.enabled = t < 1;
      slash.root.setPosition(player.x, player.y + 1.2, player.z);
      slash.root.setEulerAngles(0, player.yaw * DEG + 62 - 124 * t, 0);
      slash.mat.opacity = Math.max(0, 1 - t * t) * 0.9;
      slash.mat.update();
      if (t >= 1) { slash.live = false; slash.root.enabled = false; }
    }

    if (moving) {
      player.phase += dt * (sprint ? 10 : 7);
      if (player.phase > 1) {
        player.phase = 0;
        particles.burst(new pc.Vec3(player.x, 0.08, player.z), '#c9ad86', 2, 0.9, 0.07);
      }
    }

    hero.root.setPosition(player.x, player.y, player.z);
    hero.root.setEulerAngles(0, player.yaw * DEG + MODEL_YAW, 0);
    hero.root.enabled = true;
    if (player.hurtT > 0.1) B.setActorGlow(hero, (player.hurtT - 0.1) / 0.16);
    else B.setActorGlow(hero, 0);
  }

  /* ---------------------------------------------------------- enemy update */
  function updateEnemies(dt) {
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
      if (e.stagger > 0) e.stagger -= dt;

      // hit flash: white-hot on contact, red through a wind-up
      if (e.hurtT > 0) B.setActorGlow(e.actor, Math.min(1, e.hurtT / 0.16));
      else if (e.windup > 0) B.setActorGlow(e.actor, 0.35 + 0.3 * Math.sin(e.windup * 26), 'telegraph');
      else B.setActorGlow(e.actor, 0);

      if (e.ai && B.enemyAI) {
        B.enemyAI(e, dt, B.aiApi);
      } else if (e.aggro && !player.dead && e.stagger <= 0) {
        const speed = e.speed || 3.1;
        if (dist > 1.9) {
          const nx = dx / (dist || 1), nz = dz / (dist || 1);
          const solved = collide(e.x + nx * speed * dt, e.z + nz * speed * dt, 0.42);
          e.x = solved.x; e.z = solved.z;
        }
        e.yaw = B.angleLerp(e.yaw, Math.atan2(dx, dz), Math.min(1, dt * 9));

        e.atkCd -= dt;
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            if (dist < 2.7 && !player.dead) hurtPlayer(e.dmg || 9, e.x, e.z, e);
          }
        } else if (e.atkCd <= 0 && dist < 2.4) {
          e.windup = 0.5;
          e.atkCd = 1.9;
          B.play(e.actor, 'attack', 0.08);
        } else if (dist > 1.9) {
          B.play(e.actor, 'walk', 0.2);
        } else {
          B.play(e.actor, 'idle', 0.2);
        }
      } else if (e.stagger > 0) {
        B.play(e.actor, 'idle', 0.1);
      } else {
        B.play(e.actor, 'idle', 0.3);
      }

      e.root.setPosition(e.x, e.y || 0, e.z);
      e.root.setEulerAngles(0, e.yaw * DEG + MODEL_YAW, 0);

      const frac = Math.max(0, e.hp / e.maxHp);
      barPos.set(e.x, (e.y || 0) + 2.35, e.z);
      e.bar.setPosition(barPos);
      e.bar.setRotation(camEnt.getRotation());
      e.bar.fill.setLocalScale(e.bar.barWidth * frac, 0.065, 0.03);
      e.bar.fill.setLocalPosition(-(e.bar.barWidth * (1 - frac)) / 2, 0, 0.012);
      e.bar.fillMat.diffuse = frac > 0.5 ? new pc.Color().fromString('#d8452a') : new pc.Color().fromString('#e8a020');
      e.bar.fillMat.update();
    }
  }

  B.aiApi = {
    player: player, hurtPlayer: hurtPlayer, collide: collide,
    showBanner: showBanner, cam: cam, get particles() { return particles; },
    get hero() { return hero; }
  };

  /* ---------------------------------------------------------- lock reticle */
  function updateReticle() {
    const t = cam.lock;
    if (!t || t.dead || !G.running) { el.lock.classList.remove('on'); return; }
    const s = project(t.x, (t.y || 0) + 1.95, t.z);
    if (!s) { el.lock.classList.remove('on'); return; }
    el.lock.classList.add('on');
    el.lock.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px)';
  }

  /* ---------------------------------------------------------- quality */
  const perf = B.perf = { fps: 0, frames: 0, acc: 0, level: 0, samples: 0 };
  const BASE_PR = Math.min(window.devicePixelRatio || 1, B.MOBILE ? 1.3 : 1.8);

  // one place that owns every quality step, so a struggling phone degrades in a known order
  B.applyQuality = function (level) {
    perf.level = level;
    if (B.post) {
      B.post.ssao.enabled = !B.MOBILE && level < 1;
      B.post.bloom.enabled = level < 3;
    }
    app.graphicsDevice.maxPixelRatio = level >= 2 ? Math.min(BASE_PR, 1.0) : BASE_PR;
    if (level >= 4 && B.decoEntities) {
      // trees, bushes and rocks stop casting shadows: the shadow pass is the expensive half
      for (const e of B.decoEntities) B.walk(e, (n) => { if (n.model) n.model.castShadows = false; });
    }
    if (level >= 5 && B.sun && B.sun.light) B.sun.light.shadowResolution = 512;
    return level;
  };

  function adapt(dt) {
    perf.acc += dt; perf.frames++;
    if (perf.frames >= 45) {
      perf.fps = Math.round(perf.frames / perf.acc);
      perf.samples++;
      if (perf.fps < 42 && perf.level < 5) B.applyQuality(perf.level + 1);
      perf.frames = 0; perf.acc = 0;
    }
  }

  /* ---------------------------------------------------------- quests */
  function initQuests() {
    G.quests = (B.extraQuests ? B.extraQuests() : []).concat([
      {
        id: 'q1', active: true, done: false, got: 0, need: 3,
        title: 'Drive the raiders out of Devgarh',
        obj: 'Three raiders prowl the edge of the village. Strike them down.',
        count: () => 'Raiders defeated ' + Math.min(G.kills, 3) + ' / 3',
        doneTitle: 'Devgarh is safe', doneSub: 'The last raider is down.'
      }
    ]);
  }
  B.initQuests = initQuests;

  B.onEnemyKilled = function (e) {
    const q1 = questById('q1');
    if (q1 && !q1.done && G.kills >= 3) completeQuest(q1);
    if (B.awardXp) B.awardXp(e.xp || 25);
    if (B.afterKill) B.afterKill(e);
  };

  /* ---------------------------------------------------------- lifecycle */
  B.startGame = function (cont) {
    initAudio();
    sfx.start();
    el.title.classList.add('hide');
    el.dead.classList.add('hide');
    el.hud.classList.add('on');
    G.running = true; G.over = false; player.dead = false;
    if (cont) {
      const s = readSave();
      if (s) { applySave(s); showBanner('Welcome back<small>' + (s.quests && s.quests.some((q) => q.done) ? 'Progress restored' : 'Devgarh remembers you') + '</small>', false, 2400); }
    } else {
      setTimeout(() => showBanner('Defend Devgarh<small>Three raiders at the village edge</small>', false, 2800), 500);
    }
    updateHud();
    camTarget.set(player.x, player.y + 1.55, player.z);
  };

  B.resetGame = function () {
    player.x = 0; player.z = 9; player.y = 0; player.yaw = Math.PI;
    player.vy = 0; player.onGround = true;
    player.hp = player.maxHp; player.dead = false;
    player.atkTime = 0; player.rollTime = 0; player.rollCd = 0; player.invuln = 0;
    player.blocking = false; player.blockT = 0;
    G.kills = 0; G.over = false; G.firstAggro = false; G.hitstop = 0;
    cam.lock = null;
    initQuests();
    B.spawnEnemies();
    if (B.resetContent) B.resetContent();
    if (hero) { hero.root.enabled = true; B.play(hero, 'idle', 0); }
    updateHud();
  };
  B.initQuests = initQuests;

  function revive() {
    player.dead = false; player.hp = player.maxHp; G.over = false;
    player.invuln = 1.2;
    el.dead.classList.add('hide');
    if (hero) B.play(hero, 'idle', 0.1);
    showBanner('Rise again<small>The village still needs you</small>', false, 2200);
    updateHud();
  }

  el.startBtn.addEventListener('click', () => {
    const s = readSave();
    B.startGame(!!s && !G.fresh);
  });
  el.againBtn.addEventListener('click', revive);
  function freshRun() {
    clearSave();
    B.resetGame();
    B.startGame(false);
  }
  el.newBtn.addEventListener('click', freshRun);
  el.freshBtn.addEventListener('click', freshRun);

  const DT_MAX = B.PARAMS.get('test') === '1' ? 0.2 : 0.05;

  // headless/debug hook: advance the simulation without waiting on the render loop,
  // so a software-rendered browser can still be checked frame by frame
  B.sim = function (dt, steps) {
    const n = Math.max(1, steps || 1);
    for (let i = 0; i < n; i++) {
      if (G.running && !G.over) {
        updatePlayer(dt);
        updateEnemies(dt);
        if (B.tickContent) B.tickContent(dt);
      }
      if (particles) particles.update(dt);
      updateCamera(dt);
      updateDamageNumbers(dt);
    }
    updateReticle();
    return { x: player.x, y: player.y, z: player.z, hp: player.hp, atk: player.atkTime, roll: player.rollTime };
  };

  B.tick = function (rawDt) {
    let dt = Math.min(DT_MAX, rawDt);
    if (G.hitstop > 0) { G.hitstop -= rawDt; dt *= 0.16; }
    if (G.running && !G.over && !(B.dialogOpen && B.dialogOpen())) {
      updatePlayer(dt);
      updateEnemies(dt);
      G.saveT += rawDt;
      if (G.saveT > 5) { G.saveT = 0; saveNow(); }
      if (B.tickContent) B.tickContent(dt);
    } else if (!G.over) {
      if (hero) {
        hero.root.setPosition(player.x, player.y, player.z);
        hero.root.setEulerAngles(0, player.yaw * DEG + MODEL_YAW, 0);
      }
    }
    if (particles) particles.update(dt);
    if (B.flag) B.flag.setLocalScale(1.7 + Math.sin(performance.now() * 0.004) * 0.12, 1.15, 0.05);
    if (B.sun && !B.dayNight) B.sun.setPosition(player.x, 26, player.z);
    updateCamera(dt);
    updateDamageNumbers(rawDt);
    updateReticle();
    adapt(rawDt);
  };
})();
