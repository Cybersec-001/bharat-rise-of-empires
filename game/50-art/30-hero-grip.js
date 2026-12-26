/* BHARAT art - sword grip: the hand must hold the hilt, and the blade must be sword-sized.
   Measured on the rig (world axes, armature is authored at 100x):
     Palm.R  pos (-0.298, 0.521, 4.026)
             X (-0.225,-0.051,-0.973)  Y (-0.060,-0.998, 0.066)  Z (-0.972, 0.073, 0.221)
   so the palm's +Y runs down the arm and the open fingers point at the ground. A sword cannot
   be held by an open hand, so this step both drives the weapon and curls the finger bones
   around the grip every frame (the animation rewrites the bones, so the curl is re-applied
   after the clip each frame rather than once at build time). */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  const GRIP_CENTER = 0.125;   // metres from the pommel to the middle of the grip, inside the fist
  const TILT = { x: -6, z: 8 }; // a small lean off vertical so it does not read as a pole
  // two segments of finger (knuckle + mid joint) plus two of thumb, so the hand wraps the grip
  const CURL = { knuckle: -52, fingers: -74, thumb: -46, thumb2: -42 };
  // swing the whole hand out at the wrist so the blade clears the head silhouette
  const WRIST = -26;
  const FIST_IN = 0.02;        // pull the hilt in toward the palm so it sits inside the curl

  function fix(actor) {
    if (!actor || !actor.weapon || !actor.cfg || !actor.cfg.weapon) return false;
    const palm = actor.model.findByName('Palm.R');
    if (!palm) return false;
    const knuckle = actor.model.findByName('MiddleHand.R');
    const fingers = actor.model.findByName('Fingers.R');
    const thumb = actor.model.findByName('Thumb.R');
    const thumb2 = actor.model.findByName('Thumb2.R');

    const w = actor.weapon;
    const b = B.manifest[actor.cfg.weapon].bounds;
    const dy = b[4] - b[1];
    const len = actor.cfg.weaponLength || 1.1;


    const palmPos = new pc.Vec3();
    const fist = new pc.Vec3();
    const tmpV = new pc.Vec3();
    const up = new pc.Vec3();
    const q = new pc.Quat();
    const curlP = new pc.Quat().setFromEulerAngles(WRIST, 0, 0);
    // the clip does not write the palm bone, so its rotation must not be compounded each frame
    const restPalm = palm.getLocalRotation().clone();
    const curlK = new pc.Quat().setFromEulerAngles(CURL.knuckle, 0, 0);
    const curlF = new pc.Quat().setFromEulerAngles(CURL.fingers, 0, 0);
    const curlT = new pc.Quat().setFromEulerAngles(CURL.thumb, 0, 0);
    const curlT2 = new pc.Quat().setFromEulerAngles(CURL.thumb2, 0, 0);
    const tmp = new pc.Quat();
    const worldPos = new pc.Vec3();
    const localPos = new pc.Vec3();
    const pq = new pc.Quat();
    const lq = new pc.Quat();
    const pm = new pc.Mat4();
    const target = new pc.Mat4();
    const wScale = new pc.Vec3(len / dy, len / dy, len / dy);
    const localScale = new pc.Vec3();

    // the sword's origin is the pommel. Sit it 0.205 m down the arm from the palm (palm +Y runs
    // down the arm) so the middle of the grip lands in the fist, and turn the blade to point up
    // the arm: 1 palm-local unit is ~32.1 world units, hence the small numbers.
    const LOCAL = { x: 0, y: 0.0064, z: 0.0006 };
    w.setLocalPosition(LOCAL.x, LOCAL.y, LOCAL.z);
    w.setLocalEulerAngles(180 + 4, 90, -6);   // +90 turns the flat of the blade to the camera

    function tick() {
      try {
      if (!palm.enabled || !actor.root.enabled) { w.enabled = false; return; }
      w.enabled = true;

      // the sword is already parented to the palm by 20-actors.js with a tuned local offset;
      // leave that alone and just close the hand around it (clip rewrites the bones each frame)

      // close the hand on it, after the clip has written the bones this frame
      if (palm) { tmp.copy(restPalm).mul(curlP); palm.setLocalRotation(tmp); }
      if (knuckle) { tmp.copy(knuckle.getLocalRotation()).mul(curlK); knuckle.setLocalRotation(tmp); }
      if (fingers) { tmp.copy(fingers.getLocalRotation()).mul(curlF); fingers.setLocalRotation(tmp); }
      if (thumb) { tmp.copy(thumb.getLocalRotation()).mul(curlT); thumb.setLocalRotation(tmp); }
      if (thumb2) { tmp.copy(thumb2.getLocalRotation()).mul(curlT2); thumb2.setLocalRotation(tmp); }
      } catch (e) {
        if (!B.__gripErr) { B.__gripErr = 1; console.error('GRIPERR ' + (e && e.message)); }
      }
    }
    B.app.on('update', tick);
    return true;
  }

  B.artStep('30-hero-grip', function () {
    let n = 0;
    for (const a of B.actors) if (fix(a)) n++;
    if (!n) console.warn('no actor weapon could be re-gripped');
    if (B.artLog) B.artLog['30-grip'] = n;
  });
})();
