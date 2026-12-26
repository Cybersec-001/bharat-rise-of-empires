import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = { base: 'http://localhost:8123', prefix: 'r1', hud: '0', shots: 'pillars,well,hero,street', out: '/downloads/shots', q: '0', tier: 'desktop' };
for (const a of args) {
  const [k, v] = a.split('=');
  if (k.startsWith('--')) opt[k.slice(2)] = v;
}
const shots = opt.shots.split(',');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'],
  protocolTimeout: 600000,
});

const results = [];
for (const shot of shots) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  const url = `${opt.base}/?shot=${shot}&hud=${opt.hud}&q=${opt.q}&tier=${opt.tier}&fresh=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  let ok = true;
  try {
    await page.waitForFunction('window.__BHARAT_SHOT_READY === true', { timeout: 300000, polling: 500 });
  } catch (e) {
    ok = false;
    logs.push('TIMEOUT waiting for shot ready');
  }
  // let the pinned camera settle for a few more frames
  await new Promise((r) => setTimeout(r, 2500));
  const file = `${opt.out}/${opt.prefix}-${shot}.png`;
  await page.screenshot({ path: file });
  let stats = null;
  try { stats = await page.evaluate('window.__BHARAT && window.__BHARAT.stats ? window.__BHARAT.stats() : null'); } catch (e) {}
  const artLog = await page.evaluate('window.B && B.art ? B.art.log : null').catch(() => null);
  results.push({ shot, ok, file, stats, artLog, logs: logs.filter((l) => !/dbus|Fontconfig|GPU stall|WebGL: |Failed to load resource/.test(l)).slice(-12) });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
