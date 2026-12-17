/* BHARAT - houses: doors you can open, and small interiors you can walk around in */
'use strict';
(function () {
  const B = window.B, pc = B.pc, app = B.app, el = B.el;
  const D = B.doors = { list: [], active: null, room: null, fadeT: 0, inside: false };

  // the two houses closest to the plaza, with the door on the side that faces the village
  const HOUSES = [
    { id: 'h1', x: 5.8, z: 14.4 },
    { id: 'h3', x: 15.9, z: 1.67 }
  ];
  const DOOR_Y = 1.02;

  function makeLeafMat() {
    const m = new pc.StandardMaterial();
    m.name = 'doorleaf';
    m.useMetalness = true;
    m.metalness = 0.05;
    m.gloss = 0.22;
    m.diffuse = new pc.Color().fromString('#6b4326');
    const w = B.tex && B.tex.wood;
    if (w) {
      m.diffuseMap = w.color;
      m.diffuseMapTiling = new pc.Vec2(1, 2);
      if (w.normal) { m.normalMap = w.normal; m.normalMapTiling = new pc.Vec2(1, 2); m.bumpiness = 1; }
      if (w.gloss) { m.glossMap = w.gloss; m.glossMapTiling = new pc.Vec2(1, 2); m.glossInvert = true; }
    }
    m.update();
    return m;
  }

  function buildDoor(h, index) {
    const len = Math.hypot(h.x, h.z) || 1;
    const dirX = -h.x / len, dirZ = -h.z / len;         // towards the village centre
    const px = h.x + dirX * 2.6, pz = h.z + dirZ * 2.6;
    const yaw = Math.atan2(dirX, dirZ) * 57.2958;

    const pivot = new pc.Entity('door' + index);
    pivot.setPosition(px, DOOR_Y, pz);
    pivot.setEulerAngles(0, yaw, 0);
    app.root.addChild(pivot);

    const leaf = new pc.Entity('leaf');
    leaf.addComponent('model', { type: 'box' });
    leaf.model.material = makeLeafMat();
    leaf.setLocalScale(0.86, 1.94, 0.08);
    leaf.setLocalPosition(0.45, 0, 0);
    leaf.model.castShadows = true;
    pivot.addChild(leaf);

    // frame posts and a lintel, so the doorway reads as a doorway
    const frameMat = B.mat('DarkWood');
    for (const s of [-1, 1]) {
      const post = new pc.Entity('post');
      post.addComponent('model', { type: 'box' });
      post.model.material = frameMat;
      post.setLocalScale(0.16, 2.15, 0.16);
      post.setLocalPosition(px + Math.cos(yaw * 0.01745) * s * 0.52, DOOR_Y, pz - Math.sin(yaw * 0.01745) * s * 0.52);
      app.root.addChild(post);
    }
    const lintel = new pc.Entity('lintel');
    lintel.addComponent('model', { type: 'box' });
    lintel.model.material = frameMat;
    lintel.setLocalScale(1.25, 0.16, 0.2);
    lintel.setPosition(px, DOOR_Y + 1.06, pz);
    lintel.setEulerAngles(0, yaw, 0);
    app.root.addChild(lintel);

    return { id: h.id, x: px, z: pz, yaw: yaw, pivot: pivot, leaf: leaf, open: 0, target: 0, house: h, insideDoor: null };
  }

  /* ---------------------------------------------------------- the interior */
  const ROOM = { w: 8.4, d: 7.2, h: 3.6 };

  function box(parent, sx, sy, sz, x, y, z, mat, cast) {
    const e = new pc.Entity('r');
    e.addComponent('model', { type: 'box' });
    e.model.material = mat;
    e.setLocalScale(sx, sy, sz);
    e.setLocalPosition(x, y, z);
    e.model.castShadows = cast !== false;
    e.model.receiveShadows = true;
    parent.addChild(e);
    return e;
  }

  function buildRoom(houseId) {
    const root = new pc.Entity('interior_' + houseId);
    root.enabled = false;
    app.root.addChild(root);

    const plaster = B.mat('Plaster');
    const wood = B.mat('Wood');
    const stone = B.mat('Stone');
    const dark = B.mat('DarkWood');

    box(root, ROOM.w, 0.2, ROOM.d, 0, -0.1, 0, stone, false);                  // floor
    box(root, ROOM.w, 0.18, ROOM.d, 0, ROOM.h, 0, dark, true);                 // ceiling
    box(root, ROOM.w, ROOM.h, 0.2, 0, ROOM.h / 2, -ROOM.d / 2, plaster);       // back wall
    box(root, 0.2, ROOM.h, ROOM.d, -ROOM.w / 2, ROOM.h / 2, 0, plaster);       // left
    box(root, 0.2, ROOM.h, ROOM.d, ROOM.w / 2, ROOM.h / 2, 0, plaster);        // right
    // front wall, split around a doorway
    const gap = 1.3, sideW = (ROOM.w - gap) / 2;
    box(root, sideW, ROOM.h, 0.2, -(gap / 2 + sideW / 2), ROOM.h / 2, ROOM.d / 2, plaster);
    box(root, sideW, ROOM.h, 0.2, (gap / 2 + sideW / 2), ROOM.h / 2, ROOM.d / 2, plaster);
    box(root, gap, 0.5, 0.2, 0, ROOM.h - 0.25, ROOM.d / 2, plaster);

    // beams across the ceiling
    for (let i = -1; i <= 1; i++) box(root, ROOM.w, 0.16, 0.18, 0, ROOM.h - 0.12, i * 2.2, wood);

    // furniture: table, two stools, a bed, a chest, a hearth, a pot
    box(root, 2.0, 0.1, 1.0, -1.6, 0.78, -1.9, wood);
    for (const [dx, dz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) box(root, 0.1, 0.78, 0.1, -1.6 + dx, 0.39, -1.9 + dz, dark);
    box(root, 0.5, 0.5, 0.5, -0.4, 0.25, -1.4, dark);
    box(root, 0.5, 0.5, 0.5, 0.4, 0.25, -1.4, dark);
    box(root, 1.1, 0.16, 2.2, 2.9, 0.42, -1.4, wood);                          // bed frame
    box(root, 1.0, 0.22, 2.0, 2.9, 0.58, -1.4, B.mat('Beige'));                // bedding
    box(root, 1.0, 0.5, 0.7, 3.0, 0.25, 1.6, dark);                            // chest
    box(root, 0.9, 0.16, 0.9, -3.2, 0.08, 1.9, stone);                          // hearth base
    const fire = box(root, 0.42, 0.3, 0.42, -3.2, 0.3, 1.9, B.mat('Fire'), false);
    fire.model.castShadows = false;

    const light = new pc.Entity('hearthlight');
    light.addComponent('light', { type: 'omni', color: new pc.Color(1.0, 0.62, 0.3), intensity: 1.5, range: 13, castShadows: false });
    light.setLocalPosition(-3.0, 1.4, 1.7);
    root.addChild(light);
    const lamp = new pc.Entity('lamp');
    lamp.addComponent('light', { type: 'omni', color: new pc.Color(1.0, 0.86, 0.66), intensity: 0.9, range: 14, castShadows: false });
    lamp.setLocalPosition(0, 2.9, 0);
    root.addChild(lamp);

    // the inside face of the front door, and the trigger to step back out
    const insideDoor = new pc.Entity('innerdoor');
    insideDoor.addComponent('model', { type: 'box' });
    insideDoor.model.material = makeLeafMat();
    insideDoor.setLocalScale(1.2, 2.1, 0.09);
    insideDoor.setLocalPosition(0, 1.05, ROOM.d / 2 + 0.02);
    root.addChild(insideDoor);

    return { root: root, houseId: houseId, doorX: 0, doorZ: ROOM.d / 2, light: light };
  }

  function setVillageVisible(on) {
    if (B.worldRoot) B.worldRoot.enabled = on;
    const hide = (e) => { if (e && e.root) e.root.enabled = on && !e.dead; };
    for (const e of B.enemies) hide(e);
    if (B.content && B.content.npc) B.content.npc.root.enabled = on;
    if (B.content && B.content.ring) B.content.ring.enabled = false;
    if (B.flag) B.flag.enabled = on;
  }

  D.busy = false;
  function fade(mid) {
    if (D.busy) return;
    D.busy = true;
    setTimeout(() => { D.busy = false; }, 520);
    if (!el.fade) { mid(); return; }
    el.fade.classList.add('on');
    setTimeout(() => {
      mid();
      setTimeout(() => el.fade.classList.remove('on'), 60);
    }, 220);
  }

  function enter(door) {
    if (D.inside) return;
    fade(() => {
      D.inside = true;
      D.active = door;
      setVillageVisible(false);
      if (!D.room || D.room.houseId !== door.id) {
        if (D.room) { D.room.root.destroy(); D.room = null; }
        D.room = buildRoom(door.id);
      }
      D.room.root.enabled = true;
      const pl = B.player;
      pl.x = 0; pl.z = -0.2; pl.y = 0; pl.vy = 0; pl.onGround = true;
      pl.yaw = Math.PI;
      D.savedDist = B.cam.dist;
      B.cam.dist = 5.2;
      B.cam.pitch = 0.42;
      B.cam.yaw = pl.yaw + Math.PI;          // look into the room from the doorway side
      if (B.camTargetSet) B.camTargetSet();
      B.showBanner('Inside the house<small>Walk to the door to leave</small>', false, 2000);
      B.saveNow();
    });
  }

  function exit() {
    if (!D.inside || !D.active) return;
    const door = D.active;
    fade(() => {
      D.inside = false;
      if (D.room) D.room.root.enabled = false;
      setVillageVisible(true);
      const pl = B.player;
      pl.x = door.x + Math.sin(door.yaw * 0.01745) * 1.4;
      pl.z = door.z + Math.cos(door.yaw * 0.01745) * 1.4;
      pl.y = 0; pl.vy = 0; pl.onGround = true;
      pl.yaw = Math.atan2(Math.sin(door.yaw * 0.01745), Math.cos(door.yaw * 0.01745)) + Math.PI;
      B.cam.dist = D.savedDist || 8.6;
      B.cam.pitch = B.MOBILE ? 0.38 : 0.34;
      B.cam.yaw = pl.yaw + Math.PI;
      if (B.camTargetSet) B.camTargetSet();
      D.active = null;
      B.saveNow();
    });
  }

  /* ---------------------------------------------------------- camera bounds */
  B.clampCamera = function (pos) {
    if (!D.inside) return;
    pos.x = B.clamp(pos.x, -ROOM.w / 2 + 0.55, ROOM.w / 2 - 0.55);
    pos.z = B.clamp(pos.z, -ROOM.d / 2 + 0.55, ROOM.d / 2 - 0.55);
    pos.y = B.clamp(pos.y, 1.0, ROOM.h - 0.5);
  };
  B.interiorActive = () => D.inside;

  /* ---------------------------------------------------------- per frame */
  function nearestDoor() {
    const pl = B.player;
    let best = null, bd = 1e9;
    for (const d of D.list) {
      const dist = Math.hypot(d.x - pl.x, d.z - pl.z);
      if (dist < 2.6 && dist < bd) { bd = dist; best = d; }
    }
    return best;
  }

  function tickDoors(dt) {
    for (const d of D.list) {
      if (Math.abs(d.open - d.target) > 0.5) {
        d.open += (d.target - d.open) * Math.min(1, dt * 7);
        d.pivot.setEulerAngles(0, d.yaw - d.open, 0);
      }
    }
    if (D.inside) {
      // the inside door and the walk-out trigger
      if (D.room) {
        const pl = B.player;
        const atDoor = Math.abs(pl.x) < 0.9 && pl.z > ROOM.d / 2 - 1.2;
        if (el.prompt) {
          el.prompt.textContent = atDoor ? 'E  Leave the house' : '';
          el.prompt.classList.toggle('on', atDoor);
        }
        if (el.talkb) el.talkb.classList.toggle('on', atDoor);
        if (atDoor && pl.z > ROOM.d / 2 - 0.75) exit();
      }
      return;
    }
    const d = nearestDoor();
    D.near = d;
    if (el.prompt && !(B.content && B.content.near)) {
      el.prompt.textContent = d ? (d.open > 45 ? 'E  Go inside' : 'E  Open the door') : '';
      el.prompt.classList.toggle('on', !!d);
    }
    if (el.talkb && !(B.content && B.content.near)) el.talkb.classList.toggle('on', !!d);
    if (d && d.open > 45) {
      // an open door is an entrance: walking through it takes you in
      const pl = B.player;
      if (Math.hypot(d.x - pl.x, d.z - pl.z) < 1.05) enter(d);
    }
  }

  /* ---------------------------------------------------------- hooks */
  B.tryTalk = (function (prev) {
    return function () {
      if (D.inside) { exit(); return true; }
      const d = nearestDoor();
      if (d && (!B.content || !B.content.near)) {
        if (d.open > 45) enter(d);
        else { d.target = 100; B.sfx.block(); B.saveNow(); }
        return true;
      }
      return prev ? prev() : false;
    };
  })(B.tryTalk);

  const prevTick = B.tickContent;
  B.tickContent = function (dt) {
    if (prevTick) prevTick(dt);
    tickDoors(dt);
  };

  const prevFlags = B.saveFlags;
  B.saveFlags = function () {
    const f = prevFlags ? prevFlags() : {};
    f.house = D.inside && D.active ? D.active.id : null;
    f.doors = D.list.map((d) => (d.open > 45 ? 1 : 0));
    return f;
  };

  const prevApply = B.applySaveFlags;
  B.applySaveFlags = function (f) {
    if (prevApply) prevApply(f);
    if (f.doors) f.doors.forEach((o, i) => { if (D.list[i] && o) { D.list[i].open = 100; D.list[i].target = 100; D.list[i].pivot.setEulerAngles(0, D.list[i].yaw - 100, 0); } });
    if (f.house) {
      const d = D.list.find((x) => x.id === f.house);
      if (d) { D.inside = false; enter(d); }
    }
  };

  const prevReset = B.resetContent;
  B.resetContent = function () {
    if (prevReset) prevReset();
    if (D.inside) { D.inside = false; if (D.room) D.room.root.enabled = false; setVillageVisible(true); }
    D.active = null;
    for (const d of D.list) { d.open = 0; d.target = 0; d.pivot.setEulerAngles(0, d.yaw, 0); }
    if (B.cam) { B.cam.dist = B.MOBILE ? 9.6 : 8.6; }
  };

  const prevBuild = B.buildProgress;
  B.buildProgress = function () {
    if (prevBuild) prevBuild();
    D.list = HOUSES.map((h, i) => buildDoor(h, i));
  };
})();
