/* BHARAT art - bell tower: it went dark and blocky next to the retextured pillars */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('65-tower', function () {
    const root = B.worldRoot;
    if (!root) return;
    let tower = null;
    B.walk(root, function (e) { if (!tower && e.name === 'bell_tower') tower = e; });
    if (!tower) { console.warn('no bell tower found'); return; }

    // same scanned sandstone as the shrine, so the tower and the pillars are one building
    const stone = new pc.StandardMaterial();
    stone.name = 'Tower_Stone';
    stone.useMetalness = true;
    stone.diffuse = new pc.Color().fromString('#cbb695');
    stone.metalness = 0.0;
    stone.gloss = 0.05;
    stone.specular = new pc.Color(0.07, 0.065, 0.06);
    stone.useSkybox = true;
    const st = B.tex.sand;
    if (st) {
      stone.diffuseMap = st.color;
      stone.diffuseMapTiling = new pc.Vec2(1.4, 1.4);
      if (st.normal) { stone.normalMap = st.normal; stone.normalMapTiling = new pc.Vec2(1.4, 1.4); stone.bumpiness = 1.0; }
      if (st.gloss) { stone.glossMap = st.gloss; stone.glossMapTiling = new pc.Vec2(1.4, 1.4); stone.glossInvert = true; }
    }
    stone.update();
    B.artPOM(stone, B.tex.sand, 0.35);

    let n = 0;
    B.artMeshes(tower, function (mi, e) {
      const name = mi.material && mi.material.name;
      if (name === 'Stone' || name === 'Stone_Light' || name === 'Stone_Dark' || name === 'Beige') {
        mi.material = stone;
        n++;
      }
    });
    if (!n) console.warn('tower stone not found');
  });
})();
