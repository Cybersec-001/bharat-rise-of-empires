import puppeteer from 'puppeteer-core';
const shot = process.argv[2] || 'street';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'], protocolTimeout:300000});
const p = await b.newPage();
await p.setViewport({width:1080,height:1920,deviceScaleFactor:1});
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(`http://localhost:8123/?shot=${shot}&tier=desktop&q=0`, {waitUntil:'domcontentloaded'});
try {
  await p.waitForFunction('window.__BHARAT_SHOT_READY === true', {timeout:120000, polling:500});
  await new Promise(r=>setTimeout(r,2000));
  await p.screenshot({path:`/downloads/shots/r4-${shot}.png`});
  const st = await p.evaluate(() => window.__BHARAT.stats());
  console.log('OK', shot, JSON.stringify(st));
} catch (e) { console.log('FAIL', shot, e.message.slice(0,200)); }
await b.close();
