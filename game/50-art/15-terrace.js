/* BHARAT art - shrine terrace: the stacked platforms read as a brick retaining wall */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('15-terrace', function () {
    const root = B.worldRoot;
    if (!root) return;
    // the box platforms were textured at two tiles across seventeen metres, so each brick
    // was a metre wide. Retile per metre and warm the stone so it matches the pillars.
    const m = new pc.StandardMaterial();
    m.name = 'Terrace_Stone';
    m.useMetalness = true;
    m.diffuse = new pc.Color().fromString('#bfa98a');
    m.metalness = 0.0;
    m.gloss = 0.04;
    m.specular = new pc.Color(0.08, 0.075, 0.07);
    m.useSkybox = true;
    const st = B.tex.wellstone || B.tex.stone;
    if (st) {
      m.diffuseMap = st.color;
      m.diffuseMapTiling = new pc.Vec2(5, 5);
      if (st.normal) { m.normalMap = st.normal; m.normalMapTiling = new pc.Vec2(5, 5); m.bumpiness = 1.0; }
      if (st.gloss) { m.glossMap = st.gloss; m.glossMapTiling = new pc.Vec2(5, 5); m.glossInvert = true; }
    }
    m.update();
    B.artPOM(m, B.tex.wellstone, 0.35);
    B.terraceMat = m;

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'terrace') return;
      n++;
      if (e.model) e.model.material = m;
    });
    if (!n) console.warn('no terraces found');
  });
})();
