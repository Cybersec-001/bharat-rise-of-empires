/* BHARAT art - sword grip: the hand must hold the hilt, and the blade must be sword-sized.
   The palm sits under a skinned armature, so its accumulated scale is not a reliable
   multiplier. Instead the weapon is driven in world space from the palm each frame:
   exact length, exact position, no unit guessing. */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  // metres from the pommel to where the fist closes, and a small twist so the blade
  // leaves the hand at the angle the idle clip was authored for
  const GRIP_Y = 0.13;
  // the palm's own +Y runs down the arm, so an unrotated blade points at the ground and
  // through it; a half turn brings the blade up out of the cobbles
  const TWIST = { x: 165, y: 0, z: 0 };

  function fix(actor) {
    if (!actor || !actor.weapon || !actor.cfg || !actor.cfg.weapon) return false;
    const palm = actor.model.findByName('Palm.R');
    if (!palm) return false;
    const w = actor.weapon;
    const b = B.manifest[actor.cfg.weapon].bounds;
    const dy = b[4] - b[1];
    const len = actor.cfg.weaponLength || 1.1;

    // own the weapon in world space: its holder scale is now the only scale that matters
    B.app.root.addChild(w);
    w.setLocalScale(len / dy, len / dy, len / dy);
    // the model's origin is its base, so lift it by the grip distance along its own axis
    const grip = new pc.Vec3(0, -GRIP_Y, 0);
    const palmPos = new pc.Vec3();
    const palmQuat = new pc.Quat();

    // 'postupdate' never fires in this PlayCanvas build (measured: 0 in 1.5 s, while 'update'
    // fires every frame), which is why the earlier version of this step did nothing at all
    B.app.on('update', function () {
      if (!palm.enabled || !actor.root.enabled) { w.enabled = false; return; }
      w.enabled = true;
      // WORLD transform: getPosition()/getEulerAngles() are local to the armature, and using
      // them put the blade at the world origin instead of in the fist
      const wt = palm.getWorldTransform();
      wt.getTranslation(palmPos);
      // pc.Mat4 has no getRotation() in this build - that threw every frame and is why the
      // step appeared to do nothing. Build the quaternion straight from the matrix instead.
      palmQuat.setFromMat4(wt);
      const e = palmQuat.getEulerAngles();
      w.setPosition(palmPos.x, palmPos.y, palmPos.z);
      w.setEulerAngles(e.x + TWIST.x, e.y + TWIST.y, e.z + TWIST.z);
      // offset along the blade's own up axis, so the fist closes on the hilt
      const m = w.getWorldTransform();
      const up = new pc.Vec3(0, 1, 0);
      m.transformVector(up, up);
      w.setPosition(palmPos.x - up.x * GRIP_Y, palmPos.y - up.y * GRIP_Y, palmPos.z - up.z * GRIP_Y);
    });
    return true;
  }

  B.artStep('30-hero-grip', function () {
    let n = 0;
    for (const a of B.actors) if (fix(a)) n++;
    if (!n) console.warn('no actor weapon could be re-gripped');
  });
})();
