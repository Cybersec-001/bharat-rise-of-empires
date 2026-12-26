import puppeteer from 'puppeteer-core';
const pts = JSON.parse(process.argv[2] || '[[1240,80],[1260,200]]');
const W = +(process.argv[3] || 1600), H = +(process.argv[4] || 813);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'], protocolTimeout: 600000 });
const p = await b.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await p.goto('http://localhost:8123/?shot=street&tier=desktop&q=0&hud=0', { waitUntil: 'domcontentloaded', timeout: 120000 });
await p.waitForFunction('window.__BHARAT_SHOT_READY === true', { timeout: 300000, polling: 300 });
const res = await p.evaluate((pts) => {
  const pc = window.pc, app = window.B.app;
  const camEnt = window.B.camEnt, cam = camEnt.camera;
  const errs = [];
  const pathOf = (n) => { const p = []; let c = n; while (c && c.name) { p.unshift(c.name); c = c.parent; } return p.join('/'); };
  const out = [];
  for (const [sx, sy] of pts) {
    const o = camEnt.getPosition().clone();
    const dir = cam.screenToWorld(sx, sy, 100).sub(o).normalize();
    const hits = [];
    const walk = (n) => {
      const mlist = [];
      if (n.render) for (const mi of n.render.meshInstances) mlist.push(mi);
      if (n.model) for (const mi of n.model.meshInstances) mlist.push(mi);
      if (n.enabled && mlist.length) {
        for (const mi of mlist) {
          try {
            const a = mi.aabb; if (!a) continue;
            const c = a.center, h = a.halfExtents;
            let tmin = 0, tmax = 1e9, ok = true;
            const od = [o.x, o.y, o.z], dd = [dir.x, dir.y, dir.z], cc = [c.x, c.y, c.z], hh = [h.x, h.y, h.z];
            for (let i = 0; i < 3; i++) {
              if (Math.abs(dd[i]) < 1e-9) { if (Math.abs(od[i] - cc[i]) > hh[i]) { ok = false; break; } continue; }
              let t1 = (cc[i] - hh[i] - od[i]) / dd[i], t2 = (cc[i] + hh[i] - od[i]) / dd[i];
              if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
              tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
              if (tmin > tmax) { ok = false; break; }
            }
            if (!ok) continue;
            hits.push({ d: +tmin.toFixed(2), name: n.name, path: pathOf(n),
              mat: (mi.material && mi.material.name) || '?',
              c: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)], h: [+h.x.toFixed(2), +h.y.toFixed(2), +h.z.toFixed(2)] });
          } catch (e) { if (errs.length < 5) errs.push(String(e)); }
        }
      }
      for (const ch of n.children) walk(ch);
    };
    walk(app.root);
    hits.sort((x, y) => x.d - y.d);
    out.push({ px: [sx, sy], n: hits.length, hits: hits.slice(0, 6) });
  }
  return { out, errs };
}, pts);
await b.close();
console.log(JSON.stringify(res, null, 1));
