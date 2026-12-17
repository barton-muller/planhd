// Rebuilds the images in docs/img/ from the demo data: `npm run build && npx vite preview --port 4173`, then `npm run screenshots`.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.URL || 'http://localhost:4173/';
const out = path.join(import.meta.dirname, '..', 'docs', 'img');
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(path.join(out, f)).toString('base64')}`;
const dayScroll = (sel) => (p) => p.evaluate((q) => { const e = document.querySelector(q); if (e) e.scrollTop = 7 * 52; }, sel);
// Scrolls the content area only, so the page header stays where it is in the real app.
const toSection = (title) => (p) => p.evaluate((t) => { const h = [...document.querySelectorAll('h2')].find((x) => x.textContent.includes(t)); const m = document.querySelector('.scroll[data-scroll]'); if (h && m) m.scrollTop += h.getBoundingClientRect().top - m.getBoundingClientRect().top - 24; }, title);

// Each panel: a headline that says what the app does, and the screen under it.
const PANELS = [
['panel-tasks.png', 'raw-tasks.png', 'Your to-do list, by priority', 'Flags, deadlines, subtasks and projects. Nothing in the way.'],
['panel-day.png', 'raw-day.png', 'Plan the day, then see how it went', 'Calendar, plan and tracked time, side by side.'],
['panel-inbox.png', 'raw-inbox.png', 'Turn your inbox into tasks', 'Gmail and GitHub in one list. Swipe to read, archive or snooze.'],
['panel-stats.png', 'raw-stats.png', 'See where the time went', 'One timer, hours per day and per project.'],
['panel-sync.png', 'raw-sync.png', 'Your data in your own git repo', 'Any private repo you pick. Every change is a commit.'],
['panel-dark.png', 'raw-dark.png', 'Light or dark', 'Follows your phone. Easy on the eyes at night.'],
];

const browser = await chromium.launch();
const shot = async (name, route, opt = {}) => {
  const ctx = await browser.newContext({ viewport: opt.viewport ?? { width: 390, height: 780 }, deviceScaleFactor: opt.scale ?? 2, colorScheme: opt.dark ? 'dark' : 'light', hasTouch: !opt.wide, isMobile: !opt.wide });
  const page = await ctx.newPage();
  await page.addInitScript((team) => localStorage.setItem('planhd:settings', JSON.stringify({ team })), opt.team ?? 'mouse');
  const d = new Date(); d.setHours(14, 20, 0, 0); await page.clock.setFixedTime(d);
  await page.goto(`${URL}#/${route}?demo`);
  await page.waitForTimeout(900);
  if (opt.run) await opt.run(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, name) });
  await ctx.close();
};
await shot('raw-tasks.png', 'tasks');
await shot('raw-day.png', 'plan', { run: dayScroll('.scroll[data-scroll]') });
await shot('raw-inbox.png', 'triage', { run: (p) => p.waitForTimeout(2600) });
await shot('raw-stats.png', 'stats');
await shot('raw-sync.png', 'settings', { run: toSection('Sync') });
await shot('raw-dark.png', 'plan', { dark: true, run: dayScroll('.scroll[data-scroll]') });
await shot('wide.png', 'work', { wide: true, viewport: { width: 1440, height: 860 }, scale: 1.5, run: dayScroll('.zone[aria-label=Day] [data-scroll]') });

const pc = await (await browser.newContext({ viewport: { width: 640, height: 1080 }, deviceScaleFactor: 1.5 })).newPage();
for (const [name, raw, h, sub] of PANELS) {
  await pc.setContent(`<body style="margin:0;width:640px;height:1080px;overflow:hidden;font-family:system-ui,sans-serif;background:linear-gradient(160deg,#FFFCF0,#E6E4D9);position:relative">
    <div style="position:absolute;left:48px;right:48px;top:96px;height:230px"><div style="font-size:46px;font-weight:700;letter-spacing:-1.5px;line-height:1.08;color:#100F0F">${h}</div>
    <div style="font-size:24px;line-height:1.35;color:#575653;margin-top:16px">${sub}</div></div>
    <img src="${b64(raw)}" style="position:absolute;left:120px;top:380px;width:400px;border-radius:30px 30px 0 0;border:7px solid #100F0F;border-bottom:0;box-shadow:0 20px 50px rgba(16,15,15,.25)">
  </body>`);
  await pc.waitForTimeout(300);
  await pc.screenshot({ path: path.join(out, name) });
}

for (const f of fs.readdirSync(out)) if (f.startsWith('raw-')) fs.unlinkSync(path.join(out, f));
await browser.close();
