// node brand/shot.mjs → brand/logo.png, brand/banner.png
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv[2];
for (const [mode, w, h] of [['logo', 800, 800], ['banner', 2560, 1440], ['cover001', 1080, 1920]].filter((x) => !only || x[0] === only)) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/brand/brand.html?mode=${mode}`);
  await p.waitForFunction('window.__ready === true', { timeout: 120000 });
  await p.screenshot({ path: path.join(ROOT, 'brand', `${mode}.png`) });
}
await b.close(); srv.close(); console.log('ok');
