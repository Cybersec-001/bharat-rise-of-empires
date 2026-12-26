import puppeteer from 'puppeteer-core';
import fs from 'fs';

// usage: node probe.mjs --shot=street --out=/downloads/shots/x.png [--w=1600 --h=813 --q=0 --tier=desktop --js=file.js --wait=2500 --extra=query]
const opt = { shot: 'street', out: '/downloads/shots/probe.png', w: 1600, h: 813, q: '0', tier: 'desktop', js: '', wait: 2500, extra: '' };
for (const a of process.argv.slice(2)) {
  const i = a.indexOf('=');
  if (a.startsWith('--')) opt[a.slice(2, i)] = a.slice(i + 1);
}
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'], protocolTimeout: 600000 });
const p = await b.newPage();
await p.setViewport({ width: +opt.w, height: +opt.h, deviceScaleFactor: 1 });
const logs = [];
p.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
const url = `http://localhost:8123/?shot=${opt.shot}&tier=${opt.tier}&q=${opt.q}&hud=0${opt.extra ? '&' + opt.extra : ''}`;
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await p.waitForFunction('window.__BHARAT_SHOT_READY === true', { timeout: 300000, polling: 300 });
let jsres = null;
if (opt.js) {
  const code = fs.readFileSync(opt.js, 'utf8');
  jsres = await p.evaluate(code);
}
await new Promise((r) => setTimeout(r, +opt.wait));
await p.screenshot({ path: opt.out });
const stats = await p.evaluate('window.__BHARAT && window.__BHARAT.stats ? window.__BHARAT.stats() : null').catch(() => null);
await b.close();
console.log(JSON.stringify({ out: opt.out, stats, jsres, logs: logs.filter((l) => !/dbus|Fontconfig|GPU stall|WebGL: |Failed to load resource|swiftshader/i.test(l)).slice(-15) }, null, 1));
