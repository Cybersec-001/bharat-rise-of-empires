/* BHARAT - art pass: one small file per asset, each isolated so one broken asset cannot take the rest */
'use strict';
(function () {
  const B = window.B;
  B.art = B.art || { steps: [], log: [] };
  // register a step; each step owns one asset (or one lighting job) and runs alone
  B.artStep = function (name, fn) {
    B.art.steps.push({ name: name, fn: fn });
  };
  B.applyArt = function () {
    for (const s of B.art.steps) {
      try {
        s.fn();
        B.art.log.push(s.name + ':ok');
      } catch (e) {
        // a failed asset leaves the rest of the village alone and says so in the console
        B.art.log.push(s.name + ':fail ' + (e && e.message ? e.message : 'error'));
        console.warn('art step failed:', s.name, e);
      }
    }
    console.log('art pass', B.art.log.join(' | '));
    return B.art.log;
  };
  // shared helper: give an untextured mesh a box-projected UV set, so a stone or thatch
  // texture has something to sit on. The Sculta props ship POSITION + NORMAL only, and a
  // texture without UVs samples one texel: that is why they rendered as flat plastic.
  const uvCache = {};
  B.artUV = function (meshInstance, scale) {
    try {
      // the Sculta GLBs now ship a TEXCOORD_0 set, so there is nothing to rebuild
      const fmt = meshInstance && meshInstance.mesh && meshInstance.mesh.vertexBuffer &&
        meshInstance.mesh.vertexBuffer.format;
      if (fmt && fmt.elements && fmt.elements.some((e) => e.semantic === window.pc.SEMANTIC_TEXCOORD0)) return true;
      return artUV(meshInstance, scale);
    } catch (e) {
      console.warn('uv rebuild skipped:', e.message);
      return false;
    }
  };
  function artUV(meshInstance, scale) {
    const mesh = meshInstance && meshInstance.mesh;
    if (!mesh) return false;
    if (uvCache[mesh.id]) { meshInstance.mesh = uvCache[mesh.id]; return true; }
    const pos = mesh.getPositions();
    const idx = mesh.getIndices();
    if (!pos || !idx) return false;
    const nrm = mesh.getNormals();
    const pc = window.pc, dev = B.app.graphicsDevice;
    const s = scale || 0.5;
    const n = pos.length / 3;
    const data = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
      const nx = nrm ? nrm[i * 3] : 0, ny = nrm ? nrm[i * 3 + 1] : 1, nz = nrm ? nrm[i * 3 + 2] : 0;
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      let u, v;
      if (ay >= ax && ay >= az) { u = px; v = pz; }
      else if (ax >= az) { u = pz; v = py; }
      else { u = px; v = py; }
      const o = i * 8;
      data[o] = px; data[o + 1] = py; data[o + 2] = pz;
      data[o + 3] = nx; data[o + 4] = ny; data[o + 5] = nz;
      data[o + 6] = u * s; data[o + 7] = v * s;
    }
    const vfmt = new pc.VertexFormat(dev, [
      { semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 },
      { semantic: pc.SEMANTIC_NORMAL, components: 3, type: pc.TYPE_FLOAT32 },
      { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_FLOAT32 }
    ]);
    const vbuf = new pc.VertexBuffer(dev, vfmt, n, { data: data });
    const rebuilt = new pc.Mesh(dev);
    rebuilt.vertexBuffer = vbuf;
    rebuilt.indexBuffer[0] = mesh.indexBuffer[0];
    rebuilt.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, count: idx.length, indexed: true };
    rebuilt.update();
    rebuilt._artUV = true;
    uvCache[mesh.id] = rebuilt;
    meshInstance.mesh = rebuilt;
    return true;
  };

  // shared helper: parallax occlusion on a scanned stone material.
  // the height map is a real Poly Haven displacement map, never a made-up gradient.
  B.artPOM = function (mat, set, factor) {
    const pc = window.pc;
    if (!mat || !set || !set.disp) return false;
    mat.heightMap = set.disp;
    mat.heightMapFactor = factor === undefined ? 0.5 : factor;
    mat.parallaxMode = pc.PARALLAX_OCCLUSION;
    mat.parallaxSamples = B.MOBILE ? 8 : 16;
    mat.update();
    return true;
  };

  // shared helper: every mesh instance under an entity
  B.artMeshes = function (root, fn) {
    B.walk(root, (n) => {
      if (!n.render) return;
      for (const mi of n.render.meshInstances) fn(mi, n);
    });
  };

  // shared helper: the first mesh instance whose entity name matches
  B.artFind = function (root, matcher) {
    let hit = null;
    B.walk(root, (n) => {
      if (hit || !n.render) return;
      if (matcher(n)) hit = n;
    });
    return hit;
  };
})();
