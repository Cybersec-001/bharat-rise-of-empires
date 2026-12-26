/* BHARAT art - village gate and boundary wall: same missing-UV problem as the pillars */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('25-gate-wall', function () {
    const root = B.worldRoot;
    if (!root) return;
    const stone = new pc.StandardMaterial();
    stone.name = 'Gate_Stone';
    stone.useMetalness = true;
    stone.diffuse = new pc.Color().fromString('#b09a7c');
    stone.metalness = 0.0;
    stone.gloss = 0.05;
    stone.specular = new pc.Color(0.08, 0.075, 0.07);
    stone.useSkybox = true;
    const st = B.tex.stone;
    if (st) {
      stone.diffuseMap = st.color;
      stone.diffuseMapTiling = new pc.Vec2(2.4, 2.4);
      if (st.normal) { stone.normalMap = st.normal; stone.normalMapTiling = new pc.Vec2(2.4, 2.4); stone.bumpiness = 1.0; }
    }
    stone.update();

    const tile = new pc.StandardMaterial();
    tile.name = 'Gate_Tile';
    tile.useMetalness = true;
    tile.diffuse = new pc.Color().fromString('#8d5a3a');
    tile.metalness = 0.0;
    tile.gloss = 0.12;
    tile.specular = new pc.Color(0.1, 0.09, 0.08);
    tile.useSkybox = true;
    const th = B.tex.thatch;
    if (th) {
      tile.diffuseMap = th.color;
      tile.diffuseMapTiling = new pc.Vec2(2, 2);
      if (th.normal) { tile.normalMap = th.normal; tile.normalMapTiling = new pc.Vec2(2, 2); tile.bumpiness = 1.2; }
    }
    tile.update();

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'sculta_gate' && e.name !== 'sculta_wall') return;
      n++;
      B.artMeshes(e, function (mi, node) {
        B.artUV(mi, 1.1);
        mi.material = node.name === 'roof' ? tile : stone;
      });
    });
    if (!n) console.warn('no gate or wall found');
  });
})();
