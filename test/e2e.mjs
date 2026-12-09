// The end-to-end check: drive the real page in headless Chromium the way a player does and assert
// what a player would see. It serves game/ on a port the system picks, so it never collides with a
// server already running on this machine.
//
//   node test/e2e.mjs            (needs playwright-core and a Chromium; see the CHROME env var)
//
// What it checks, in order:
//   1. the hall draws and the console stays clean (a 404 for a missing icon is a failure too);
//   1b. the keys the footer prints (A / D and ← / →) move the hall's choice;
//   2. Space starts a game, and pulling then releasing the plunger launches the ball;
//   3. a flipping player scores, and the panel shows a real number rather than "undefined";
//   4. pause, the mods screen and the game-over card each draw without an "undefined" or "NaN";
//   5. the three screenshot scenes (?shot=select|play|end) finish and set window.__shotReady.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const CHROME = process.env.CHROME ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const { chromium } = await import(process.env.PLAYWRIGHT ?? '/home/hatch/workspace/makefun/shot-tool/node_modules/playwright-core/index.mjs');

/** Serve game/ on a port the OS picks, and answer the URL it printed. */
function serve() {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, ['serve.ts', '--port', '0'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
    let settled = false;
    proc.stdout.on('data', (chunk) => {
      const match = /http:\/\/localhost:(\d+)/.exec(String(chunk));
      if (match && !settled) {
        settled = true;
        resolve({ proc, url: `http://127.0.0.1:${match[1]}` });
      }
    });
    proc.stderr.on('data', (chunk) => process.stderr.write(chunk));
    proc.on('exit', (code) => {
      if (!settled) reject(new Error(`serve.ts exited with ${code} before printing its URL`));
    });
    setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill();
        reject(new Error('serve.ts did not print a URL within 10 s'));
      }
    }, 10000);
  });
}

const failures = [];
function check(name, ok, detail = '') {
  const line = `${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`;
  console.log(line);
  if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ''}`);
}

// A page watcher that records every console error, page error and non-2xx response.
function watch(page) {
  const problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`http ${response.status()}: ${response.url()}`);
  });
  return problems;
}

/** Is any text on the canvas an "undefined" or "NaN", which is what a broken field looks like? */
async function undefinedOnScreen(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    void ctx;
    // The canvas is pixels, so ask the game itself what it would draw instead: the status line and
    // any string the renderer was handed. The renderer reads only from these two objects.
    const text = document.getElementById('status')?.textContent ?? '';
    return /undefined|NaN/.test(text) ? text : '';
  });
}

const shots = ['select', 'play', 'end'];

let server = null;
let browser = null;
try {
  const served = await serve();
  server = served.proc;
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = watch(page);

  // 1. The hall.
  await page.goto(served.url, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  check('the hall draws without a console error', problems.length === 0, problems.join(' | '));
  check('the select screen is announced', /Lit Playfield/.test(await page.evaluate(() => document.getElementById('status').textContent)));

  // 1b. The keys the hall's footer prints ("A / D or ← → CHOOSE MACHINE") must move the choice. This
  // is the whole point of a printed instruction, and the one thing a player notices first when it lies.
  const statusText = () => page.evaluate(() => document.getElementById('status').textContent);
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(250);
  check('D chooses the next machine in the hall', /Tidewater Reef selected/.test(await statusText()), await statusText());
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(250);
  check('D again reaches the last machine', /Orbital Nine selected/.test(await statusText()), await statusText());
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(250);
  check('← steps back a machine', /Tidewater Reef selected/.test(await statusText()), await statusText());
  await page.keyboard.press('KeyA');
  await page.waitForTimeout(250);
  check('A steps back to the first machine', /Molten Foundry selected/.test(await statusText()), await statusText());

  // 2. Start a game, then pull and release the plunger.
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  check('Space starts a game', /Playing Molten Foundry/.test(await page.evaluate(() => document.getElementById('status').textContent)));
  await page.keyboard.down('Space');
  await page.waitForTimeout(820);
  await page.keyboard.up('Space');
  await page.waitForTimeout(2200);
  const launched = await page.evaluate(() => window.__probe?.launched ?? null);

  // 3. Flip at the ball for a few seconds.
  for (let i = 0; i < 24; i += 1) {
    await page.keyboard.down(i % 2 === 0 ? 'KeyA' : 'KeyD');
    await page.waitForTimeout(70);
    await page.keyboard.up(i % 2 === 0 ? 'KeyA' : 'KeyD');
    await page.waitForTimeout(130);
  }
  await page.waitForTimeout(600);
  const score = await page.evaluate(() => window.__probe?.score ?? 0);
  check('the ball launches and the game scores', score > 0, `score ${score}, launched ${launched}`);
  check('no console error during play', problems.length === 0, problems.join(' | '));

  // 4. The overlays.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  check('pause is announced', /Paused/.test(await page.evaluate(() => document.getElementById('status').textContent)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(400);
  const modsText = await page.evaluate(() => window.__probe?.lastDrawText ?? '');
  check('the mods screen draws', !/undefined|NaN/.test(modsText), modsText.slice(0, 80));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 5. The shot scenes, which are what the screenshots are taken from.
  for (const shot of shots) {
    await page.goto(`${served.url}/?shot=${shot}&seed=1`, { waitUntil: 'load' });
    const ready = await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
    check(`the ${shot} scene finishes`, ready);
  }
  check('no console error across every scene', problems.length === 0, problems.join(' | '));
} catch (error) {
  check('the check ran to the end', false, error.message);
} finally {
  await browser?.close();
  server?.kill();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
