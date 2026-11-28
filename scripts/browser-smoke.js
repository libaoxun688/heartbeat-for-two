// Optional real-browser smoke test. Node 22+ and a local Chrome installation are required.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const chromePath = process.env.HEARTBEAT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'heartbeat-check-'));
const screenshots = {
  mobileCover: path.join(temporary, 'mobile-cover.png'),
  mobileGame: path.join(temporary, 'mobile-game.png'),
  desktopCover: path.join(temporary, 'desktop-cover.png'),
};
const base = '/heartbeat-for-two/';
let chrome;
let server;
let socket;

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function waitFor(check, description, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${description}`);
}
function startServer() {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
  server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (!pathname.startsWith(base)) { response.writeHead(404).end(); return; }
    const file = path.resolve(root, pathname.slice(base.length) || 'index.html');
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, data) => {
      if (error) { response.writeHead(404).end(); return; }
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}
async function connectToBrowser() {
  assert.ok(fs.existsSync(chromePath), `Chrome not found: ${chromePath}`);
  chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
    '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--remote-allow-origins=*',
    `--user-data-dir=${path.join(temporary, 'profile')}`, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  const activePort = path.join(temporary, 'profile', 'DevToolsActivePort');
  const port = await waitFor(() => {
    try { return Number(fs.readFileSync(activePort, 'utf8').split('\n')[0]) || null; }
    catch (_) { return null; }
  }, 'Chrome debugging port');
  const tabs = await waitFor(async () => {
    try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
    catch (_) { return null; }
  }, 'Chrome tab');
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let serial = 0;
  const pending = new Map();
  const exceptions = [];
  const requests = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const handler = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) handler.reject(new Error(message.error.message));
      else handler.resolve(message.result || {});
    } else if (message.method === 'Runtime.exceptionThrown') {
      exceptions.push(message.params.exceptionDetails.text);
    } else if (message.method === 'Network.requestWillBeSent') {
      requests.push(message.params.request.url);
    }
  });
  function send(method, params = {}) {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const output = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (output.exceptionDetails) throw new Error(output.exceptionDetails.exception?.description || output.exceptionDetails.text);
    return output.result.value;
  }
  return { send, evaluate, exceptions, requests };
}

async function main() {
  assert.equal(typeof WebSocket, 'function', 'Node 22+ is required for WebSocket.');
  const port = await startServer();
  const page = await connectToBrowser();
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Network.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const target = process.env.HEARTBEAT_TEST_URL || `http://127.0.0.1:${port}${base}`;
  await page.send('Page.navigate', { url: target });
  await waitFor(() => page.evaluate("document.readyState === 'complete' && !!window.HeartDeck"), 'mobile page');

  assert.deepEqual(await page.evaluate(`({width:innerWidth, overflow:document.documentElement.scrollWidth > innerWidth, home:!document.getElementById('cover-screen').hidden, history:localStorage.getItem('heartbeat-club.remembered.v1')})`), { width: 390, overflow: false, home: true, history: null });
  fs.writeFileSync(screenshots.mobileCover, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await page.evaluate("[...document.querySelectorAll('.start-button')].find(x => x.getClientRects().length).click()");
  assert.equal(await page.evaluate("!document.getElementById('game-screen').hidden && !!document.getElementById('card-text').textContent"), true);
  assert.equal(await page.evaluate("Array.from({length: 100}, (_, i) => HeartDeck.draw(HeartCards, HeartDeck.freshState(), [], () => i / 100)).some(card => card && card.touch)"), true, 'touch cards should be available without opting in');
  fs.writeFileSync(screenshots.mobileGame, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  const swap = await page.evaluate(`(() => {
    const before = document.getElementById('card-text').textContent;
    const turn = document.getElementById('turn-mobile').textContent;
    document.getElementById('swap-card').click();
    return { changed: before !== document.getElementById('card-text').textContent, sameTurn: turn === document.getElementById('turn-mobile').textContent };
  })()`);
  assert.deepEqual(swap, { changed: true, sameTurn: true });
  const oldCard = await page.evaluate("document.getElementById('card-text').textContent");
  await page.send('Page.reload');
  await waitFor(() => page.evaluate(`document.readyState === 'complete' && document.getElementById('card-text').textContent === ${JSON.stringify(oldCard)}`), 'session restore');
  assert.equal(await page.evaluate("!document.getElementById('game-screen').hidden"), true);

  const roundCheck = await page.evaluate(`(() => {
    const seen = new Set();
    for (let i = 0; i < 70; i++) {
      const text = document.getElementById('card-text').textContent;
      if (seen.has(text)) return 'duplicate';
      seen.add(text);
      const turn = document.getElementById('turn-mobile').textContent;
      document.getElementById('next-player').click();
      if (turn === document.getElementById('turn-mobile').textContent) return 'turn not switched';
    }
    return 'ok';
  })()`);
  assert.equal(roundCheck, 'ok');
  assert.equal(await page.evaluate("document.documentElement.scrollWidth > innerWidth"), false);

  await page.evaluate("document.getElementById('info-open').click(); document.getElementById('remember-switch').click()");
  assert.equal(await page.evaluate("document.getElementById('remember-switch').getAttribute('aria-checked')"), 'true');
  const history = await page.evaluate("JSON.parse(localStorage.getItem('heartbeat-club.remembered.v1'))");
  assert.deepEqual(Object.keys(history).sort(), ['enabled', 'ids']);
  assert.ok(history.ids.length >= 70);
  assert.ok(history.ids.every((id) => /^[td]-[a-z0-9]+$/.test(id)));
  await page.evaluate("document.getElementById('remember-switch').click(); document.getElementById('info-close').click()");
  assert.equal(await page.evaluate("localStorage.getItem('heartbeat-club.remembered.v1')"), null);

  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.evaluate("document.getElementById('back-home').click()");
  assert.equal(await page.evaluate("document.documentElement.scrollWidth > innerWidth"), false);
  fs.writeFileSync(screenshots.desktopCover, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  assert.deepEqual(page.exceptions, []);
  assert.ok(page.requests.every((url) => url.startsWith(target) || url === 'data:,'), `Unexpected external request: ${page.requests.join(', ')}`);
  console.log(JSON.stringify({ result: 'passed', cardsTested: 70, mobile: '390 × 844', desktop: '1280 × 900', screenshots }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (socket) socket.close();
  if (chrome) chrome.kill();
  if (server) server.close();
});
