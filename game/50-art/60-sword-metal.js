/* BHARAT art - sword metal: a polished blade needs a coat, not a flat grey gradient */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('60-sword-metal', function () {
    const keys = ['Steel', 'LightSteel', 'Metal', 'Gold', 'Armor'];
    let n = 0;
    for (const k of keys) {
      const m = B.mats[k];
      if (!m) continue;
      m.useMetalness = true;
      m.clearCoat = k === 'Armor' ? 0.15 : 0.45;
      m.clearCoatGlossiness = k === 'Gold' ? 0.7 : 0.85;
      m.update();
      n++;
    }
    if (!n) console.warn('no metal materials found');
  });
})();
