// Browser checks of the main interactions, against the built app. Needs Playwright (globally: NODE_PATH=$(npm root -g)).
//   npm run build && npx vite preview --port 4173 &   then   node scripts/ui-check.cjs
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) failed++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];

  // Phone, empty data: the composer, repeating tasks, undo, CSV
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, acceptDownloads: true });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${URL}#/tasks`); await p.waitForTimeout(800);
    await p.locator('.timer input').click(); await p.keyboard.type('Water the plants');
    check('tab bar hides while typing', await p.locator('.tabbar').isHidden());
    await p.locator('.timer .ib.fill').click(); await p.waitForTimeout(300);
    check('composer adds a task', (await p.getByText('Water the plants').count()) === 1);
    await p.getByRole('button', { name: 'Water the plants', exact: true }).click();
    await p.getByRole('button', { name: 'Date and repeat' }).first().click();
    await p.getByRole('button', { name: 'Today', exact: true }).click();
    check('today is ringed in the calendar', (await p.locator('.calgrid .day.today').count()) === 1);
    await p.getByRole('checkbox', { name: 'Repeat' }).check();
    check('repeat shows the every-N wheels', (await p.locator('.wheel').count()) === 2);
    await p.getByRole('button', { name: 'Set', exact: true }).click();
    await p.getByRole('button', { name: 'Mark done' }).first().click(); await p.waitForTimeout(300);
    check('finishing a repeating task makes the next one', (await p.locator('.t', { hasText: 'Water the plants' }).count()) === 1 && (await p.locator('.ring.on').count()) === 0);
    check('undo is available', await p.getByRole('button', { name: 'Undo' }).isEnabled());
    await p.getByRole('button', { name: 'Undo' }).click(); await p.waitForTimeout(300);
    check('undo takes back the finish and the new copy', (await p.locator('.t', { hasText: 'Water the plants' }).count()) === 1);
    await p.getByRole('button', { name: 'Redo' }).click(); await p.waitForTimeout(300);
    check('redo does it again', (await p.locator('.t', { hasText: 'Water the plants' }).count()) === 1);
    await p.goto(`${URL}#/settings`); await p.waitForTimeout(500);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Time \(CSV\)/ }).click()]);
    check('time CSV downloads', /^planhd-time-.*\.csv$/.test(dl.suggestedFilename()));
    await ctx.close();
  }

  // Inbox sources: add two token accounts on different hosts, see both listed, items pooled, and remove one
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    await p.route('https://api.github.com/user', (r) => json(r, { login: 'octo' }));
    await p.route('https://api.github.com/search/issues**', (r) => json(r, { items: decodeURIComponent(r.request().url()).includes('review-requested') ? [{ id: 1, title: 'GitHub review item', html_url: 'https://github.com/a/b/pull/1', repository_url: 'https://api.github.com/repos/a/b', pull_request: {}, updated_at: '2026-12-10T00:00:00Z' }] : [] }));
    await p.route('https://gitlab.com/api/v4/user', (r) => json(r, { username: 'lab' }));
    await p.route('https://gitlab.com/api/v4/merge_requests**', (r) => json(r, r.request().url().includes('reviewer_username') ? [{ id: 5, title: 'GitLab review item', web_url: 'https://gitlab.com/g/p/-/merge_requests/5', references: { full: 'g/p!5' }, updated_at: '2026-12-11T00:00:00Z' }] : []));
    await p.route('https://gitlab.com/api/v4/issues**', (r) => json(r, []));
    await p.goto(`${URL}#/settings`); await p.waitForTimeout(600);
    const addToken = async (host, tok) => {
      await p.getByRole('button', { name: 'Add a git inbox source' }).click();
      const dlg = p.getByRole('dialog');
      check('the add dialog has the host buttons and a token option', (await dlg.getByRole('button', { name: /Sign in with GitHub/ }).count()) === 1 && (await dlg.getByRole('button', { name: /Sign in with access token/ }).count()) === 1);
      await dlg.getByRole('button', { name: /Sign in with access token/ }).click();
      await dlg.getByLabel('Host').selectOption(host);
      await dlg.getByLabel('Access token').fill(tok);
      await dlg.getByRole('button', { name: 'Add', exact: true }).click(); await p.waitForTimeout(400);
    };
    await addToken('github', 'tok-github');
    await addToken('gitlab', 'tok-gitlab');
    check('both accounts are listed with a cross each', (await p.locator('.srcrow').count()) === 2 && (await p.getByRole('button', { name: /^Remove / }).count()) === 2);
    await p.goto(`${URL}#/triage`); await p.waitForTimeout(1200);
    check('the inbox pools items from both hosts', (await p.getByText('GitHub review item').count()) === 1 && (await p.getByText('GitLab review item').count()) === 1);
    await p.goto(`${URL}#/settings`); await p.waitForTimeout(500);
    p.once('dialog', (d) => d.accept());
    await p.getByRole('button', { name: 'Remove lab' }).click(); await p.waitForTimeout(300);
    check('a cross removes an account', (await p.locator('.srcrow').count()) === 1);
    await ctx.close();
  }

  // Laptop, demo data: open one task at a time, drag to nest and un-nest, reorder, refuse a second level, filters
  {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${URL}#/tasks?demo`); await p.waitForTimeout(1000);
    await p.getByRole('button', { name: 'Reply to Maya about pricing' }).first().click();
    await p.getByRole('button', { name: 'Rework the checkout page' }).first().click();
    check('only one task is open', (await p.locator('.t[aria-expanded=true]').count()) === 1);

    const drag = async (text, to) => {
      const row = p.locator('.trow', { hasText: text }).first(); await row.scrollIntoViewIfNeeded();
      const bb = await row.locator('.body').boundingBox();
      await p.mouse.move(bb.x + 20, bb.y + 10); await p.mouse.down();
      await p.mouse.move(bb.x + 30, bb.y + 12, { steps: 3 }); await to(bb); await p.mouse.up(); await p.waitForTimeout(300);
    };
    const subs = () => p.locator('.trow.sub').count();
    const before = await subs();
    await drag('Order printer paper', (bb) => p.mouse.move(bb.x + 130, bb.y + 14, { steps: 6 }));
    check('dragging right makes a subtask', (await subs()) === before + 1);
    const sub = p.locator('.trow.sub', { hasText: 'Order printer paper' }).first(); await sub.scrollIntoViewIfNeeded();
    const sb = await sub.locator('.body').boundingBox();
    await p.mouse.move(sb.x + 60, sb.y + 10); await p.mouse.down(); await p.mouse.move(sb.x + 40, sb.y + 12, { steps: 3 }); await p.mouse.move(sb.x - 40, sb.y + 12, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    check('dragging left takes it out again', (await subs()) === before);

    const low = async () => p.locator('section[aria-label="Low priority"] .trow:not(.sub) .t').allInnerTexts();
    const order0 = await low();
    const target = p.locator('.trow', { hasText: order0[0] }).first(); const tb = await target.boundingBox();
    await drag(order0[order0.length - 1], async (bb) => { await p.mouse.move(bb.x + 22, bb.y - 20, { steps: 4 }); await p.mouse.move(tb.x + 30, tb.y + 6, { steps: 8 }); });
    const order1 = await low();
    check('dragging up reorders within the group', order1[0] === order0[order0.length - 1], order1.join(' | '));

    await drag('Launch post draft', (bb) => p.mouse.move(bb.x + 130, bb.y + 14, { steps: 5 }));
    check('a task with subtasks cannot become one, and says so', (await p.locator('.tnote').count()) === 1);

    await p.getByRole('button', { name: /^Overdue/ }).click();
    const overdue = await p.locator('.trow:not(.sub)').count();
    await p.getByRole('button', { name: /^All/ }).click(); await p.getByRole('button', { name: /^High/ }).click();
    check('filters narrow the list', overdue === 1 && (await p.locator('section.pgroup').count()) === 1);
    await p.getByRole('button', { name: 'Clear', exact: true }).click();
    check('nothing gets selected while dragging', (await p.evaluate(() => String(getSelection()))) === '');
    // Day view: a calendar entry can be copied into the plan as a task with a planned block
    await p.goto(`${URL}#/plan?demo`); await p.waitForTimeout(1000);
    await p.getByText('Customer call').first().scrollIntoViewIfNeeded();
    await p.getByText('Customer call').first().click();
    check('Track now sits beside the times', (await p.locator('.fgrid.with .ib[aria-label="Track now"]').count()) === 1);
    await p.getByRole('button', { name: /Copy to plan/ }).click(); await p.waitForTimeout(400);
    check('copy to plan opens the new planned block', (await p.getByRole('dialog').count()) === 1);
    check('the new block shows the event title', (await p.getByRole('dialog').getByText('Customer call').count()) >= 1);
    await ctx.close();
  }

  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
