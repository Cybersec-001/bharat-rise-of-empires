/* BHARAT art - shrine pillar: give the carved column a real stone surface instead of flat plastic */
'use strict';
(function () {
  const B = window.B, pc = B.pc;

  B.artStep('10-pillar', function () {
    const root = B.worldRoot;
    if (!root) return;

    // warm sandstone, matte: low sun must not blow the capital out to white
    const m = new pc.StandardMaterial();
    m.name = 'Pillar_Stone';
    m.useMetalness = true;
    m.diffuse = new pc.Color().fromString('#c8b394');
    m.metalness = 0.0;
    m.gloss = 0.05;
    m.specular = new pc.Color(0.09, 0.085, 0.075);
    m.useSkybox = true;
    const st = B.tex.sand || B.tex.stone;
    if (st) {
      m.diffuseMap = st.color;
      m.diffuseMapTiling = new pc.Vec2(1.1, 1.1);
      if (st.normal) { m.normalMap = st.normal; m.normalMapTiling = new pc.Vec2(1.1, 1.1); m.bumpiness = 1.2; }
      if (st.gloss) { m.glossMap = st.gloss; m.glossMapTiling = new pc.Vec2(1.1, 1.1); m.glossInvert = true; }
    }
    m.update();
    // parallax occlusion: the mortar lines cut in instead of sitting flat
    B.artPOM(m, B.tex.sand, 0.5);

    let n = 0;
    B.walk(root, function (e) {
      if (e.name !== 'sculta_pillar' || !e.enabled) return;
      n++;
      B.artMeshes(e, function (mi) {
        // the Sculta export has no UVs, so the texture had nothing to sit on
        B.artUV(mi, 1.0);
        mi.material = m;
        mi.castShadow = true;
        mi.receiveShadow = true;
      });
    });
    if (!n) console.warn('no pillars found');
  });
})();
