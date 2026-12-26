import puppeteer from 'puppeteer-core';
const shot = process.argv[2] || 'street';
const w = +(process.argv[3] || 1600), h = +(process.argv[4] || 813);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'], protocolTimeout:300000});
const p = await b.newPage();
await p.setViewport({width:w,height:h,deviceScaleFactor:1});
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(`http://localhost:8123/?shot=${shot}&tier=desktop&q=0`, {waitUntil:'domcontentloaded'});
await p.waitForFunction('window.__BHARAT_SHOT_READY === true', {timeout:120000, polling:500});
await new Promise(r=>setTimeout(r,2000));
await p.screenshot({path:`/downloads/shots/r4w-${shot}-${w}x${h}.png`});
console.log('OK', shot, w, h);
await b.close();
