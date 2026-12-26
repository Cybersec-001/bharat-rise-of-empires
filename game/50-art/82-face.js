/* BHARAT art - faces: the knight mesh has no eyes, nose or mouth, so at every distance the hero
   and the raiders read as bare faceted eggs. This adds a small painted-in face (two eyes and a
   mouth) on the rig's own Head bone, so it follows every clip. The bone sits under the 100x
   armature, so all offsets and scales are divided by the chain scale. */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  // bone-local placement, in metres of world space (divided by the chain scale before use)
  const EYE_X = 0.056;      // half the distance between the eyes
  const EYE_Y = 0.095;      // above the bone origin
  const EYE_Z = 0.150;      // out to the face; flip the sign if the eyes land on the back of the head
  const EYE_R = 0.024;
  const MOUTH_Y = 0.055;
  const MOUTH_W = 0.030;
  const LID_Y = 0.011;      // how far the lid rides over the top of the eye
  const BROW_Y = 0.034;     // brow sits above the eye
  const HL_R = 0.007;       // catchlight

  function chainScale(n) {
    let s = 1;
    for (let c = n; c; c = c.parent) s *= Math.abs(c.getLocalScale().x) || 1;
    return s || 1;
  }

  function mat(hex, emissive) {
    const m = new pc.StandardMaterial();
    m.useMetalness = false;
    m.diffuse = new pc.Color().fromString(hex);
    m.gloss = 0.35;
    if (emissive) { m.emissive = new pc.Color().fromString(emissive); m.emissiveIntensity = 0.25; }
    m.update();
    return m;
  }

  B.artStep('82-face', function () {
    const eyeMat = mat('#1b1410');
    const lidMat = mat('#6d3f28');
    const browMat = mat('#4a2718');
    const mouthMat = mat('#3a1f1a');
    const hlMat = new pc.StandardMaterial();
    hlMat.useLighting = false;
    hlMat.diffuse = new pc.Color(0, 0, 0);
    hlMat.emissive = new pc.Color(1, 0.98, 0.94);
    hlMat.emissiveIntensity = 0.85;
    hlMat.update();
    let done = 0;
    for (const actor of B.actors) {
      const full = (actor === B.hero);   // lids and catchlights are close-up detail; raiders get the cheap face
      const head = actor.model.findByName('Head');
      if (!head) continue;
      const k = 1 / chainScale(head);
      const eyeGeo = 'sphere';
      for (const side of [-1, 1]) {
        const e = new pc.Entity('eye');
        e.addComponent('model', { type: eyeGeo, castShadows: false });
        e.model.material = eyeMat;
        e.setLocalScale(EYE_R * 2 * k, EYE_R * 2 * k, EYE_R * k);
        e.setLocalPosition(side * EYE_X * k, EYE_Y * k, EYE_Z * k);
        head.addChild(e);

        // a lid over the top of the eye: turns the flat disc into an almond and gives it a shape
        if (full) {
        const lid = new pc.Entity('eyelid');
        lid.addComponent('model', { type: 'sphere', castShadows: false });
        lid.model.material = lidMat;
        lid.setLocalScale(EYE_R * 2.25 * k, EYE_R * 1.15 * k, EYE_R * 1.35 * k);
        lid.setLocalPosition(side * EYE_X * k, (EYE_Y + LID_Y) * k, EYE_Z * k);
        lid.setLocalEulerAngles(0, 0, side * -7);
        head.addChild(lid);

        // catchlight at the upper outer corner, so the eye is not a dead black hole
        const hl = new pc.Entity('eyelight');
        hl.addComponent('model', { type: 'sphere', castShadows: false });
        hl.model.material = hlMat;
        hl.setLocalScale(HL_R * 2 * k, HL_R * 2 * k, HL_R * k);
        hl.setLocalPosition((side * EYE_X + side * 0.007) * k, (EYE_Y + 0.007) * k, (EYE_Z + 0.020) * k);
        head.addChild(hl);
        }

        // brow
        const bw = new pc.Entity('brow');
        bw.addComponent('model', { type: 'box', castShadows: false });
        bw.model.material = browMat;
        bw.setLocalScale(0.058 * k, 0.009 * k, 0.012 * k);
        bw.setLocalPosition(side * EYE_X * k, (EYE_Y + BROW_Y) * k, (EYE_Z - 0.012) * k);
        bw.setLocalEulerAngles(0, 0, side * 9);
        head.addChild(bw);
      }
      const mo = new pc.Entity('mouth');
      mo.addComponent('model', { type: 'box', castShadows: false });
      mo.model.material = mouthMat;
      mo.setLocalScale(MOUTH_W * 2 * k, 0.0045 * k, 0.008 * k);
      mo.setLocalPosition(0, MOUTH_Y * k, EYE_Z * k * 0.98);
      head.addChild(mo);
      done++;
    }
    if (B.artLog) B.artLog['82-face'] = done;
  });
})();
