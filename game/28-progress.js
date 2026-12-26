/* BHARAT - progression: xp and levels, the iron sword, day and night, archers */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;
  const P = B.prog = { t: 0.34, speed: 1 / 300, weaponTaken: false, archers: [], arrows: [], torches: [], bow: null };

  /* ---------------------------------------------------------- xp + levels */
  B.xpNeed = function (level) { return 60 + (level - 1) * 70; };

  B.awardXp = function (n) {
    const pl = B.player;
    pl.xp += n;
    let leveled = false;
    while (pl.xp >= B.xpNeed(pl.level)) {
      pl.xp -= B.xpNeed(pl.level);
      pl.level++;
      pl.maxHp += 20;
      pl.hp = pl.maxHp;
      leveled = true;
    }
    if (leveled) {
      B.sfx.level();
      B.showBanner('Level ' + pl.level + '<small>Max health ' + pl.maxHp + '</small>', true, 2800);
      B.spawnDamage(new pc.Vec3(pl.x, pl.y + 2.3, pl.z), 'LEVEL ' + pl.level, 'heal');
      B.saveNow();
    }
    B.updateHud();
  };

  /* ---------------------------------------------------------- the iron sword */
  const SWORD_POS = { x: 2.6, z: -10.4 };

  function buildSword() {
    const e = B.spawn('sword', { x: SWORD_POS.x, y: 0.55, z: SWORD_POS.z, height: 1.5, rotY: 16 });
    if (!e) return;
    app.root.addChild(e);
    P.sword = e;
    if (P.weaponTaken) e.enabled = false;
  }

  function takeSword() {
    const pl = B.player;
    if (P.weaponTaken || pl.weapon.id === 'iron') return false;
    if (Math.hypot(SWORD_POS.x - pl.x, SWORD_POS.z - pl.z) > 2.2) return false;
    P.weaponTaken = true;
    if (P.sword) P.sword.enabled = false;
    pl.weapon = B.weapons.iron;
    // the hero now carries a longer blade
    if (B.hero && B.hero.weapon) B.hero.weapon.setLocalScale(
      B.hero.weapon.getLocalScale().x * 1.24, B.hero.weapon.getLocalScale().y * 1.24, B.hero.weapon.getLocalScale().z * 1.24);
    B.sfx.quest();
    B.particles.burst(new pc.Vec3(pl.x, 1.0, pl.z), '#f2c14e', 12, 3.4, 0.09);
    B.showBanner('Iron sword<small>54 damage, up from 34</small>', true, 3200);
    B.updateHud();
    B.saveNow();
    return true;
  }

  /* ---------------------------------------------------------- day and night */
  const C_DAY_SUN = new pc.Color(1.0, 0.90, 0.78);
  const C_DUSK_SUN = new pc.Color(1.0, 0.55, 0.26);
  const C_NIGHT_SUN = new pc.Color(0.30, 0.40, 0.72);
  const C_DAY_FOG = new pc.Color().fromString('#d9b795');
  const C_DUSK_FOG = new pc.Color().fromString('#b57a52');
  const C_NIGHT_FOG = new pc.Color().fromString('#141b2b');
  const sunDir = new pc.Vec3();

  function mix(a, b, t, out) {
    out.r = a.r + (b.r - a.r) * t;
    out.g = a.g + (b.g - a.g) * t;
    out.b = a.b + (b.b - a.b) * t;
    return out;
  }
  const C_DAY_FILL = new pc.Color(0.62, 0.72, 0.92);
  const C_NIGHT_FILL = new pc.Color(0.42, 0.52, 0.86);
  const C_DAY_CLEAR = new pc.Color().fromString('#e0bd97');
  const tmpC = new pc.Color();

  function applyTime() {
    const t = P.t % 1;
    const el2 = Math.sin((t - 0.25) * Math.PI * 2);        // -1 midnight .. +1 noon
    const az = (t - 0.25) * Math.PI * 2;
    const elev = Math.max(-0.22, el2 * 1.05);
    const ce = Math.cos(elev * 1.2);
    sunDir.set(Math.sin(az) * ce, Math.sin(elev * 1.2), -Math.cos(az) * ce).normalize();

    const day = B.clamp(el2 * 3.2 + 0.42, 0, 1);           // daylight, with a long twilight ramp
    const dusk = B.clamp(1 - Math.abs(el2) * 2.6, 0, 1);   // near the horizon
    const night = B.clamp(-el2 * 2.0, 0, 1);

    if (B.sun) {
      const pitch = Math.acos(B.clamp(sunDir.y, -1, 1)) * 57.2958;
      const yaw = Math.atan2(sunDir.x, sunDir.z) * 57.2958;
      B.sun.setEulerAngles(pitch, yaw, 0);
      B.sun.setPosition(B.player.x, 26, B.player.z);
      mix(C_NIGHT_SUN, C_DAY_SUN, day, tmpC);
      mix(tmpC, C_DUSK_SUN, dusk * 0.85, tmpC);
      B.sun.light.color = tmpC;
      B.sun.light.intensity = (0.18 + day * 1.7) * (B.interiorActive && B.interiorActive() ? 0.18 : 1);
      B.sun.light.castShadows = day > 0.06;
    }
    if (B.fill) {
      B.fill.light.intensity = 0.22 + night * 0.34;
      B.fill.light.color = night > 0.4 ? C_NIGHT_FILL : C_DAY_FILL;
    }
    if (app.scene.skybox) app.scene.skyboxIntensity = 0.16 + day * 0.72;
    const fog = app.scene.fog;
    mix(C_NIGHT_FOG, C_DAY_FOG, day, tmpC);
    mix(tmpC, C_DUSK_FOG, dusk * 0.6, tmpC);
    fog.color = tmpC;
    fog.density = 0.0105 + night * 0.006;
    if (B.camEnt && B.camEnt.camera) {
      mix(C_NIGHT_FOG, C_DAY_CLEAR, day, tmpC);
      B.camEnt.camera.clearColor = tmpC;
    }
    // torches and the bonfire glow after dusk
    const glow = B.clamp(0.15 + night * 1.1 + dusk * 0.5, 0, 1.4);
    for (const t2 of P.torches) {
      if (t2.light) t2.light.light.intensity = glow * (0.55 + Math.sin(performance.now() * 0.006 + t2.seed) * 0.12);
      if (t2.mat) { t2.mat.emissiveIntensity = 0.6 + glow * 1.6; t2.mat.update(); }
    }
    if (B.bonfireLight) B.bonfireLight.light.intensity = glow * 1.1;
  }
  B.applyTime = applyTime;

  B.buildDayNight = function () {
    P.t = 0.34;
    // torches: a lit post at the plaza edge, plus the bonfire as a warm point light
    const spots = B.MOBILE ? [[-6.4, 7.2], [0.4, -12.6]] : [[-6.4, 7.2], [7.0, 8.4], [0.4, -12.6]];
    const rand = B.rng(4242);
    for (const [x, z] of spots) {
      const post = new pc.Entity('torch');
      post.addComponent('model', { type: 'cylinder' });
      post.model.material = B.mat('DarkWood');
      post.setLocalPosition(x, 1.0, z);
      post.setLocalScale(0.11, 2.0, 0.11);
      app.root.addChild(post);
      const flame = new pc.Entity('flame');
      flame.addComponent('model', { type: 'box', castShadows: false });
      const fm = new pc.StandardMaterial();
      fm.useLighting = false; fm.useFog = false;
      fm.emissive = new pc.Color().fromString('#ff8a24');
      fm.emissiveIntensity = 1.2;
      fm.diffuse = new pc.Color().fromString('#ffb347');
      fm.update();
      flame.model.material = fm;
      flame.setLocalPosition(x, 2.05, z);
      flame.setLocalScale(0.16, 0.3, 0.16);
      app.root.addChild(flame);
      const light = new pc.Entity('torchlight');
      light.addComponent('light', {
        type: 'omni', color: new pc.Color(1.0, 0.62, 0.26), intensity: 0.6, range: 9, castShadows: false
      });
      light.setLocalPosition(x, 2.1, z);
      app.root.addChild(light);
      P.torches.push({ flame: flame, mat: fm, light: light, seed: rand() * 6 });
    }
    const bl = new pc.Entity('bonfirelight');
    bl.addComponent('light', { type: 'omni', color: new pc.Color(1.0, 0.55, 0.2), intensity: 0.8, range: 11, castShadows: false });
    bl.setLocalPosition(-1.4, 1.2, 9.6);
    app.root.addChild(bl);
    B.bonfireLight = bl;
    if (el.lvlRow) el.lvlRow.style.display = 'flex';
    applyTime();
    B.dayNight = P;
  };

  /* ---------------------------------------------------------- archers */
  const ARCHER_TINT = { Armor: '#5c6b3f', Boots: '#2b1d10', Skin: '#a9714a' };
  const ARCHER_SPOTS = [{ x: -17.5, z: 6.5 }, { x: 15.5, z: -12.5 }];

  function makeBow(actor) {
    const g = new pc.Entity('bow');
    const wood = B.mat('DarkWood');
    for (const s of [-1, 1]) {
      const arm = new pc.Entity('arm');
      arm.addComponent('model', { type: 'box', castShadows: true });
      arm.model.material = wood;
      arm.setLocalScale(0.05, 0.62, 0.05);
      arm.setLocalEulerAngles(0, 0, s * 26);
      arm.setLocalPosition(0, s * 0.26, 0);
      g.addChild(arm);
    }
    const str = new pc.Entity('string');
    str.addComponent('model', { type: 'box', castShadows: false });
    const sm = new pc.StandardMaterial();
    sm.diffuse = new pc.Color(0.85, 0.82, 0.72);
    sm.useMetalness = false;
    sm.gloss = 0.2;
    sm.update();
    str.model.material = sm;
    str.setLocalScale(0.02, 1.02, 0.02);
    g.addChild(str);
    return g;
  }

  function spawnArchers() {
    P.archers = ARCHER_SPOTS.map((s, i) => {
      const actor = B.makeActor({ height: 1.76, tint: ARCHER_TINT });
      actor.root.setPosition(s.x, 0, s.z);
      const bow = makeBow(actor);
      // the bow hangs in the left hand
      let hand = null;
      B.walk(actor.model, (n) => { if (!hand && n.name && n.name.indexOf('Palm.L') === 0) hand = n; });
      if (hand) {
        // the palm sits under a skinned armature authored at 100x, so the bow's local scale
        // has to cancel the whole chain or it renders 20 m tall (the dark slab in the wide shot)
        let chain = 1;
        for (let c = hand; c; c = c.parent) chain *= Math.abs(c.getLocalScale().x) || 1;
        const k = 1 / chain;
        bow.setLocalScale(k, k, k);
        hand.addChild(bow);
      } else {
        actor.root.addChild(bow);
        bow.setLocalPosition(0.3, 1.2, 0.2);
      }
      const bar = B.makeHealthBar(1.15);
      app.root.addChild(bar);
      const a = {
        id: 'archer' + i, name: 'Raider archer', actor: actor, root: actor.root, bar: bar,
        x: s.x, y: 0, z: s.z, yaw: 0, hp: 70, maxHp: 70, radius: 0.5,
        dead: false, deadT: 0, aggro: false, hurtT: 0, stagger: 0, windup: 0,
        ai: 'archer', dmg: 12, speed: 3.0, xp: 30,
        shootCd: 1.6 + i * 0.9, aim: 0, strafe: i % 2 ? 1 : -1
      };
      if (B.enemies.indexOf(a) < 0) B.enemies.push(a);
      return a;
    });
  }

  function makeArrowMesh() {
    const e = new pc.Entity('arrow');
    e.addComponent('model', { type: 'box', castShadows: false, receiveShadows: false });
    const m = new pc.StandardMaterial();
    m.useLighting = false; m.useFog = false;
    m.emissive = new pc.Color().fromString('#ffd8a0');
    m.emissiveIntensity = 0.9;
    m.diffuse = new pc.Color().fromString('#6b4a2c');
    m.update();
    e.model.material = m;
    e.setLocalScale(0.06, 0.06, 0.62);
    app.root.addChild(e);
    e.enabled = false;
    return e;
  }

  function fireArrow(a) {
    let arrow = P.arrows.find((x) => !x.live);
    if (!arrow) {
      if (P.arrows.length > 8) return;
      arrow = { e: makeArrowMesh(), live: false, x: 0, y: 1.2, z: 0, vx: 0, vz: 0, life: 0 };
      P.arrows.push(arrow);
    }
    const pl = B.player;
    const dx = pl.x - a.x, dz = pl.z - a.z;
    const d = Math.hypot(dx, dz) || 1;
    arrow.live = true;
    arrow.life = 2.4;
    arrow.x = a.x + (dx / d) * 0.6;
    arrow.y = 1.25;
    arrow.z = a.z + (dz / d) * 0.6;
    arrow.vx = (dx / d) * 19;
    arrow.vz = (dz / d) * 19;
    arrow.e.enabled = true;
    arrow.e.setPosition(arrow.x, arrow.y, arrow.z);
    arrow.e.lookAt(new pc.Vec3(pl.x, 1.25, pl.z));
    B.sfx.swing();
  }

  function tickArrows(dt) {
    const pl = B.player;
    for (const a of P.arrows) {
      if (!a.live) continue;
      a.life -= dt;
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.e.setPosition(a.x, a.y, a.z);
      let dead = a.life <= 0;
      // an arrow stops on a hut or a wall
      for (const c of (B.colliders || [])) {
        if (!c.r) continue;
        if (Math.hypot(a.x - c.x, a.z - c.z) < c.r) { dead = true; break; }
      }
      if (!dead && !pl.dead && Math.hypot(a.x - pl.x, a.z - pl.z) < 0.75 && pl.y < 2.2) {
        B.hurtPlayer(12, a.x - a.vx, a.z - a.vz, null);
        B.particles.burst(new pc.Vec3(a.x, 1.2, a.z), '#d8b96a', 5, 2.0, 0.06);
        dead = true;
      }
      if (dead) { a.live = false; a.e.enabled = false; }
    }
  }

  B.enemyAI_archer = function (e, dt) {
    const api = B.aiApi, pl = api.player;
    const dx = pl.x - e.x, dz = pl.z - e.z;
    const dist = Math.hypot(dx, dz);
    if (!e.aggro) {
      if (dist < 21 && B.G.running) { e.aggro = true; B.showBanner('Raider archers<small>Close the distance, or roll through the arrows</small>', false, 2800); }
      else { B.play(e.actor, 'idle', 0.3); return; }
    }
    if (e.stagger > 0) { B.play(e.actor, 'idle', 0.1); return; }
    e.yaw = B.angleLerp(e.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));

    if (e.aim > 0) {
      e.aim -= dt;
      B.setActorGlow(e.actor, 0.3 + 0.3 * Math.sin(performance.now() * 0.02), 'telegraph');
      if (e.aim <= 0) { fireArrow(e); B.setActorGlow(e.actor, 0); }
      B.play(e.actor, 'idle', 0.15);
      return;
    }

    // keep the range open: back off when crowded, close up when too far, strafe otherwise
    let mx = 0, mz = 0;
    if (dist < 7.5) { mx = -dx / dist; mz = -dz / dist; }
    else if (dist > 14) { mx = dx / dist; mz = dz / dist; }
    else { mx = (-dz / dist) * e.strafe; mz = (dx / dist) * e.strafe; }
    const sp = e.speed * (dist < 7.5 ? 1.15 : 0.7);
    const solved = api.collide(e.x + mx * sp * dt, e.z + mz * sp * dt, 0.42);
    e.x = solved.x; e.z = solved.z;
    B.play(e.actor, 'walk', 0.2);

    e.shootCd -= dt;
    if (e.shootCd <= 0 && dist < 17) {
      e.aim = 0.55;
      e.shootCd = 2.6;
      B.sfx.swing();
    }
  };

  /* ---------------------------------------------------------- extra scenery */
  function buildScenery() {
    const rand = B.rng(9911);
    const root = new pc.Entity('detail');
    (B.worldRoot || app.root).addChild(root);
    const put = (name, x, z, h, rot, r) => {
      const e = B.spawn(name, { x: x, z: z, height: h, rotY: rot });
      if (!e) return;
      root.addChild(e);
      if (r) B.colliders.push({ x: x, z: z, r: r });
    };
    put('barrel', -8.0, 1.6, 0.95, 20, 0.45);
    put('barrel', 8.6, 6.0, 0.9, -30, 0.45);
    put('crate', -7.2, 5.6, 0.7, 12, 0.5);
    put('hay', 9.6, -1.2, 0.9, 60, 0.7);
    put('bench_1', -9.4, 8.6, 0.55, 96, 0.6);
    put('cart', -10.4, -8.6, 1.6, 140, 1.2);
    if (!B.MOBILE) {
      put('marketstand_1', -12.6, 2.2, 2.1, 62, 1.3);
      put('gazebo', -14.0, -2.4, 2.5, 18, 1.4);
      put('barrel', 4.2, -7.4, 0.85, 0, 0.45);
      put('crate', 4.9, -8.2, 0.65, 26, 0.5);
      put('hay', -3.2, -13.2, 0.95, 15, 0.7);
      for (let i = 0; i < 4; i++) put('rock1', 12 + rand() * 6, -18 - rand() * 6, 0.8 + rand() * 0.8, rand() * 360, 0.7);
    }
    // a low stone kerb marking the temple approach
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -13 - Math.floor(i / 2) * 3.2;
      const e = new pc.Entity('kerb');
      e.addComponent('model', { type: 'box' });
      e.model.material = B.mat('Stone_Dark');
      e.setLocalPosition(side * 2.4, 0.16, z);
      e.setLocalScale(0.5, 0.32, 2.6);
      root.addChild(e);
    }
  }

  /* ---------------------------------------------------------- wiring */
  B.buildProgress = function () {
    buildSword();
    spawnArchers();
    buildScenery();
  };

  const prevReset = B.resetContent;
  B.resetContent = function () {
    if (prevReset) prevReset();
    P.weaponTaken = false;
    if (P.sword) P.sword.enabled = true;
    P.t = 0.34;
    for (const a of P.arrows) { a.live = false; a.e.enabled = false; }
    for (const a of P.archers) {
      a.dead = false; a.deadT = 0; a.hp = a.maxHp; a.aggro = false;
      a.aim = 0; a.stagger = 0; a.shootCd = 2.0;
      const spot = ARCHER_SPOTS[P.archers.indexOf(a)] || { x: 0, z: 0 };
      a.x = spot.x; a.z = spot.z;
      a.root.enabled = true;
      a.bar.enabled = true;
      if (B.enemies.indexOf(a) < 0) B.enemies.push(a);
      B.play(a.actor, 'idle', 0);
    }
    if (B.hero && B.hero.weapon) {
      const s = B.hero.weapon.getLocalScale();
      B.hero.weapon.setLocalScale(s.x / 1.24, s.y / 1.24, s.z / 1.24);
    }
    applyTime();
  };

  const prevFlags = B.saveFlags;
  B.saveFlags = function () {
    const f = prevFlags ? prevFlags() : {};
    f.weaponTaken = P.weaponTaken;
    f.time = +P.t.toFixed(4);
    f.archers = P.archers.map((a) => (a.dead ? 1 : 0));
    return f;
  };

  const prevApply = B.applySaveFlags;
  B.applySaveFlags = function (f) {
    if (prevApply) prevApply(f);
    if (f.time !== undefined) { P.t = f.time; applyTime(); }
    if (f.weaponTaken) {
      P.weaponTaken = true;
      if (P.sword) P.sword.enabled = false;
      B.player.weapon = B.weapons.iron;
      if (B.hero && B.hero.weapon) {
        const s = B.hero.weapon.getLocalScale();
        B.hero.weapon.setLocalScale(s.x * 1.24, s.y * 1.24, s.z * 1.24);
      }
    }
    if (f.archers) {
      f.archers.forEach((d, i) => {
        const a = P.archers[i];
        if (a && d) { a.dead = true; a.hp = 0; a.bar.enabled = false; a.root.enabled = false; a.deadT = 9; }
      });
    }
  };

  const prevTick = B.tickContent;
  B.tickContent = function (dt) {
    if (prevTick) prevTick(dt);
    P.t = (P.t + dt * P.speed) % 1;
    applyTime();
    tickArrows(dt);
  };

  // pickups: the iron sword first, then whatever the content layer has
  const prevPickup = B.tryPickup;
  B.tryPickup = function () {
    if (takeSword()) return true;
    return prevPickup ? prevPickup() : false;
  };

  // archer AI hook: 30-game asks for B.enemyAI and the content layer owns the boss
  const prevAI = B.enemyAI;
  B.enemyAI = function (e, dt, api) {
    if (e.ai === 'archer') return B.enemyAI_archer(e, dt, api);
    if (prevAI) return prevAI(e, dt, api);
  };
})();
