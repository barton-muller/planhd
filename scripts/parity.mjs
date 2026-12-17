// Runs the same actions against two builds of PlanHD and compares what ends up on the device, byte for byte.
//   node scripts/parity.mjs <old dist folder> <new dist folder>
// Both are served from one made-up origin, so the second can also open the data the first left behind. The clock is fixed and ids are
// renumbered in order of appearance, so two runs of the same actions must give identical JSON.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const [OLD, NEW] = process.argv.slice(2).map((d) => resolve(d));
if (!NEW) { console.error('usage: node scripts/parity.mjs <old dist> <new dist>'); process.exit(2); }
const ORIGIN = 'https://planhd.test/';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const serve = async (ctx, dir) => {
  await ctx.unroute(`${ORIGIN}**`);
  await ctx.route(`${ORIGIN}**`, async (route) => {
    let p = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    try { await route.fulfill({ body: await readFile(join(dir, p)), contentType: TYPES[extname(p)] ?? 'application/octet-stream' }); }
    catch { await route.fulfill({ status: 404, body: 'no' }); }
  });
};

const at = (h, m = 0, day = 17) => new Date(2026, 11, day, h, m);
const wait = (p, ms = 250) => p.waitForTimeout(ms);
const go = async (p, hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await wait(p, 500); };
const btn = (p, name) => p.getByRole('button', { name, exact: true });

async function dump(p) {
  await wait(p, 700);   // the store saves 300 ms after a change
  const raw = await p.evaluate(async () => {
    const state = await new Promise((res) => {
      const o = indexedDB.open('planhd-db');
      o.onsuccess = () => {
        if (!o.result.objectStoreNames.contains('keyval')) return res(null);
        const q = o.result.transaction('keyval').objectStore('keyval').get('state');
        q.onsuccess = () => res(q.result ?? null);
      };
    });
    const ls = Object.fromEntries(Object.entries(localStorage).filter(([k]) => /^planhd:(settings|taskfilter|planhh|prefsAt)$/.test(k)).sort());
    return JSON.stringify({ state, ls });
  });
  const ids = new Map();
  return raw.replace(/\b[ptbexv]_[0-9a-f]{12}\b/g, (id) => { if (!ids.has(id)) ids.set(id, `${id[0]}_${ids.size}`); return ids.get(id); });
}
const titles = (p) => p.locator('.trow .t').allInnerTexts();
const blocks = (p) => p.locator('.blk').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label') ?? e.textContent));

// Working hours are a <select> in the old build and an mtrl select in the new one.
const pickHour = (p, index, value) => p.evaluate(([i, v]) => {
  const el = document.querySelectorAll('.set select, .set .pair m-select')[i];
  if (el.tagName === 'M-SELECT') { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }
  else { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })); }
}, [index, value]);

async function compose(p, text, opts = {}) {
  await p.locator('.timer input').click();
  await p.keyboard.type(text);
  if (opts.prio) { await p.getByRole('button', { name: /^Priority:/ }).first().click(); await p.locator('.pop-panel .mi', { hasText: opts.prio }).click(); }
  if (opts.project) { await p.locator('.copts').getByRole('button', { name: /^Project:/ }).click(); await p.locator('.pop-panel .mi', { hasText: opts.project }).click(); }
  if (opts.due) { await p.locator('.copts').getByRole('button', { name: 'Date and repeat' }).click(); await p.locator('.when .quick button', { hasText: opts.due }).click(); if (opts.repeat) await p.getByRole('checkbox', { name: 'Repeat' }).check(); await btn(p, 'Set').click(); }
  if (opts.est) await p.locator('.copts input[type=number]').fill(opts.est);
  if (opts.today) await p.locator('.copts').getByRole('button', { name: 'Do today' }).click();
  await p.locator('.timer .cin .ib.fill').click();
  await wait(p);
}

const STEPS = {
  async projects(p, log) {
    await go(p, '#/settings');
    for (const name of ['Alpha', 'Beta']) {
      await btn(p, 'New project').click(); await wait(p);
      await p.getByRole('textbox', { name: 'Project name' }).last().fill(name);
    }
    await btn(p, 'Colour of Beta').click(); await btn(p, 'magenta').click();
    await btn(p, 'PlanHD mascot').click();
    await pickHour(p, 0, '8'); await pickHour(p, 1, '18');
    log.push(await p.evaluate(() => document.documentElement.dataset.team));
  },
  async compose(p, log) {
    await go(p, '#/tasks');
    await compose(p, 'Write report', { prio: 'High', project: 'Alpha', due: 'Tomorrow', est: '45', today: true });
    await compose(p, 'Buy stamps');
    await compose(p, 'Water plants', { prio: 'Low', due: 'Today', repeat: true });
    await p.locator('.timer input').click(); await p.keyboard.type('Call the bank'); await p.keyboard.press('Enter'); await wait(p);
    log.push(await titles(p), await p.locator('.pgroup .ghd').allInnerTexts(), await p.locator('.pills').allInnerTexts());
  },
  async timers(p, log) {
    await p.clock.setFixedTime(at(10, 5));
    await p.locator('.timer input').click(); await p.keyboard.type('Inbox cleanup'); await btn(p, 'Start timer').click(); await wait(p);
    await p.clock.setFixedTime(at(10, 35)); await btn(p, 'Stop timer').click(); await wait(p);
    await p.locator('.timer input').click(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await wait(p);
    await p.clock.setFixedTime(at(11, 20)); await btn(p, 'Start timer on Buy stamps').click(); await wait(p);
    await p.clock.setFixedTime(at(11, 40)); await btn(p, 'Stop timer').click(); await wait(p);
    await p.locator('.timer input').click(); await p.keyboard.type('inbox');
    log.push(await p.locator('.tpick .trow2').allInnerTexts()); await p.keyboard.press('Escape'); await wait(p);
  },
  async edit(p, log) {
    await p.clock.setFixedTime(at(11, 45));
    await btn(p, 'Call the bank').click();
    await p.getByRole('textbox', { name: 'Title' }).fill('Call the bank about the card');
    await p.getByRole('textbox', { name: 'Notes' }).fill('ask for a new one');
    for (const t of ['find the number', 'bring passport']) { await p.getByRole('textbox', { name: 'New subtask' }).fill(t); await p.keyboard.press('Enter'); await wait(p); }
    await btn(p, 'Mark subtask done').first().click();
    await btn(p, 'Delete subtask').last().click(); await wait(p);
    await btn(p, 'Undo').click(); await wait(p); await btn(p, 'Redo').click(); await wait(p);
    await btn(p, 'Call the bank about the card').click(); await wait(p);
    await p.locator('.trow', { hasText: 'Water plants' }).getByRole('button', { name: 'Mark done' }).click(); await wait(p);
    log.push(await titles(p));
    await btn(p, 'Undo').click(); await wait(p); log.push(await titles(p));
    await btn(p, 'Redo').click(); await wait(p);
    await btn(p, 'Buy stamps').click(); await btn(p, 'Delete task').click(); await wait(p);
    await btn(p, 'Undo').click(); await wait(p);
    await p.getByRole('button', { name: /^Today/ }).first().click(); log.push(await titles(p));
    await p.getByRole('button', { name: /^All/ }).click(); await p.getByRole('button', { name: /^High/ }).click(); log.push(await titles(p));
    await btn(p, 'Clear').click();
    await p.locator('.ghd.tap').click(); log.push(await titles(p)); await p.locator('.ghd.tap').click();
  },
  async drag(p, log) {
    await go(p, '#/tasks');
    await compose(p, 'First none'); await compose(p, 'Second none'); await compose(p, 'Third none');
    const drag = async (text, dx, dy) => {
      const row = p.locator('.trow', { hasText: text }).first(); await row.evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(p);
      const bb = await row.locator('.body').boundingBox();
      await p.mouse.move(bb.x + 40, bb.y + 8); await p.mouse.down(); await p.mouse.move(bb.x + 40, bb.y + 20, { steps: 3 });
      await p.mouse.move(bb.x + 40 + dx, bb.y + 8 + dy, { steps: 8 }); await p.mouse.up(); await wait(p, 500);
    };
    const gap = async (a, b) => (await p.locator('.trow', { hasText: a }).first().boundingBox()).y - (await p.locator('.trow', { hasText: b }).first().boundingBox()).y;
    await drag('Third none', 0, (await gap('First none', 'Third none')) - 4); log.push(await titles(p));
    await drag('Second none', 130, 0); log.push(await titles(p), await p.locator('.trow.sub .t').allInnerTexts());
    await drag('Second none', -90, 0); log.push(await titles(p), await p.locator('.trow.sub .t').allInnerTexts());
  },
  async day(p, log) {
    await p.clock.setFixedTime(at(12, 0));
    await go(p, '#/tasks');
    await p.locator('.trow', { hasText: 'Write report' }).getByRole('button', { name: 'Place on the day' }).click(); await wait(p, 600);
    const lane = p.locator('.lane.plan');
    const show = (hour) => p.evaluate((h) => { const l = document.querySelector('.lane.plan'), sc = l.closest('[data-scroll]'); sc.scrollTop += l.getBoundingClientRect().top + h * 52 - innerHeight / 2; }, hour);
    await show(14); const b = await lane.boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + 14 * 52 + 1); await wait(p, 600);
    await p.keyboard.press('Escape'); await wait(p);
    log.push(await blocks(p));
    const move = async (sel, dy) => { const e = p.locator(sel).first(); const bb = await e.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + Math.min(8, bb.height / 2)); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2, bb.y + Math.min(8, bb.height / 2) + dy, { steps: 8 }); await p.mouse.up(); await wait(p, 500); };
    await move('.blk[aria-label^="Timebox"]', 52); log.push(await blocks(p));
    await move('.blk[aria-label^="Timebox"] .rs', 26); log.push(await blocks(p));
    await p.locator('.blk[aria-label^="Timebox"]').click(); await wait(p);
    await p.locator('.fgrid input[type=time]').first().fill('13:00');
    await btn(p, 'Copy to tracked').click(); await wait(p);
    await p.getByRole('textbox', { name: 'Description' }).fill('Report writing');
    await p.getByRole('button', { name: /Continue this/ }).click(); await wait(p);
    await p.clock.setFixedTime(at(12, 30)); await btn(p, 'Stop timer').click(); await wait(p);
    await btn(p, 'Add a time entry').click(); await wait(p); await p.getByRole('button', { name: /Delete entry/ }).click(); await wait(p);
    log.push(await blocks(p), await p.locator('.colhead').innerText());
    await btn(p, 'Next day').click(); await wait(p); log.push(await blocks(p)); await btn(p, 'Previous day').click(); await wait(p);
  },
  async statsAndBackup(p, log) {
    await go(p, '#/stats');
    log.push(await p.locator('.stats').innerText(), await p.locator('.stats svg').getAttribute('aria-label'), await p.locator('.stats rect').count());
    await p.getByRole('button', { name: '7d' }).click(); log.push(await p.locator('.stats table').innerText());
    await go(p, '#/settings');
    const file = async (name) => { const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name }).click()]); return [d.suggestedFilename(), await readFile(await d.path(), 'utf8')]; };
    log.push((await file('Time (CSV)')));
    const [name, json] = await file('Export');
    const ids = new Map();
    log.push([name, json.replace(/\b[ptbexv]_[0-9a-f]{12}\b/g, (id) => { if (!ids.has(id)) ids.set(id, ids.size); return `${id[0]}_${ids.get(id)}`; })]);
    await p.locator('input[type=file]').setInputFiles({ name: 'in.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ tasks: { t_aaaaaaaaaaaa: { title: 'Imported task', prio: 2, updatedAt: 5, created: 5 } } })) });
    await wait(p);
    await p.getByRole('button', { name: `Delete Alpha` }).click(); await wait(p);
    await go(p, '#/tasks'); log.push(await titles(p));
  },
  async reload(p, log) {
    await wait(p, 800); await p.reload(); await wait(p, 900); await go(p, '#/tasks');
    log.push(await titles(p), await p.evaluate(() => document.documentElement.dataset.team));
  },
};

const DEMO = {
  async inbox(p, log) {
    await p.goto('about:blank'); await p.goto(`${ORIGIN}#/triage?demo`); await wait(p, 900);
    const cards = () => p.locator('.mail .subj').allInnerTexts();
    log.push(await cards());
    await wait(p, 2500);   // the one-time swipe hint
    const row = p.locator('.swipe-fg', { hasText: 'Office manager' });
    let b = await row.boundingBox();
    await p.mouse.move(b.x + 200, b.y + 20); await p.mouse.down(); await p.mouse.move(b.x + 40, b.y + 20, { steps: 10 }); await p.mouse.up(); await wait(p, 500);
    await p.locator('.swipe', { hasText: 'Office manager' }).getByRole('button', { name: 'Delete' }).click(); await wait(p); log.push(await cards());
    b = await p.locator('.swipe-fg', { hasText: 'Fix flaky' }).boundingBox();
    await p.mouse.move(b.x + 20, b.y + 20); await p.mouse.down(); await p.mouse.move(b.x + 170, b.y + 20, { steps: 10 }); await wait(p, 700); await p.mouse.up(); await wait(p, 500); log.push(await cards());
    await p.getByText('Pricing page feedback').click(); await wait(p);
    log.push(await p.locator('.mv-body .msg').allInnerTexts());
    await p.getByRole('button', { name: /Show quoted text/ }).click(); log.push(await p.locator('.mv-body .msg').allInnerTexts());
    await p.getByRole('textbox', { name: 'Reply' }).fill('Will do.'); await btn(p, 'Send reply').click(); await wait(p);
    log.push(await p.locator('.status').allInnerTexts());
    await btn(p, 'New email').click(); await p.getByRole('textbox', { name: 'To' }).fill('a@example.org'); await p.getByRole('textbox', { name: 'Message' }).fill('hi'); await btn(p, 'Send').click(); await wait(p);
    await p.locator('.swipe', { hasText: 'Pricing' }).getByRole('button', { name: 'Make a to-do' }).click(); await wait(p);
    log.push(await p.getByRole('textbox', { name: 'Title' }).inputValue()); await btn(p, 'Done').click(); await wait(p); log.push(await cards());
  },
  async day(p, log) {
    await p.goto('about:blank'); await p.goto(`${ORIGIN}#/plan?demo`); await wait(p, 900);
    await p.locator('.blk', { hasText: 'Customer call' }).click(); await p.getByRole('button', { name: /Copy to plan/ }).click(); await wait(p, 500);
    log.push(await p.getByRole('dialog').getByText('Customer call').count()); await p.keyboard.press('Escape'); await wait(p);
    log.push(await blocks(p));
  },
};

async function run(browser, dir, viewport, steps) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true, locale: 'en-GB', timezoneId: 'Europe/Amsterdam' });
  await serve(ctx, dir);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.clock.setFixedTime(at(10, 0));
  await p.goto(ORIGIN); await wait(p, 900);
  const out = {};
  for (const [name, step] of Object.entries(steps)) {
    const log = [];
    try { await step(p, log); } catch (e) { log.push(`STEP FAILED: ${e.message.split('\n').slice(0, 3).join(' | ')}`); }
    out[name] = { log: JSON.stringify(log), data: await dump(p) };
  }
  return { out, errors, ctx, p };
}

let failed = 0;
const report = (name, ok, detail = '') => { console.log(`${ok ? 'same' : 'DIFF'}  ${name}${ok ? '' : `\n      ${detail}`}`); if (!ok) failed++; };
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `old …${a.slice(Math.max(0, i - 80), i + 160)}…\n      new …${b.slice(Math.max(0, i - 80), i + 160)}…`; };

const browser = await chromium.launch();
for (const [label, viewport, steps] of [['phone', { width: 390, height: 840 }, STEPS], ['laptop', { width: 1280, height: 2400 }, { projects: STEPS.projects, compose: STEPS.compose, edit: STEPS.edit, drag: STEPS.drag, reload: STEPS.reload }], ['demo', { width: 390, height: 840 }, DEMO]]) {
  const a = await run(browser, OLD, viewport, steps), b = await run(browser, NEW, viewport, steps);
  for (const name of Object.keys(steps)) {
    for (const part of ['log', 'data']) {
      const x = a.out[name][part], y = b.out[name][part];
      const broke = x.includes('STEP FAILED');
      report(`${label}: ${name} (${part === 'log' ? 'what is on screen' : 'what is stored'})`, x === y && !broke, broke && x === y ? `the step failed on both: ${x.slice(x.indexOf('STEP FAILED'), x.indexOf('STEP FAILED') + 400)}` : firstDiff(x, y));
    }
  }
  report(`${label}: no page errors`, !a.errors.length && !b.errors.length, `old ${a.errors} / new ${b.errors}`);
  if (label === 'phone') {
    // Upgrade in place: the new build opens the storage the old build left behind.
    const before = await dump(a.p);
    await serve(a.ctx, NEW); await a.p.reload(); await wait(a.p, 1500);
    const after = await dump(a.p);
    report('upgrade: data and settings written by the old build are read unchanged', before === after, firstDiff(before, after));
  }
  await a.ctx.close(); await b.ctx.close();
}
await browser.close();
console.log(failed ? `\n${failed} difference(s)` : '\nthe two builds behave the same');
process.exit(failed ? 1 : 0);
