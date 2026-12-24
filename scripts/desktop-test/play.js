// Run against a real Friendslop room with two isolated browser profiles.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { loadConfig } from '../../server/config.js';
import { createGameServer } from '../../server/server.js';

const [hostEngine = 'chromium', guestEngine = hostEngine, mode = 'local'] = process.argv.slice(2);
assert.ok(['local', 'relay'].includes(mode));
const relay = mode === 'relay';
const server = await createGameServer(loadConfig([], { PORT: '0', DEV_CDN: '1' }));
const browsers = [];
const errors = [];
const pages = [];
const game = (page) => (relay ? page.frameLocator('iframe.game-frame') : page);
const visible = (root, selector, text) =>
  root.locator(selector).filter({ hasText: text }).waitFor({ state: 'visible' });

async function player(engine, name, url) {
  // On a Windows VM share the graphics process, keeping cookies and player sessions isolated.
  const windows = process.platform === 'win32';
  assert.ok(['chromium', 'webkit'].includes(engine));
  const browser =
    (windows && engine === 'chromium' && browsers.find((b) => b.browserType() === chromium)) ||
    (engine === 'chromium'
      ? await chromium.launch({
          executablePath: process.env.CHROMIUM_PATH,
          args: [
            '--enable-unsafe-swiftshader',
            '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
            '--disable-backgrounding-occluded-windows',
          ],
        })
      : await webkit.launch({ executablePath: process.env.WEBKIT_PATH }));
  if (!browsers.includes(browser)) browsers.push(browser);
  console.log(engine, browser.version(), process.platform, process.arch);
  const page = await browser.newPage({
    // Exercise both scaling factors without overloading software WebGL on hosted runners.
    viewport: { width: 640, height: 400 },
    deviceScaleFactor: relay ? 1 : pages.length ? 1.25 : 2,
  });
  pages.push(page);
  page.on('crash', () => console.error(name, 'page crashed'));
  page.on('websocket', (ws) =>
    ws.on('close', () => {
      console.log(name, 'socket closed');
      errors.push(name + ' lost the connection');
    }),
  );
  page.setDefaultTimeout(90000);
  page.on('pageerror', (err) => {
    console.error(err);
    errors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error(engine, msg.text());
      if (/WebGLProgram|shader error|context lost/i.test(msg.text())) errors.push(msg.text());
    }
  });
  // Two CPU-rendered windows can starve networking on the Windows VM. Limit display
  // callbacks there only. The server, worker, WebSockets and all timers run in real time.
  if (windows && process.env.GITHUB_ACTIONS === 'true') {
    console.log('Windows CI display capped at two frames per second');
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      const cancel = window.cancelAnimationFrame.bind(window);
      const pending = new Map();
      let sequence = 0;
      window.requestAnimationFrame = (callback) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          const frame = raf((now) => {
            pending.delete(id);
            callback(now);
          });
          pending.set(id, () => cancel(frame));
        }, 500);
        pending.set(id, () => clearTimeout(timer));
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        pending.get(id)?.();
        pending.delete(id);
      };
    });
  }
  await page.goto(url);
  await page.getByPlaceholder('Your name').fill(name);
  return page;
}

try {
  const { port } = await server.listen();
  const home = 'http://127.0.0.1:' + port + '/';
  const a = await player(hostEngine, 'Rowan', home + '?game=my-game');
  if (relay) {
    await a.locator('form.host-form input[type=text]').fill('games/my-game');
    await a.locator('form.host-form button[type=submit]').click();
    await a.locator('.first-look .primary').click();
  } else {
    assert.equal(await a.locator('select').inputValue(), 'my-game');
    await a.locator('button.primary.big').click();
  }
  const room = await a.locator('.room-code').innerText();
  const b = await player(guestEngine, 'Pip', home + '?room=' + room);
  await b.locator('button.primary.big').click();
  assert.equal(await b.locator('.room-code').innerText(), room);
  await a.getByText('Start match', { exact: true }).click();
  if (relay) await b.locator('.first-look .primary').click();

  for (const p of pages) {
    const g = game(p);
    await visible(g, '.roll', '5 troops · Follow');
    await visible(g, '.royal .name', p === a ? 'Rowan' : 'Pip');
    await visible(g, '.royal .tag', p === a ? 'Pip' : 'Rowan');
    const size = await g.locator('canvas:not(.atlas canvas)').evaluate((canvas) => {
      const gl = canvas.getContext('webgl2');
      if (!gl || gl.isContextLost()) return null;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return [
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        canvas.clientWidth,
        info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      ];
    });
    console.log(p === a ? 'Host' : 'Guest', 'WebGL buffer, layout width and driver', size);
    // Auto can reduce the backing buffer to 70% on slow machines.
    assert.ok(size && size[0] >= Math.floor(size[2] * 0.7) && size[1] > 0);
    await visible(g, '.perf strong', /[1-9]\d* FPS/);
    await visible(g, '.perf', /\d+ ms/);
  }
  console.log('Both clients loaded the world and the other player.');
  const host = game(a),
    guest = game(b);
  await a.bringToFront();
  await a.keyboard.press('g');
  await visible(host, '.atlas.large', 'CLOSE MAP');
  assert.equal(await guest.locator('.atlas.large').count(), 0);
  await host.locator('.atlas.large').click();
  await visible(host, '.atlas', 'G · MAP');
  await host.locator('.perf').click();
  await visible(host, '.perf', 'Fast');
  await visible(guest, '.perf', 'Auto');
  await a.keyboard.press('f');
  await visible(host, '.perf', 'Auto');
  console.log('FPS, ping and independent graphics modes passed.');
  await host.locator('.view').click();
  await visible(host, '.view', 'Chase view');
  await a.keyboard.press('v');
  await visible(host, '.view', 'Tactical view');
  // Separate by animation frames to reproduce momentum scrolling, including a second event in the same direction.
  for (const deltaY of [30, 8, -30]) {
    await host.locator('canvas:not(.atlas canvas)').evaluate(async (canvas, dy) => {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true }));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
    }, deltaY);
    assert.equal(await host.locator('.view span').innerText(), deltaY > 0 ? 'Chase view' : 'Tactical view');
    assert.equal(await guest.locator('.view span').innerText(), 'Tactical view');
  }
  await a.keyboard.press('q');
  await visible(host, '.orders', 'Retrieve');
  await visible(guest, '.orders', 'Plant');
  await a.keyboard.press('3');
  await visible(host, '.roll', '5 troops · Guard');
  await visible(guest, '.roll', '5 troops · Follow');
  await host.locator('.manage').click();
  for (const role of ['Knight', 'Wizard', 'Jester', 'Chef', 'Cheesemonger'])
    await visible(host, '.book', role);
  assert.equal(await host.locator('.book .person').count(), 5);
  assert.equal(await host.locator('.book .person button').count(), 0);
  await host.locator('.book .tabs button').filter({ hasText: 'Valor' }).click();
  await visible(host, '.book', 'Deal 25% more damage');
  await host.locator('.book header button').click();
  await visible(host, '.roll', '5 troops · Guard · Valor');
  await a.keyboard.press('r');
  await visible(host, '.orders', 'Plant');
  await b.bringToFront();
  const canvas = guest.locator('canvas:not(.atlas canvas)');
  const bounds = await canvas.boundingBox();
  const position = { x: bounds.width * 0.5, y: bounds.height * 0.55 };
  await canvas.hover({ position });
  await visible(guest, '.throwHint', '11 m radius');
  await guest.locator('.landing svg').waitFor({ state: 'visible' });
  await canvas.click({ button: 'right', position });
  await visible(guest, '.roll', '5 troops · Charge · Fortress');
  await guest.locator('.landing svg').waitFor({ state: 'hidden' });
  await visible(host, '.roll', '5 troops · Follow · Valor');
  console.log('Independent cameras, momentum scrolling, keyboard and button orders passed.');
  assert.deepEqual(errors, []);
} catch (error) {
  for (const page of pages) {
    console.error(
      await game(page)
        .locator('.royal')
        .innerText({ timeout: 3000 })
        .catch(() => 'Browser unavailable'),
    );
  }
  throw error;
} finally {
  await Promise.all(browsers.map((browser) => browser.close()));
  await server.close();
}
