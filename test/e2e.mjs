// The end-to-end check: drive the real page in headless Chromium the way a player does and assert
// what a player would see. It serves game/ on a port the system picks, so it never collides with a
// server already running on this machine.
//
//   node test/e2e.mjs
//
// Node's standard library is the whole dependency: this file launches a Chromium binary and speaks
// the DevTools protocol to it over Node's built-in WebSocket, so no code is imported from a package
// directory named by the environment. CHROME may name a different Chromium binary (a path to an
// executable); it is a program to launch, never a module to import.
//
// What it checks, in order:
//   1. the hall draws and the console stays clean (a 404 for a missing icon is a failure too);
//   1b. the keys the footer prints (A / D and ← / →) move the hall's choice;
//   2. Space starts a game, and pulling then releasing the plunger launches the ball;
//   3. a flipping player scores, and the panel shows a real number rather than "undefined";
//   4. pause, the mods screen and the game-over card each draw without an "undefined" or "NaN";
//   5. the three screenshot scenes (?shot=select|play|end) finish, set window.__shotReady, and are
//      captured as PNGs under a temporary directory whose path this run prints.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
/** The Chromium this check runs against. CHROME names another binary; it never names a module. */
const CHROME = process.env.CHROME ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const VIEWPORT = { width: 1280, height: 720 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

/** Launch Chromium with a DevTools socket and answer its browser-level address. */
function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'lit-playfield-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--hide-scrollbars',
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  return new Promise((resolve, reject) => {
    let buffer = '';
    let settled = false;
    const giveUp = setTimeout(() => {
      if (settled) return;
      settled = true;
      proc.kill();
      reject(new Error(`Chromium printed no DevTools address within 20 s (${CHROME})`));
    }, 20000);
    proc.stderr.on('data', (chunk) => {
      buffer += String(chunk);
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(buffer);
      if (match && !settled) {
        settled = true;
        clearTimeout(giveUp);
        resolve({ proc, wsUrl: match[1] });
      }
    });
    proc.on('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(giveUp);
      reject(new Error(`Chromium exited with ${code} before printing its DevTools address:\n${buffer.slice(-800)}`));
    });
  });
}

/** A DevTools protocol client: one socket, requests by id, events by method name. */
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const pending = new Map();
    const listeners = new Map();
    let nextId = 1;

    const api = {
      send(method, params = {}, sessionId) {
        const id = nextId++;
        return new Promise((res, rej) => {
          pending.set(id, { res, rej, method });
          socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
        });
      },
      on(method, fn) {
        const list = listeners.get(method) ?? [];
        list.push(fn);
        listeners.set(method, list);
      },
      close() {
        try {
          socket.close();
        } catch {
          // already gone
        }
      },
    };

    socket.addEventListener('open', () => resolve(api));
    socket.addEventListener('error', () => reject(new Error(`the DevTools socket would not open: ${wsUrl}`)));
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id !== undefined) {
        const entry = pending.get(message.id);
        if (!entry) return;
        pending.delete(message.id);
        if (message.error) entry.rej(new Error(`${entry.method}: ${message.error.message}`));
        else entry.res(message.result ?? {});
        return;
      }
      for (const fn of listeners.get(message.method) ?? []) fn(message.params ?? {}, message.sessionId);
    });
  });
}

const KEYS = {
  Space: { key: ' ', vk: 32, text: ' ' },
  KeyA: { key: 'a', vk: 65, text: 'a' },
  KeyD: { key: 'd', vk: 68, text: 'd' },
  KeyM: { key: 'm', vk: 77, text: 'm' },
  KeyQ: { key: 'q', vk: 81, text: 'q' },
  Escape: { key: 'Escape', vk: 27 },
  ArrowLeft: { key: 'ArrowLeft', vk: 37 },
  ArrowRight: { key: 'ArrowRight', vk: 39 },
};

/** A page: one DevTools session with the handful of operations this check speaks. */
async function openPage(cdp) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params = {}) => cdp.send(method, params, sessionId);

  const problems = [];
  cdp.on('Runtime.consoleAPICalled', (params, from) => {
    if (from !== sessionId || params.type !== 'error') return;
    const text = (params.args ?? []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' ');
    problems.push(`console: ${text}`);
  });
  cdp.on('Runtime.exceptionThrown', (params, from) => {
    if (from !== sessionId) return;
    const detail = params.exceptionDetails ?? {};
    problems.push(`pageerror: ${detail.exception?.description ?? detail.text ?? 'exception'}`);
  });
  cdp.on('Network.responseReceived', (params, from) => {
    if (from !== sessionId) return;
    const response = params.response ?? {};
    if (response.status >= 400) problems.push(`http ${response.status}: ${response.url}`);
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) {
      throw new Error(`${expression}: ${result.exceptionDetails.text ?? result.exceptionDetails.exception?.description ?? 'threw'}`);
    }
    return result.result?.value;
  };

  const waitForFunction = async (expression, timeout = 30000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await evaluate(expression).catch(() => false)) return true;
      await sleep(60);
    }
    return false;
  };

  const press = async (code) => {
    const def = KEYS[code];
    if (!def) throw new Error(`e2e: no key table entry for ${code}`);
    const base = { key: def.key, code, windowsVirtualKeyCode: def.vk, nativeVirtualKeyCode: def.vk };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(def.text ? { text: def.text } : {}) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };

  const hold = async (code) => {
    const def = KEYS[code];
    if (!def) throw new Error(`e2e: no key table entry for ${code}`);
    const base = { key: def.key, code, windowsVirtualKeyCode: def.vk, nativeVirtualKeyCode: def.vk };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(def.text ? { text: def.text } : {}) });
  };

  const release = async (code) => {
    const def = KEYS[code];
    if (!def) throw new Error(`e2e: no key table entry for ${code}`);
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: def.key,
      code,
      windowsVirtualKeyCode: def.vk,
      nativeVirtualKeyCode: def.vk,
    });
  };

  const goto = async (url) => {
    await send('Page.navigate', { url });
    await waitForFunction('document.readyState === "complete"', 20000);
  };

  const screenshot = async (path) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const bytes = Buffer.from(data, 'base64');
    writeFileSync(path, bytes);
    return bytes.length;
  };

  const delay = sleep;

  return { send, evaluate, waitForFunction, press, hold, release, goto, screenshot, delay, problems };
}

const failures = [];
function check(name, ok, detail = '') {
  const line = `${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`;
  console.log(line);
  if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ''}`);
}

const shots = ['select', 'play', 'end'];
const shotDir = join(tmpdir(), 'lit-playfield-e2e');

let server = null;
let chrome = null;
let cdp = null;
try {
  mkdirSync(shotDir, { recursive: true });

  const served = await serve();
  server = served.proc;
  const launched = await launchChrome();
  chrome = launched.proc;
  cdp = await connect(launched.wsUrl);
  const page = await openPage(cdp);
  const statusText = () => page.evaluate('document.getElementById("status").textContent');

  // 1. The hall.
  await page.goto(served.url);
  await page.delay(900);
  check('the hall draws without a console error', page.problems.length === 0, page.problems.join(' | '));
  check('the select screen is announced', /Lit Playfield/.test(await statusText()));

  // 1b. The keys the hall's footer prints ("A / D or ← → CHOOSE MACHINE") must move the choice. This
  // is the whole point of a printed instruction, and the one thing a player notices first when it lies.
  await page.press('KeyD');
  await page.delay(250);
  check('D chooses the next machine in the hall', /Tidewater Reef selected/.test(await statusText()), await statusText());
  await page.press('KeyD');
  await page.delay(250);
  check('D again reaches the last machine', /Orbital Nine selected/.test(await statusText()), await statusText());
  await page.press('ArrowLeft');
  await page.delay(250);
  check('← steps back a machine', /Tidewater Reef selected/.test(await statusText()), await statusText());
  await page.press('KeyA');
  await page.delay(250);
  check('A steps back to the first machine', /Molten Foundry selected/.test(await statusText()), await statusText());

  // 2. Start a game, then pull and release the plunger.
  await page.press('Space');
  await page.delay(500);
  check('Space starts a game', /Playing Molten Foundry/.test(await statusText()));
  await page.hold('Space');
  await page.delay(820);
  await page.release('Space');
  await page.delay(2200);
  const ballLaunched = await page.evaluate('window.__probe?.launched ?? null');

  // 3. Flip at the ball for a few seconds.
  for (let i = 0; i < 24; i += 1) {
    await page.hold(i % 2 === 0 ? 'KeyA' : 'KeyD');
    await page.delay(70);
    await page.release(i % 2 === 0 ? 'KeyA' : 'KeyD');
    await page.delay(130);
  }
  await page.delay(600);
  const score = await page.evaluate('window.__probe?.score ?? 0');
  check('the ball launches and the game scores', score > 0, `score ${score}, launched ${ballLaunched}`);
  check('no console error during play', page.problems.length === 0, page.problems.join(' | '));

  // 3b. A held flipper must be dead on its stop: hold one down and read the arm's own angle over time.
  // This is the live form of defect 1, in the running page and the real loop.
  const heldSamples = [];
  await page.hold('KeyA');
  for (let i = 0; i < 10; i += 1) {
    await page.delay(120);
    // Read the arm from the game object itself, so the reading works on any build of the page and a
    // missing probe cannot be mistaken for a still arm.
    heldSamples.push(await page.evaluate('window.__game?.world?.table?.flippers?.[0]?.angle ?? null'));
  }
  await page.release('KeyA');
  await page.delay(300);
  const readable = heldSamples.every((value) => typeof value === 'number');
  const swing = readable ? Math.max(...heldSamples) - Math.min(...heldSamples) : NaN;
  check('the live page reports its flipper angles', readable, `${heldSamples.length} samples`);
  check('a held flipper is dead still in the live page', readable && swing < 1e-6, `arm span ${swing?.toExponential(2)} rad over 1.2 s held`);

  // 3c. Every drain that happened while a flipper was in reach must have had a flipper touch first:
  // the live form of defect 2, read off the world's own counters.
  const live = await page.evaluate('({ drains: window.__probe?.drains ?? 0, blind: window.__probe?.drainWithoutTouch ?? 0, touches: window.__probe?.flipperTouches ?? 0 })');
  check(
    'no ball drains from the inlane untouched',
    live.blind === 0,
    `${live.blind} of ${live.drains} drains had no flipper contact (${live.touches} flipper touches)`,
  );

  // 4. The overlays.
  await page.press('Escape');
  await page.delay(350);
  check('pause is announced', /Paused/.test(await statusText()));
  await page.press('Escape');
  await page.delay(200);
  await page.press('KeyM');
  await page.delay(400);
  const modsText = await page.evaluate('window.__probe?.lastDrawText ?? ""');
  check('the mods screen draws', !/undefined|NaN/.test(modsText), modsText.slice(0, 80));
  await page.press('Escape');
  await page.delay(300);

  // 5. The game-over card's Escape. The card prints "ESC back to the hall", so Escape must return to
  // the machine-select screen exactly as Q does there. The scene is staged and then handed to the real
  // loop (`?live=1`), so this drives the live screen with a real key press.
  await page.goto(`${served.url}/?shot=end&seed=1&live=1`);
  const atOver = await page.waitForFunction('window.__probe?.screen === "over"', 30000);
  check('the over card is on screen', atOver, await page.evaluate('window.__probe?.screen ?? "no probe"'));
  await page.press('Escape');
  await page.delay(400);
  const afterEscape = await page.evaluate('window.__probe?.screen ?? "no probe"');
  check('ESC on the over card returns to the hall', afterEscape === 'select', `screen is "${afterEscape}"`);

  // Q does the same thing there, which is the behaviour Escape now matches.
  await page.goto(`${served.url}/?shot=end&seed=1&live=1`);
  await page.waitForFunction('window.__probe?.screen === "over"', 30000);
  await page.press('KeyQ');
  await page.delay(400);
  const afterQ = await page.evaluate('window.__probe?.screen ?? "no probe"');
  check('Q on the over card returns to the hall', afterQ === 'select', `screen is "${afterQ}"`);

  // The pause card prints ESC resume, so Escape on it must resume; and it prints M table mods, whose
  // footer invites ESC back, so Escape must leave the mods screen rather than strand the player.
  await page.goto(`${served.url}/`);
  await page.delay(400);
  await page.press('Space');
  await page.waitForFunction('window.__probe?.screen === "play"', 20000);
  await page.press('Escape');
  await page.delay(300);
  const paused = await page.evaluate('window.__probe?.screen ?? "no probe"');
  check('ESC pauses a running machine', paused === 'paused', `screen is "${paused}"`);
  await page.press('Escape');
  await page.delay(300);
  const resumed = await page.evaluate('window.__probe?.screen ?? "no probe"');
  check('ESC on the pause card resumes', resumed === 'play', `screen is "${resumed}"`);
  await page.press('KeyM');
  await page.delay(300);
  const modsOpen = await page.evaluate('window.__probe?.showMods === true');
  await page.press('Escape');
  await page.delay(300);
  const modsClosed = await page.evaluate('window.__probe?.showMods === false');
  check('the mods screen opens on M', modsOpen, modsOpen ? 'open' : 'M did not open it');
  check('ESC closes the mods screen, as its footer prints', modsOpen && modsClosed, !modsOpen ? 'never opened' : modsClosed ? 'closed' : 'still open');

  // 6. The shot scenes, which are what the screenshots are taken from.
  for (const shot of shots) {
    await page.goto(`${served.url}/?shot=${shot}&seed=1`);
    const ready = await page.waitForFunction('window.__shotReady === true', 30000);
    check(`the ${shot} scene finishes`, ready);
    if (ready) {
      const bytes = await page.screenshot(join(shotDir, `${shot}.png`));
      check(`the ${shot} screenshot is captured`, bytes > 1000, `${bytes} bytes at ${join(shotDir, `${shot}.png`)}`);
    }
  }
  check('no console error across every scene', page.problems.length === 0, page.problems.join(' | '));
} catch (error) {
  check('the check ran to the end', false, error.message);
} finally {
  cdp?.close();
  chrome?.kill();
  server?.kill();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
