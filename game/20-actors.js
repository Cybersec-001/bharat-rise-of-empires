/* BHARAT - actors: rigged knight with blended animation, weapons, health bars, particles */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app;

  // clip names inside Quaternius' KnightCharacter rig
  const CLIPS = {
    idle: 'HumanArmature|Idle_swordRight',
    walk: 'HumanArmature|Walking',
    run: 'HumanArmature|Run',
    attack: 'HumanArmature|Run_swordAttack',
    jump: 'HumanArmature|Jump',
    roll: 'HumanArmature|Roll_sword',
    block: 'HumanArmature|Idle_swordLeft',
    death: 'HumanArmature|Death'
  };
  const ONESHOT = { attack: 1, death: 1, jump: 1, roll: 1 };
  // weapon sits in the right palm; tune here if the grip looks wrong
  const WEAPON_OFFSET = { x: 0, y: 0, z: 0.02, rx: 0, ry: 0, rz: 0 };

  B.actors = [];

  function play(actor, state, blend) {
    if (!actor || !actor.anim) return;
    if (actor.state === state) return;
    const layer = actor.layer;
    if (!layer) return;
    try {
      if (layer.transition) layer.transition(state, blend === undefined ? 0.18 : blend);
      else layer.play(state, blend === undefined ? 0.18 : blend);
      actor.state = state;
    } catch (e) { /* keep the last pose */ }
  }
  B.play = play;

  B.makeActor = function (cfg) {
    cfg = cfg || {};
    const res = B.res.knight;
    const ent = res.instantiateRenderEntity();

    // per-actor material clones so raiders can be tinted without touching the hero
    const clones = {};
    const tint = cfg.tint || {};
    B.walk(ent, (n) => {
      if (!n.render) return;
      n.render.castShadows = true;
      n.render.receiveShadows = true;
      const mi = n.render.meshInstances;
      for (let i = 0; i < mi.length; i++) {
        const src = mi[i].material;
        if (!src || !src.name) continue;
        let m = clones[src.name];
        if (!m) {
          m = B.mat(src.name).clone();
          if (tint[src.name]) {
            m.diffuse = new pc.Color().fromString(tint[src.name]);
            m.update();
          }
          m._baseEmissive = m.emissive ? m.emissive.clone() : new pc.Color(0, 0, 0);
          m._baseEmissiveIntensity = m.emissiveIntensity || 0;
          clones[src.name] = m;
        }
        mi[i].material = m;
      }
    });

    const b = B.manifest.knight.bounds;
    const s = (cfg.height || 1.78) / (b[4] - b[1]);
    const holder = new pc.Entity('actor');
    holder.addChild(ent);
    ent.setLocalPosition(-(b[0] + b[3]) / 2, -b[1], -(b[2] + b[5]) / 2);
    holder.setLocalScale(s, s, s);
    app.root.addChild(holder);

    ent.addComponent('anim', { activate: true });
    const layer = ent.anim.baseLayer;
    const byName = {};
    res.animations.forEach((a) => { byName[a.name] = a; });
    Object.keys(CLIPS).forEach((state) => {
      const clip = byName[CLIPS[state]];
      if (!clip) return;
      if (ONESHOT[state] && clip.resource) clip.resource.looping = false;
      ent.anim.assignAnimation(state, clip.resource);
    });

    const actor = {
      root: holder, model: ent, anim: ent.anim, layer: layer,
      mats: clones, state: null, cfg: cfg
    };

    // weapon in the right hand
    if (cfg.weapon) {
      let palm = ent.findByName('Palm.R');
      if (!palm) B.walk(ent, (n) => { if (!palm && n.name && n.name.indexOf('Palm.R') === 0) palm = n; });
      const w = B.spawn(cfg.weapon, { height: cfg.weaponLength || 1.1, cast: true });
      if (palm && w) {
        // the armature is authored at 100x and the actor holder scales that down,
        // so compensate explicitly instead of trusting an unsynced world matrix
        const target = (cfg.weaponLength || 1.1) / (B.manifest[cfg.weapon].bounds[4] - B.manifest[cfg.weapon].bounds[1]);
        const k = target / (100 * s);
        w.setLocalScale(k, k, k);
        w.setLocalEulerAngles(WEAPON_OFFSET.rx, WEAPON_OFFSET.ry, WEAPON_OFFSET.rz);
        w.setLocalPosition(WEAPON_OFFSET.x, WEAPON_OFFSET.y, WEAPON_OFFSET.z);
        palm.addChild(w);
        actor.weapon = w;
      }
    }

    play(actor, 'idle', 0);
    B.actors.push(actor);
    return actor;
  };

  /* ---------------------------------------------------------- hit flash */
  const GLOW_A = new pc.Color().fromString('#ffb070');
  const GLOW_B = new pc.Color().fromString('#ff3b22');
  const GLOW_W = new pc.Color().fromString('#ffffff');
  // k is 0..1: 0 restores the material's own emissive, 1 is a full white-hot flash
  B.setActorGlow = function (actor, k, kind) {
    if (!actor || !actor.mats) return;
    if (actor._glow !== undefined && Math.abs(actor._glow - k) < 0.015) return;
    actor._glow = k;
    const c = kind === 'telegraph' ? GLOW_B : (kind === 'parry' ? GLOW_W : GLOW_A);
    for (const key in actor.mats) {
      const m = actor.mats[key];
      if (!m._baseEmissive) continue;
      if (k <= 0.001) {
        m.emissive = m._baseEmissive.clone();
        m.emissiveIntensity = m._baseEmissiveIntensity;
      } else {
        m.emissive = c;
        m.emissiveIntensity = 0.35 + k * 2.4;
      }
      m.update();
    }
  };

  /* ---------------------------------------------------------- health bar */
  B.makeHealthBar = function (width) {
    const g = new pc.Entity('bar');
    const bg = new pc.Entity('bg');
    bg.addComponent('model', { type: 'box', castShadows: false });
    const bgm = new pc.StandardMaterial();
    bgm.useLighting = false; bgm.useFog = false; bgm.diffuse = new pc.Color(0.06, 0.04, 0.02);
    bgm.update();
    bg.model.material = bgm;
    bg.setLocalScale(width, 0.11, 0.02);
    g.addChild(bg);
    const fill = new pc.Entity('fill');
    fill.addComponent('model', { type: 'box', castShadows: false });
    const fm = new pc.StandardMaterial();
    fm.useLighting = false; fm.useFog = false; fm.diffuse = new pc.Color().fromString('#d8452a');
    fm.update();
    fill.model.material = fm;
    fill.setLocalScale(width - 0.05, 0.065, 0.03);
    g.addChild(fill);
    g.fill = fill; g.fillMat = fm; g.barWidth = width - 0.05;
    return g;
  };

  /* ---------------------------------------------------------- particles */
  B.Particles = function () {
    this.items = [];
    this.mats = {};
  };
  B.Particles.prototype.mat = function (hex) {
    if (this.mats[hex]) return this.mats[hex];
    const m = new pc.StandardMaterial();
    m.diffuse = new pc.Color().fromString(hex);
    m.useLighting = false; m.useFog = false;
    m.blendType = pc.BLEND_NORMAL; m.depthWrite = false;
    m.update();
    this.mats[hex] = m;
    return m;
  };
  B.Particles.prototype.burst = function (pos, hex, count, power, size) {
    count = count || 8; power = power || 4;
    for (let i = 0; i < count; i++) {
      const e = new pc.Entity('p');
      e.addComponent('model', { type: 'box', castShadows: false });
      e.model.material = this.mat(hex);
      const sc = (size || 0.1) * (0.6 + Math.random() * 0.8);
      e.setLocalScale(sc, sc, sc);
      e.setLocalPosition(pos.x, pos.y, pos.z);
      app.root.addChild(e);
      this.items.push({
        e: e,
        v: new pc.Vec3((Math.random() - 0.5) * power, Math.random() * power * 0.7 + 1.2, (Math.random() - 0.5) * power),
        life: 0.55 + Math.random() * 0.45, max: 1.0, floor: 0.05
      });
    }
  };
  B.Particles.prototype.update = function (dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      p.v.y -= 11 * dt;
      const pos = p.e.getLocalPosition();
      const ny = Math.max(p.floor, pos.y + p.v.y * dt);
      p.e.setLocalPosition(pos.x + p.v.x * dt, ny, pos.z + p.v.z * dt);
      if (ny <= p.floor + 0.01) { p.v.x *= 0.55; p.v.z *= 0.55; p.v.y = Math.abs(p.v.y) * 0.28; }
      p.e.rotateLocal(dt * 220, dt * 160, 0);
      const k = Math.max(0, Math.min(1, p.life / p.max));
      p.e.setLocalScale(p.e.getLocalScale().x * 0.995, p.e.getLocalScale().y * 0.995, p.e.getLocalScale().z * 0.995);
      p.e.enabled = k > 0.02;
      if (p.life <= 0) { p.e.destroy(); this.items.splice(i, 1); }
    }
  };
})();
