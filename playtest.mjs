// CDP play-test for Ember & Gale: drives the real game in sandboxed headless Chrome and
// asserts each control works — movement, jump, punch, kick, block, special, KO, pause —
// plus no page errors and no network requests beyond the local server.
// Usage: node playtest.mjs <baseUrl> [outScreenshot]
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const [, , baseUrl, outShot] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromeFlags = [
  '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
  '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
  '--headless', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-pipe', '--hide-scrollbars',
  '--proxy-bypass-list=<-loopback>',
  '--user-data-dir=/tmp/chrome-prof5',
];
const child = spawn('hatch-chromium-sandbox',
  ['--hatch-sandbox-proxy=socks5:/tmp/proxy/myproxy.sock', '/opt/meta-chromium/chrome', ...chromeFlags],
  { stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] });
child.stderr.on('data', () => {});
const writeFd = child.stdio[3];
const readFd = child.stdio[4];
let id = 0;
const pending = new Map();
const pageErrors = [];
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const mid = ++id;
  pending.set(mid, { resolve, reject });
  const msg = { id: mid, method, params };
  if (sessionId) msg.sessionId = sessionId;
  writeFd.write(JSON.stringify(msg) + '\0');
  setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); reject(new Error('timeout ' + method)); } }, 30000);
});
let buf = Buffer.alloc(0);
readFd.on('data', (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  let idx;
  while ((idx = buf.indexOf(0)) >= 0) {
    const raw = buf.subarray(0, idx).toString('utf8');
    buf = buf.subarray(idx + 1);
    if (!raw.trim()) continue;
    let msg;
    try { msg = JSON.parse(raw); } catch { continue; }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      pageErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    }
  }
});
const evl = async (expr, sessionId) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const key = async (sessionId, type, code, keyValue) => {
  await send('Input.dispatchKeyEvent', { type, code, key: keyValue ?? code }, sessionId);
};
const tap = async (sessionId, code, keyValue) => {
  await key(sessionId, 'keyDown', code, keyValue);
  await sleep(60);
  await key(sessionId, 'keyUp', code, keyValue);
};
const hold = async (sessionId, code, keyValue, ms) => {
  await key(sessionId, 'keyDown', code, keyValue);
  await sleep(ms);
  await key(sessionId, 'keyUp', code, keyValue);
};

await sleep(3000);
const { targetInfos } = await send('Target.getTargets', {});
const pageTarget = targetInfos.find((t) => t.type === 'page');
const { sessionId } = await send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Page.navigate', { url: baseUrl }, sessionId);
for (let i = 0; i < 40; i++) {
  await sleep(250);
  if (await evl('!!window.__debug', sessionId).catch(() => false)) break;
}
check('game boots, debug handle present', await evl('!!window.__debug', sessionId));
check('title screen shows first', await evl('window.__debug.screen', sessionId) === 'title');

// No network: every loaded resource is the local server (or a data: URI).
const resources = await evl(`performance.getEntriesByType('resource').map((e) => e.name)`, sessionId);
const external = resources.filter((n) => !n.startsWith(baseUrl) && !n.startsWith('data:'));
check('nothing loads over the network', external.length === 0, external.join(', ') || `${resources.length} local resources`);

// Start the match.
await tap(sessionId, 'Enter', 'Enter');
await sleep(300);
check('Enter starts the match', await evl('window.__debug.screen', sessionId) === 'play');
await sleep(1500);
check('intro ends, fight phase begins', await evl('window.__debug.world.state.phase', sessionId) === 'fight',
  await evl('window.__debug.world.state.phase', sessionId));

// P1 walks right.
const x0 = await evl('window.__debug.world.state.p1.x', sessionId);
await hold(sessionId, 'KeyD', 'd', 700);
const x1 = await evl('window.__debug.world.state.p1.x', sessionId);
check('P1 walks right (A/D)', x1 > x0 + 50, `${x0.toFixed(0)} -> ${x1.toFixed(0)}`);

// P1 jumps.
await tap(sessionId, 'KeyW', 'w');
await sleep(120);
const jumped = await evl(`(() => { const s = window.__debug.world.state; return s.p1.state === 'jump' || s.p1.y < 624; })()`, sessionId);
check('P1 jumps (W)', jumped);
await sleep(900);

// Walk P1 up to P2 and punch until it lands.
for (let i = 0; i < 30; i += 1) {
  const gap = await evl('Math.abs(window.__debug.world.state.p1.x - window.__debug.world.state.p2.x)', sessionId);
  if (gap < 110) break;
  await key(sessionId, 'keyDown', 'KeyD', 'd');
  await sleep(120);
  await key(sessionId, 'keyUp', 'KeyD', 'd');
}
const hp2Before = await evl('window.__debug.world.state.p2.health', sessionId);
await tap(sessionId, 'KeyF', 'f');
await sleep(350);
const hp2After = await evl('window.__debug.world.state.p2.health', sessionId);
check('P1 punch lands (F)', hp2After < hp2Before, `P2 health ${hp2Before} -> ${hp2After}`);

// P2 kicks back: walk P2 left toward P1, then kick.
for (let i = 0; i < 30; i += 1) {
  const gap = await evl('Math.abs(window.__debug.world.state.p1.x - window.__debug.world.state.p2.x)', sessionId);
  if (gap < 130) break;
  await key(sessionId, 'keyDown', 'ArrowLeft', 'ArrowLeft');
  await sleep(120);
  await key(sessionId, 'keyUp', 'ArrowLeft', 'ArrowLeft');
}
const hp1Before = await evl('window.__debug.world.state.p1.health', sessionId);
await tap(sessionId, 'Period', '.');
await sleep(450);
const hp1After = await evl('window.__debug.world.state.p1.health', sessionId);
check('P2 kick lands (.)', hp1After < hp1Before, `P1 health ${hp1Before} -> ${hp1After}`);

// P1 blocks: hold S while P2 punches; damage should be chip only (<= 1).
for (let i = 0; i < 20; i += 1) {
  const gap = await evl('Math.abs(window.__debug.world.state.p1.x - window.__debug.world.state.p2.x)', sessionId);
  if (gap < 130) break;
  await key(sessionId, 'keyDown', 'ArrowLeft', 'ArrowLeft');
  await sleep(120);
  await key(sessionId, 'keyUp', 'ArrowLeft', 'ArrowLeft');
}
await key(sessionId, 'keyDown', 'KeyS', 's');
await sleep(150);
const blockState = await evl('window.__debug.world.state.p1.state', sessionId);
const hpBlockBefore = await evl('window.__debug.world.state.p1.health', sessionId);
await tap(sessionId, 'Comma', ',');
await sleep(400);
const hpBlockAfter = await evl('window.__debug.world.state.p1.health', sessionId);
await key(sessionId, 'keyUp', 'KeyS', 's');
check('P1 blocks (S)', blockState === 'block' && hpBlockBefore - hpBlockAfter <= 1,
  `state=${blockState}, health ${hpBlockBefore} -> ${hpBlockAfter}`);

// Special: fill P1 meter, fire, watch the projectile fly — or land, if P2 is close.
await evl('window.__debug.world.state.p1.meter = 100', sessionId);
const hp2PreSpecial = await evl('window.__debug.world.state.p2.health', sessionId);
await tap(sessionId, 'KeyH', 'h');
let sawProjectile = false;
let specialHit = false;
for (let i = 0; i < 14; i += 1) {
  await sleep(50);
  if (await evl('window.__debug.world.projectiles.filter((p) => p.active).length', sessionId) >= 1) sawProjectile = true;
  if (await evl('window.__debug.world.state.p2.health', sessionId) < hp2PreSpecial) specialHit = true;
  if (sawProjectile || specialHit) break;
}
check('P1 special fires a projectile (H)', sawProjectile || specialHit,
  sawProjectile ? 'projectile seen mid-flight' : specialHit ? 'projectile already landed' : '0 active, no damage');

// KO: soften P2 up, then finish the round.
await evl('window.__debug.world.state.p2.health = 4', sessionId);
for (let i = 0; i < 12; i += 1) {
  const phase = await evl('window.__debug.world.state.phase', sessionId);
  if (phase === 'roundEnd') break;
  const gap = await evl('Math.abs(window.__debug.world.state.p1.x - window.__debug.world.state.p2.x)', sessionId);
  if (gap >= 120) {
    await key(sessionId, 'keyDown', 'KeyD', 'd');
    await sleep(150);
    await key(sessionId, 'keyUp', 'KeyD', 'd');
  } else {
    await tap(sessionId, 'KeyF', 'f');
    await sleep(300);
  }
}
const phase = await evl('window.__debug.world.state.phase', sessionId);
const banner = await evl('window.__debug.world.state.banner.text', sessionId);
check('a round ends in KO', phase === 'roundEnd' && banner === 'K.O.!', `${phase} / ${banner}`);
check('round winner recorded', await evl('window.__debug.world.state.p1.roundsWon', sessionId) === 1);

// Round 2 begins on its own.
await sleep(3000);
const phase2 = await evl('window.__debug.world.state.phase', sessionId);
const round2 = await evl('window.__debug.world.state.round', sessionId);
check('round 2 starts', (phase2 === 'intro' || phase2 === 'fight') && round2 === 2, `${phase2} round ${round2}`);

// Pause and resume.
await tap(sessionId, 'KeyP', 'p');
await sleep(200);
check('P pauses', await evl('window.__debug.screen', sessionId) === 'paused');
await tap(sessionId, 'KeyP', 'p');
await sleep(200);
check('P resumes', await evl('window.__debug.screen', sessionId) === 'play');

// A live mid-fight frame for the eye.
if (outShot) {
  await sleep(600);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }, sessionId);
  fs.writeFileSync(outShot, Buffer.from(data, 'base64'));
  console.log('saved', outShot);
}

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
const failed = results.filter((r) => !r.ok).length;
console.log(failed === 0 ? 'ALL PLAY-TEST CHECKS PASSED' : `${failed} CHECKS FAILED`);
child.kill();
process.exit(failed === 0 ? 0 : 1);
