// node brand/cover003.mjs → brand/cover003.png (hook thumbnail for episode 003)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EP = 'episodes/003-deepest-hole-ever-dug', T = Number(process.argv[2] || 36.0);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1080, height: 1920 });
p.on('pageerror', (e) => console.error(e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/engine/player.html?ep=${EP}&fps=30`, { waitUntil: 'load' });
await p.waitForFunction('window.__ready === true', { timeout: 180000 });
await p.evaluate((t) => window.__renderFrame(Math.round(t * 30)), T);
await p.evaluate(() => {
  document.querySelectorAll('#caption, .hud, #title').forEach((e) => (e.style.display = 'none'));
  document.getElementById('fader').style.opacity = 0;
  const o = document.getElementById('overlay');
  const css = document.createElement('style');
  css.textContent = `
    .cv { position:absolute; left:0; right:0; text-align:center; font-family:Anton; text-transform:uppercase; -webkit-text-stroke:14px #000; paint-order:stroke fill; text-shadow:0 10px 30px rgba(0,0,0,.7); line-height:1.02; }
    .shade { position:absolute; left:0; right:0; top:0; height:820px; background:linear-gradient(rgba(0,0,0,.72), rgba(0,0,0,.45) 70%, rgba(0,0,0,0)); }
    .pill { -webkit-text-stroke:0; text-shadow:none; display:inline-block; background:#ffd84a; color:#111; font-family:Montserrat; font-weight:900; font-size:46px; letter-spacing:2px; padding:14px 34px; border-radius:60px; }
    .bshade { position:absolute; left:0; right:0; bottom:0; height:330px; background:linear-gradient(rgba(0,0,0,0), #000 42%, #000); }
    .num { position:absolute; left:0; right:0; text-align:center; top:1690px; font-family:Anton; font-size:170px; color:#ffd84a; -webkit-text-stroke:14px #000; paint-order:stroke fill; text-shadow:0 10px 30px rgba(0,0,0,.8); }
  `;
  document.head.appendChild(css);
  o.insertAdjacentHTML('beforeend', `
    <div class="shade"></div>
    <div class="cv" style="top:120px"><span class="pill">SCALE</span></div>
    <div class="cv" style="top:230px;font-size:132px;color:#fff">WE DUG DEEPER</div>
    <div class="cv" style="top:375px;font-size:132px;color:#fff">THAN THE</div>
    <div class="cv" style="top:515px;font-size:170px;color:#4fd2ff">OCEAN?!</div>
    <div class="bshade"></div>
    <div class="cv" style="top:1640px;font-size:60px;color:#fff;-webkit-text-stroke:8px #000">DEEPEST HOLE EVER DUG ↓</div>
    <div class="num">12,262 m</div>
  `);
  document.querySelectorAll('#overlay .hud').forEach((e) => (e.style.display = 'none'));
});
await new Promise((r) => setTimeout(r, 300));
await p.screenshot({ path: path.join(ROOT, 'brand', 'cover003.png') });
await b.close(); srv.close(); console.log('ok');
