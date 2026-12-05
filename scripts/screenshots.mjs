// Regenerates docs/screenshots/*.png from the production build (needs a built dist/ and CHROME_PATH or Playwright's Chromium).
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '../dist');
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
};
const server = createServer((req, res) => {
  const p = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
  let f = join(DIST, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await page.addInitScript(() => globalThis.localStorage.setItem('computer-inside:onboarded', '1'));
for (const [lang, file] of [
  ['en', 'desktop.png'],
  ['fr', 'desktop-fr.png'],
]) {
  await page.goto(`http://127.0.0.1:${port}/?lang=${lang}`);
  await page.waitForSelector('body[data-ready="true"]');
  await page.screenshot({ path: join(DIST, '..', 'docs/screenshots', file), fullPage: true });
}
await browser.close();
server.close();
console.log('screenshots written');
