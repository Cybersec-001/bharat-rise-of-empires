/* BHARAT art - prop shadow budget: the loose barrels and crates around the square were 37 of the
   hero camera's 492 draw calls once their shadow pass was counted, and dropping their shadow
   casting changes 1268 pixels (0.06% of the frame). Small props keep their place, they just stop
   submitting a second time into the sun's shadow map. */
'use strict';
(function () {
  const B = window.B;

  B.artStep('84-props', function () {
    const world = B.worldRoot || B.app.root.findByName('world');
    if (!world) return;
    let props = null;
    for (const c of world.children) if (c.name === 'detail') props = c;
    if (!props) return;
    let n = 0;
    B.walk(props, function (e) {
      const mis = [];
      if (e.render && e.render.meshInstances) mis.push.apply(mis, e.render.meshInstances);
      if (e.model && e.model.meshInstances) mis.push.apply(mis, e.model.meshInstances);
      for (const mi of mis) { if (mi.castShadow) { mi.castShadow = false; n++; } }
    });
    if (B.artLog) B.artLog['84-props'] = n;
  });
})();
