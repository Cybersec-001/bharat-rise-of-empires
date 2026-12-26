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
    const mouthMat = mat('#5b2f28');
    let done = 0;
    for (const actor of B.actors) {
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
      }
      const mo = new pc.Entity('mouth');
      mo.addComponent('model', { type: 'box', castShadows: false });
      mo.model.material = mouthMat;
      mo.setLocalScale(MOUTH_W * 2 * k, 0.008 * k, 0.010 * k);
      mo.setLocalPosition(0, MOUTH_Y * k, EYE_Z * k * 0.98);
      head.addChild(mo);
      done++;
    }
    if (B.artLog) B.artLog['82-face'] = done;
  });
})();
