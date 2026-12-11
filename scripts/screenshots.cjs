// Rebuilds the images in docs/img/ from the demo data. Needs Playwright and a running preview: npm run build && npx vite preview --port 4173
// NODE_PATH=$(npm root -g) node scripts/screenshots.cjs
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const URL = process.env.URL || 'http://localhost:4173/';
const out = path.join(__dirname, '..', 'docs', 'img');
const svg = (n) => fs.readFileSync(path.join(__dirname, '..', 'design', 'logo', 'svg', n), 'utf8');
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(path.join(out, f)).toString('base64')}`;

(async () => {
  const browser = await chromium.launch();
  const shot = async (name, route, opt = {}) => {
    const ctx = await browser.newContext({ viewport: opt.viewport ?? { width: 390, height: 780 }, deviceScaleFactor: opt.scale ?? 2, colorScheme: opt.dark ? 'dark' : 'light', hasTouch: !opt.wide, isMobile: !opt.wide });
    const page = await ctx.newPage();
    await page.addInitScript((team) => localStorage.setItem('planhd:settings', JSON.stringify({ team })), opt.team ?? 'mouse');
    await page.goto(`${URL}#/${route}?demo`);
    await page.waitForTimeout(900);
    if (opt.run) await opt.run(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, name) });
    await ctx.close();
  };
  await shot('panel-tasks.png', 'tasks');
  const dayScroll = (sel) => (p) => p.evaluate((q) => { const e = document.querySelector(q); if (e) e.scrollTop = 7 * 52; }, sel);
  await shot('panel-day.png', 'plan', { run: dayScroll('main[data-scroll]') });
  await shot('panel-inbox.png', 'triage');
  await shot('panel-stats.png', 'stats');
  await shot('panel-fox.png', 'tasks', { team: 'fox' });
  await shot('panel-settings.png', 'settings', { run: (p) => p.evaluate(() => document.querySelector('.teams')?.scrollIntoView()) });
  await shot('panel-dark.png', 'plan', { dark: true, run: dayScroll('main[data-scroll]') });
  await shot('wide.png', 'work', { wide: true, viewport: { width: 1440, height: 860 }, scale: 1.5, run: dayScroll('.zone[aria-label=Day] [data-scroll]') });

  const page = await (await browser.newContext({ viewport: { width: 1600, height: 760 }, deviceScaleFactor: 2 })).newPage();
  await page.setContent(`<body style="margin:0;width:1600px;height:760px;overflow:hidden;font-family:system-ui,sans-serif;background:linear-gradient(135deg,#FFFCF0 0%,#E6E4D9 100%);position:relative">
    <div style="position:absolute;left:90px;top:120px;width:520px">
      <div style="width:170px">${svg('mouse-paper.svg').replace(/width="\d+" height="\d+"/, 'width="170" height="170"')}</div>
      <div style="font-size:92px;font-weight:500;letter-spacing:-3px;color:#100F0F;margin-top:10px">Plan<b style="font-weight:800;color:#205EA6">HD</b></div>
      <div style="font-size:26px;line-height:1.4;color:#575653;margin-top:14px">Plan, high definition.<br>Tasks, time and inbox in one calm day.</div>
    </div>
    <img src="${b64('wide.png')}" style="position:absolute;left:660px;top:110px;width:840px;border-radius:14px;box-shadow:0 24px 60px rgba(16,15,15,.25)">
    <img src="${b64('panel-day.png')}" style="position:absolute;left:1280px;top:250px;width:250px;border-radius:26px;box-shadow:0 24px 60px rgba(16,15,15,.3);border:6px solid #100F0F">
  </body>`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, 'hero.png') });
  await browser.close();
})();
