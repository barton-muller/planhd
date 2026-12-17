// Times the same work in two running builds of PlanHD, with a large task list on a slowed CPU.
//   node scripts/perf.mjs <old url> <new url> [tasks] [cpu slowdown]     (serve each build with `vite preview`)
import { chromium } from '@playwright/test';

const [OLD, NEW, COUNT = '1000', SLOW = '4'] = process.argv.slice(2);
if (!NEW) { console.error('usage: node scripts/perf.mjs <old url> <new url> [tasks] [cpu slowdown]'); process.exit(2); }
const RUNS = 7;

function seed(n) {
  const tasks = {}, entries = {}, projects = {};
  for (let i = 0; i < 8; i++) projects[`p_${i}`] = { id: `p_${i}`, name: `Project ${i}`, color: 'blue', updatedAt: 1 };
  for (let i = 0; i < n; i++) tasks[`t_${i}`] = { id: `t_${i}`, title: `Task number ${i} with a title of ordinary length`, prio: i % 4, project: `p_${i % 8}`, order: i, updatedAt: 1, created: 1 };
  const now = Date.now();
  for (let i = 0; i < n * 2; i++) { const start = now - (i % 90) * 864e5 - (i % 8) * 36e5; entries[`e_${i}`] = { id: `e_${i}`, start, end: start + 18e5, desc: `Work ${i % 50}`, project: `p_${i % 8}`, updatedAt: 1 }; }
  return { tasks, entries, projects, boxes: {}, triage: {}, evmeta: {} };
}

// Waits inside the page for a selector, then for the frame after it, and returns the milliseconds since `act` ran.
const timed = (page, act, arg, selector) => page.evaluate(async ([act, arg, selector]) => {
  const t0 = performance.now();
  if (act === 'hash') location.hash = arg;
  if (act === 'click') document.querySelector(arg).click();
  if (act === 'type') { const el = document.querySelector('.timer input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, arg); el.dispatchEvent(new Event('input', { bubbles: true })); }
  await new Promise((done) => { const look = () => (document.querySelector(selector) ? requestAnimationFrame(() => setTimeout(done)) : requestAnimationFrame(look)); requestAnimationFrame(look); });
  return performance.now() - t0;
}, [act, arg, selector]);

async function once(browser, url, state) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 840 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(url); await page.waitForTimeout(800);
  await page.evaluate((s) => new Promise((done) => {
    const o = indexedDB.open('planhd-db');
    o.onsuccess = () => { const tx = o.result.transaction('keyval', 'readwrite'); tx.objectStore('keyval').put(s, 'state'); tx.oncomplete = () => { o.result.close(); done(); }; };
  }), state);
  await page.addInitScript(() => { new MutationObserver((_, me) => { if (document.querySelector('.trow')) { me.disconnect(); requestAnimationFrame(() => setTimeout(() => { window.__ready = performance.now(); })); } }).observe(document, { childList: true, subtree: true }); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(SLOW) });
  await page.goto('about:blank');
  await page.goto(`${url}#/tasks`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  const r = { 'open the app on the task list': await page.evaluate(() => window.__ready) };
  r['switch to Stats'] = await timed(page, 'hash', '#/stats', '.stats');
  r['switch to Day'] = await timed(page, 'hash', '#/plan', '.lane.plan');
  r['switch to Settings (first time)'] = await timed(page, 'hash', '#/settings', '.set, input[type=file]');
  r['switch back to Tasks'] = await timed(page, 'hash', '#/tasks', '.trow');
  r['tick a task done'] = await timed(page, 'click', '.trow [aria-label="Mark done"]', '.trow');
  await page.locator('.timer input').focus();
  r['type in the task box'] = await timed(page, 'type', 'Task number 9', '.tpick');
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  r['memory used (MB)'] = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1e6;
  await ctx.close();
  return r;
}

const median = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const browser = await chromium.launch();
const state = seed(Number(COUNT));
const got = { old: [], new: [] };
for (let i = 0; i < RUNS; i++) for (const [name, url] of [['old', OLD], ['new', NEW]]) got[name].push(await once(browser, url, state));
await browser.close();
console.log(`${COUNT} tasks, ${2 * COUNT} time entries, CPU slowed ${SLOW}x, median of ${RUNS} runs (ms unless said)\n`);
console.log('| | old | new | change |\n|---|---|---|---|');
for (const key of Object.keys(got.old[0])) {
  const a = median(got.old.map((r) => r[key])), b = median(got.new.map((r) => r[key]));
  console.log(`| ${key} | ${a.toFixed(0)} | ${b.toFixed(0)} | ${b >= a ? '+' : ''}${(((b - a) / a) * 100).toFixed(0)}% |`);
}
