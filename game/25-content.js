/* BHARAT - content: villager dialogue, the firewood quest, the raider chief */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;

  const C = B.content = {
    met: false, wood: 0, woodNeed: 4, bossDead: false,
    npc: null, boss: null, woods: [], ring: null, dlgOpen: false, node: null, near: false
  };

  /* ---------------------------------------------------------- quests */
  B.extraQuests = function () {
    return [
      {
        id: 'q2', active: false, done: false, got: 0, need: 4,
        title: 'Firewood for Devgarh',
        obj: 'Kamala needs four bundles of firewood from around the huts.',
        count: () => Math.min(C.wood, 4) + ' / 4 bundles',
        doneTitle: 'Firewood gathered', doneSub: 'The hearths will burn tonight.'
      },
      {
        id: 'q3', active: false, done: false, got: 0, need: 1,
        title: 'Face the raider chief',
        obj: 'The chief waits on the temple terrace. When he winds up, step out of the ring.',
        count: () => (C.bossDead ? '' : 'Raider chief alive'),
        doneTitle: 'The chief has fallen', doneSub: 'Devgarh answers to no raider.'
      }
    ];
  };

  /* ---------------------------------------------------------- the villager */
  const NPC_POS = { x: 3.6, z: 5.8 };

  function buildNpc() {
    if (C.npc) return;
    const actor = B.makeActor({ height: 1.7, tint: { Armor: '#8e4f3c', Boots: '#3b2414', Skin: '#b07a50' } });
    actor.root.setPosition(NPC_POS.x, 0, NPC_POS.z);
    actor.root.setEulerAngles(0, 208, 0);
    B.play(actor, 'idle', 0);
    C.npc = actor;
    if (B.colliders) B.colliders.push({ x: NPC_POS.x, z: NPC_POS.z, r: 0.42 });
  }

  /* ---------------------------------------------------------- firewood */
  const WOOD_POS = [[-9.6, 3.4], [11.2, 7.6], [-13.4, -6.2], [7.6, -12.4]];

  function buildWood() {
    for (const w of C.woods) if (w.e) w.e.destroy();
    C.woods = [];
    const rand = B.rng(7717);
    for (const [x, z] of WOOD_POS) {
      const e = B.spawn('hay', { x: x, z: z, height: 0.62, rotY: rand() * 360 });
      if (!e) continue;
      app.root.addChild(e);
      C.woods.push({ e: e, x: x, z: z, got: false });
    }
  }

  /* ---------------------------------------------------------- the raider chief */
  function makeRing() {
    const e = new pc.Entity('shockring');
    e.addComponent('model', { type: 'cylinder', castShadows: false, receiveShadows: false });
    const m = new pc.StandardMaterial();
    m.name = 'shockring';
    m.useLighting = false; m.useFog = false;
    m.emissive = new pc.Color().fromString('#ff3a1e');
    m.emissiveIntensity = 1.6;
    m.opacity = 0.55;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
    m.cull = pc.CULLFACE_NONE;
    m.update();
    e.model.material = m;
    e.setLocalScale(1, 0.04, 1);
    app.root.addChild(e);
    e.enabled = false;
    return e;
  }

  function buildBoss() {
    if (C.boss) return;
    const actor = B.makeActor({
      height: 2.35, weapon: 'axe', weaponLength: 1.55,
      tint: { Armor: '#4c3a2c', Boots: '#241608', Skin: '#8a5a36' }
    });
    actor.root.setPosition(0, 0, -19);
    actor.root.setEulerAngles(0, 180, 0);
    B.play(actor, 'idle', 0);
    const bar = B.makeHealthBar(2.2);
    bar.enabled = false;
    app.root.addChild(bar);
    C.boss = {
      id: 'boss', name: 'Raider Chief', actor: actor, root: actor.root, bar: bar,
      x: 0, y: 0, z: -19, yaw: 0, hp: 340, maxHp: 340, radius: 0.85,
      dead: false, deadT: 0, atkCd: 2.4, windup: 0, aggro: false, phase: 0,
      hurtT: 0, stagger: 0, boss: true, ai: 'boss', dmg: 14, speed: 2.6, xp: 120,
      heavy: 0, heavyCd: 5.5, spawned: false
    };
    C.ring = makeRing();
    C.boss.root.enabled = false;
  }

  function spawnBoss() {
    const b = C.boss;
    if (!b || b.dead || b.spawned) return;
    b.spawned = true;
    b.root.enabled = true;
    b.hp = b.maxHp;
    b.x = 0; b.z = -19; b.aggro = false; b.stagger = 0; b.windup = 0; b.heavy = 0; b.heavyCd = 5.5;
    if (B.enemies.indexOf(b) < 0) B.enemies.push(b);
    B.play(b.actor, 'idle', 0.1);
    B.showBanner('The raider chief<small>He waits on the temple terrace</small>', true, 3200);
  }

  /* ---------------------------------------------------------- dialogue tree */
  const DLG = {
    greet: {
      who: 'Kamala, village elder',
      text: () => (C.bossDead
        ? 'The chief is down and the village can breathe. Devgarh will remember the name Aryaveer.'
        : (B.G.kills >= 3
          ? 'The raiders at the fence are gone. But their chief still sits on our temple steps, and he will not leave.'
          : 'You came back to us, Aryaveer. The raiders took the grain and fouled the well. Three of them still prowl the fence.')),
      opts: () => {
        const o = [];
        if (B.G.kills < 3) o.push(['Ask about the raiders', 'raiders']);
        o.push(['What can I do for the village?', 'help']);
        if (B.G.kills >= 3 && !C.bossDead) o.push(['Tell me about their chief', 'chief']);
        o.push(['Leave', '#close']);
        return o;
      }
    },
    raiders: {
      who: 'Kamala, village elder',
      text: 'Three of them, with axes and no manners. They camp past the south fence. Strike them down and the village can sleep.',
      opts: () => [['I will drive them out', 'thanks'], ['What else needs doing?', 'help']]
    },
    help: {
      who: 'Kamala, village elder',
      text: () => (C.wood >= 4
        ? 'You already brought the wood. Four bundles, stacked by the well. Bless you.'
        : 'Two things, if your arm is strong. Four bundles of firewood from around the huts, and when your nerve is ready, the chief himself.'),
      opts: () => {
        const o = [];
        if (C.wood < 4) o.push(['I will gather the firewood', 'wood']);
        if (B.G.kills >= 3 && !C.bossDead) o.push(['I will face the chief', 'chief']);
        o.push(['Not yet', '#close']);
        return o;
      }
    },
    wood: {
      who: 'Kamala, village elder',
      text: 'Four bundles. They lie by the huts, north and west of the well. Bring them and our hearths will burn tonight.',
      opts: () => [['I will bring them', '#close'], ['What about the chief?', 'chief']],
      onOpen: () => {
        const q = B.questById('q2');
        if (q && !q.done) { q.active = true; B.updateHud(); }
      }
    },
    chief: {
      who: 'Kamala, village elder',
      text: 'He is called Bhima of the Broken Axe. He raises that axe high before he brings it down. When you see him lift it, step out of the ring.',
      opts: () => [['I am ready', '#close'], ['Not yet', '#close']],
      onOpen: () => {
        const q = B.questById('q3');
        if (q && !q.done) { q.active = true; spawnBoss(); B.updateHud(); }
      }
    },
    thanks: {
      who: 'Kamala, village elder',
      text: 'Go with the sun on your back. And Aryaveer, when he lifts that axe, do not be standing close.',
      opts: () => [['I will be back', '#close']]
    }
  };

  function renderDlg(id) {
    const node = DLG[id];
    if (!node) return closeDlg();
    C.dlgOpen = true;
    C.node = id;
    if (node.onOpen) node.onOpen();
    el.dlgWho.textContent = node.who;
    el.dlgSay.textContent = typeof node.text === 'function' ? node.text() : node.text;
    el.dlgOpts.innerHTML = '';
    for (const [label, next] of node.opts()) {
      const b = document.createElement('button');
      b.className = 'opt';
      b.textContent = label;
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (next === '#close') closeDlg();
        else renderDlg(next);
      });
      el.dlgOpts.appendChild(b);
    }
    el.dlg.classList.add('on');
    if (el.talkb) el.talkb.classList.remove('on');
  }

  function closeDlg() {
    C.dlgOpen = false; C.node = null;
    el.dlg.classList.remove('on');
  }
  B.dialogOpen = () => C.dlgOpen;
  B.closeDialog = closeDlg;

  B.tryTalk = function () {
    if (C.dlgOpen) { closeDlg(); return true; }
    if (!C.npc) return false;
    const d = Math.hypot(C.npc.root.getPosition().x - B.player.x, C.npc.root.getPosition().z - B.player.z);
    if (d > 3.4) return false;
    C.met = true;
    renderDlg('greet');
    B.saveNow();
    return true;
  };

  B.tryPickup = function () {
    for (const w of C.woods) {
      if (w.got) continue;
      if (Math.hypot(w.x - B.player.x, w.z - B.player.z) < 2.0) {
        const q = B.questById('q2');
        if (!q || q.done || !q.active) return false;
        w.got = true;
        C.wood++;
        if (w.e) { w.e.destroy(); w.e = null; }
        B.particles.burst(new pc.Vec3(w.x, 0.5, w.z), '#d8b96a', 8, 2.6, 0.08);
        B.sfx.block();
        B.spawnDamage(new pc.Vec3(w.x, 1.4, w.z), 'Firewood', 'heal');
        if (C.wood >= 4) B.completeQuest(q);
        else B.updateHud();
        B.saveNow();
        return true;
      }
    }
    return false;
  };

  /* ---------------------------------------------------------- boss AI */
  B.enemyAI = function (e, dt) {
    if (e.ai !== 'boss') return;
    const api = B.aiApi, P = api.player;
    const dx = P.x - e.x, dz = P.z - e.z;
    const dist = Math.hypot(dx, dz);
    if (!e.aggro) {
      if (dist < 24 && B.G.running) {
        e.aggro = true;
        B.showBanner('Bhima of the Broken Axe<small>Watch the axe lift</small>', true, 3000);
        if (el.bossbar) { el.bossName.textContent = 'Raider Chief'; el.bossbar.classList.add('on'); }
      } else {
        B.play(e.actor, 'idle', 0.3);
        return;
      }
    }
    if (e.stagger > 0) {
      B.play(e.actor, 'idle', 0.1);
      return;
    }

    e.yaw = B.angleLerp(e.yaw, Math.atan2(dx, dz), Math.min(1, dt * 6));

    if (e.heavy > 0) {
      // telegraphed heavy: the ring on the ground shows exactly where the blow lands
      e.heavy -= dt;
      const t = 1 - Math.max(0, e.heavy) / 1.15;
      B.setActorGlow(e.actor, 0.35 + 0.4 * Math.sin(t * 26), 'telegraph');
      if (C.ring) {
        C.ring.enabled = true;
        C.ring.setPosition(e.x, 0.06, e.z);
        const r = 0.6 + t * 3.1;
        C.ring.setLocalScale(r, 0.04, r);
        C.ring.model.material.opacity = 0.18 + t * 0.42;
        C.ring.model.material.update();
      }
      if (e.heavy <= 0) {
        if (C.ring) C.ring.enabled = false;
        B.setActorGlow(e.actor, 0);
        B.shake(0.3, 0.18);
        api.particles.burst(new pc.Vec3(e.x, 0.2, e.z), '#c9ad86', 16, 5.2, 0.12);
        api.particles.burst(new pc.Vec3(e.x, 0.2, e.z), '#8a6a4a', 10, 4.0, 0.1);
        B.sfx.hit();
        if (dist < 3.9 && !P.dead) api.hurtPlayer(26, e.x, e.z, e);
      }
      return;
    }

    e.atkCd -= dt;
    e.heavyCd -= dt;
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0 && dist < 3.2 && !P.dead) api.hurtPlayer(e.dmg, e.x, e.z, e);
      return;
    }
    if (e.heavyCd <= 0 && dist < 7.5) {
      e.heavy = 1.15;
      e.heavyCd = 8.5;
      e.windup = 0;
      B.play(e.actor, 'attack', 0.08);
      B.sfx.swing();
      return;
    }
    if (dist > 2.6) {
      const nx = dx / (dist || 1), nz = dz / (dist || 1);
      const solved = api.collide(e.x + nx * e.speed * dt, e.z + nz * e.speed * dt, 0.55);
      e.x = solved.x; e.z = solved.z;
      B.play(e.actor, 'walk', 0.2);
    } else if (e.atkCd <= 0) {
      e.windup = 0.55;
      e.atkCd = 2.2;
      B.play(e.actor, 'attack', 0.08);
    } else {
      B.play(e.actor, 'idle', 0.2);
    }
  };

  /* ---------------------------------------------------------- events */
  B.onQuestComplete = function (q) {
    if (q.id === 'q1') {
      const q3 = B.questById('q3');
      if (q3 && !q3.done) { q3.active = true; spawnBoss(); }
      B.updateHud();
    }
  };

  B.afterKill = function (e) {
    if (!e.boss) return;
    C.bossDead = true;
    if (el.bossbar) el.bossbar.classList.remove('on');
    if (C.ring) C.ring.enabled = false;
    B.setActorGlow(e.actor, 0);
    B.particles.burst(new pc.Vec3(e.x, 1.2, e.z), '#e8a020', 18, 5.0, 0.14);
    B.shake(0.35, 0.2);
    const q3 = B.questById('q3');
    if (q3) B.completeQuest(q3, false);
    B.showBanner('Bhima is down<small>The temple steps belong to Devgarh again</small>', true, 5200);
    B.saveNow();
  };

  /* ---------------------------------------------------------- save flags */
  B.saveFlags = function () {
    return { met: C.met, wood: C.wood, bossDead: C.bossDead, woodGot: C.woods.map((w) => (w.got ? 1 : 0)) };
  };
  B.applySaveFlags = function (f) {
    C.met = !!f.met;
    C.wood = f.wood || 0;
    C.bossDead = !!f.bossDead;
    if (f.woodGot) f.woodGot.forEach((g, i) => { if (C.woods[i] && g) { C.woods[i].got = true; if (C.woods[i].e) { C.woods[i].e.destroy(); C.woods[i].e = null; } } });
    const q3 = B.questById('q3');
    if (q3 && q3.active && !q3.done && !C.bossDead) spawnBoss();
    if (q3 && C.bossDead) q3.done = true;
  };

  /* ---------------------------------------------------------- per-frame */
  B.tickContent = function (dt) {
    const P = B.player;
    // talk prompt
    if (C.npc) {
      const d = Math.hypot(C.npc.root.getPosition().x - P.x, C.npc.root.getPosition().z - P.z);
      const near = d < 3.4;
      if (near !== C.near) {
        C.near = near;
        if (el.talkb) el.talkb.classList.toggle('on', near && !C.dlgOpen);
        if (el.prompt) {
          el.prompt.textContent = near ? (el.prompt.dataset.touch === '1' ? '' : 'E  Talk to Kamala') : '';
          el.prompt.classList.toggle('on', near && !C.dlgOpen);
        }
      }
      // the villager turns to face the hero
      if (near) {
        const ty = Math.atan2(P.x - C.npc.root.getPosition().x, P.z - C.npc.root.getPosition().z);
        const cur = C.npc.root.getEulerAngles().y;
        C.npc.root.setEulerAngles(0, B.angleLerp(cur * 0.01745, ty + Math.PI, Math.min(1, dt * 4)) * 57.2958, 0);
      }
    }
    // boss bar follows the fight
    if (el.bossbar && C.boss && !C.bossDead) {
      const b = C.boss;
      if (b.aggro && !b.dead && B.G.running) {
        el.bossbar.classList.add('on');
        el.bossfill.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
      } else if (!b.aggro) {
        el.bossbar.classList.remove('on');
      }
    }
    // the chief's ring fades out when it is not being used
    if (C.ring && C.ring.enabled && (!C.boss || C.boss.heavy <= 0)) C.ring.enabled = false;
  };

  /* ---------------------------------------------------------- build + reset */
  B.buildContent = function () {
    buildNpc();
    buildWood();
    buildBoss();
  };

  B.resetContent = function () {
    C.met = false; C.wood = 0; C.bossDead = false;
    C.dlgOpen = false;
    if (el.dlg) el.dlg.classList.remove('on');
    if (el.bossbar) el.bossbar.classList.remove('on');
    if (C.boss) {
      C.boss.dead = false; C.boss.hp = C.boss.maxHp; C.boss.spawned = false;
      C.boss.aggro = false; C.boss.heavy = 0; C.boss.windup = 0; C.boss.stagger = 0;
      C.boss.root.enabled = false;
      const i = B.enemies.indexOf(C.boss);
      if (i >= 0) B.enemies.splice(i, 1);
      B.play(C.boss.actor, 'idle', 0);
    }
    if (C.ring) C.ring.enabled = false;
    buildWood();
  };
})();
