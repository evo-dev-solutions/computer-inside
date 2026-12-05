import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import type { Server } from 'node:http';
import { launch, startServer } from './harness';

let server: Server;
let base: string;
let browser: Browser;

before(async () => {
  const s = await startServer();
  server = s.server;
  base = s.url;
  browser = await launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(lang?: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => localStorage.setItem('computer-inside:onboarded', '1'));
  await page.goto(lang ? `${base}?lang=${lang}` : base);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 15000 });
  return { page, errors };
}

test('boots without errors and assembles the default example', async () => {
  const { page, errors } = await open();
  assert.match((await page.textContent('#status')) ?? '', /0x0000/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('running the Hello example prints Hello', async () => {
  const { page } = await open();
  await page.click('#load-example');
  await page.click('#run');
  await page.waitForFunction(() => document.getElementById('output')?.textContent === 'Hello');
  await page.close();
});

test('stepping shows the fetch, decode and execute phases and steps back', async () => {
  const { page } = await open();
  await page.click('#step');
  const phases = await page.locator('#trace li').allTextContents();
  assert.equal(phases.length, 3);
  assert.match(phases[0] ?? '', /^fetch/);
  assert.match(phases[1] ?? '', /^decode: LDI A, 0x48/);
  assert.equal(await page.textContent('#regs .reg'), 'A0x48  (72)');
  await page.click('#back');
  assert.equal(await page.textContent('#regs .reg'), 'A0x00  (0)');
  await page.close();
});

test('a syntax error is shown with its line number', async () => {
  const { page } = await open();
  await page.fill('#source', 'NOP\nBOGUS A');
  await page.click('#assemble');
  assert.match((await page.textContent('#error')) ?? '', /line 2: unknown instruction/);
  await page.close();
});

test('a breakpoint on a line stops the run before that line', async () => {
  const { page } = await open();
  await page.fill('#source', 'start:\n    LDI A, 1\n    LDI A, 2\n    HALT');
  await page.click('#assemble');
  await page.fill('#bp-line', '3');
  await page.click('#bp-toggle');
  await page.click('#run');
  assert.match((await page.textContent('#trace')) ?? '', /breakpoint, before 0x0003/);
  await page.close();
});

test('a correct solution passes the Say hi challenge', async () => {
  const { page } = await open();
  await page.fill('#source', "start:\n LDI A, 'H'\n OUT A\n LDI A, 'I'\n OUT A\n HALT");
  await page.click('#check');
  assert.match((await page.textContent('#challenge-result')) ?? '', /Passed/);
  await page.close();
});

test('the French switch translates the page and persists', async () => {
  const { page } = await open();
  await page.click('#lang');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  assert.match((await page.textContent('#s-editor')) ?? '', /Assembleur/);
  await page.reload();
  await page.waitForSelector('body[data-ready="true"]');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  await page.close();
});
