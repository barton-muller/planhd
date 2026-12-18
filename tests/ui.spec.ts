import { expect, test, type Page, type Route } from '@playwright/test';

// Browser checks of the main interactions, against the production build. Playwright's config runs each at phone and laptop size.
const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));

const phoneOnly = () => test.skip(test.info().project.name !== 'phone', 'phone layout');
const laptopOnly = () => test.skip(test.info().project.name !== 'desktop', 'laptop layout');
// Demo mode is chosen when the app starts, so it needs a fresh load.
const open = async (page: Page, path: string) => { await page.goto(path); await page.locator('m-top-app-bar').first().waitFor(); };
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const named = (page: Page, text: string) => page.locator('.t', { hasText: text });

test('composer, repeating task, undo and CSV download', async ({ page }) => {
  await open(page, '/#/tasks');
  await page.locator('.timer input').click(); await page.keyboard.type('Water the plants');
  if (test.info().project.name === 'phone') await expect(page.locator('.bar')).toBeHidden();
  await page.locator('.timer .cin .ib.fill').click();
  await expect(named(page, 'Water the plants')).toHaveCount(1);
  await button(page, 'Water the plants').click();
  await button(page, 'Date and repeat').first().click();
  await button(page, 'Today').click();
  await expect(page.locator('.calgrid .day.today')).toHaveCount(1);
  await page.getByRole('checkbox', { name: 'Repeat' }).check();
  await expect(page.locator('.wheel')).toHaveCount(2);
  await button(page, 'Set').click();
  await button(page, 'Mark done').first().click();
  await expect(page.locator('.ring.on')).toHaveCount(0);
  await expect(named(page, 'Water the plants')).toHaveCount(1);
  await button(page, 'Undo').click();
  await expect(named(page, 'Water the plants')).toHaveCount(1);
  await button(page, 'Redo').click();
  await expect(named(page, 'Water the plants')).toHaveCount(1);
  await page.goto('/#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, /Time \(CSV\)/).click()]);
  expect(download.suggestedFilename()).toMatch(/^planhd-time-.*\.csv$/);
});

test('git inbox sources on two hosts', async ({ page }) => {
  const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await page.route('https://api.github.com/user', (r) => json(r, { login: 'octo' }));
  await page.route('https://api.github.com/search/issues**', (r) => json(r, { items: decodeURIComponent(r.request().url()).includes('review-requested') ? [{ id: 1, title: 'GitHub review item', html_url: 'https://github.com/a/b/pull/1', repository_url: 'https://api.github.com/repos/a/b', pull_request: {}, updated_at: '2026-12-10T00:00:00Z' }] : [] }));
  await page.route('https://gitlab.com/api/v4/user', (r) => json(r, { username: 'lab' }));
  await page.route('https://gitlab.com/api/v4/merge_requests**', (r) => json(r, r.request().url().includes('reviewer_username') ? [{ id: 5, title: 'GitLab review item', web_url: 'https://gitlab.com/g/p/-/merge_requests/5', references: { full: 'g/p!5' }, updated_at: '2026-12-11T00:00:00Z' }] : []));
  await page.route('https://gitlab.com/api/v4/issues**', (r) => json(r, []));
  await open(page, '/#/settings');
  for (const [host, token] of [['github', 'tok-github'], ['gitlab', 'tok-gitlab']]) {
    await button(page, 'Add a git inbox source').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /Sign in with access token/ }).click();
    await dialog.getByLabel('Host').selectOption(host);
    await dialog.getByLabel('Access token').fill(token);
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.locator('.srcrow')).toHaveCount(2);
  await page.goto('/#/triage');
  if (test.info().project.name === 'phone') {
    await expect(page.getByText('GitHub review item')).toHaveCount(1);
    await expect(page.getByText('GitLab review item')).toHaveCount(1);
  }
  await page.goto('/#/settings');
  page.once('dialog', (d) => d.accept());
  await button(page, 'Remove lab').click();
  await expect(page.locator('.srcrow')).toHaveCount(1);
});

test('drag to nest, un-nest and reorder; filters', async ({ page }) => {
  laptopOnly();
  await page.setViewportSize({ width: 1100, height: 900 });
  await open(page, '/#/demo');
  await button(page, 'Reply to Maya about pricing').first().click();
  await button(page, 'Rework the checkout page').first().click();
  await expect(page.locator('.t[aria-expanded=true]')).toHaveCount(1);
  await button(page, 'Rework the checkout page').first().click();

  const grab = async (text: string) => {
    const row = page.locator('.trow', { hasText: text }).first();
    await row.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const box = (await row.locator('.body').boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 10); await page.mouse.down(); await page.mouse.move(box.x + 30, box.y + 22, { steps: 3 });
    return box;
  };
  const drag = async (text: string, dx: number) => { const b = await grab(text); await page.mouse.move(b.x + 30 + dx, b.y + 12, { steps: 8 }); await page.mouse.up(); };
  const subs = page.locator('.trow.sub');
  const before = await subs.count();
  await drag('Order printer paper', 130);
  await expect(subs).toHaveCount(before + 1);
  await drag('Order printer paper', -90);
  await expect(subs).toHaveCount(before);

  const low = page.locator('section[aria-label="Low priority"] .trow:not(.sub) .t');
  const order = await low.allInnerTexts();
  const last = order[order.length - 1];
  await grab(last);
  const target = (await page.locator('.trow', { hasText: order[0] }).first().boundingBox())!;
  await page.mouse.move(target.x + 40, target.y + 6, { steps: 12 }); await page.mouse.up();
  await expect(low.first()).toHaveText(last);

  await drag('Launch post draft', 130);   // it has subtasks, so it cannot become one
  await expect(page.locator('.tnote')).toHaveCount(1);
  await button(page, /^Overdue/).click();
  await expect(page.locator('.trow:not(.sub)')).toHaveCount(1);
  await button(page, /^All/).click(); await button(page, /^High/).click();
  await expect(page.locator('section.pgroup')).toHaveCount(1);
  await button(page, 'Clear').click();
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
});

test('a calendar entry can be copied into the plan', async ({ page }) => {
  await open(page, '/#/plan?demo');
  const event = page.getByText('Customer call').first();
  await event.scrollIntoViewIfNeeded(); await event.click();
  await expect(page.locator('.fgrid.with .ib[aria-label="Track now"]')).toHaveCount(1);
  await button(page, /Copy to plan/).click();
  await expect(page.getByRole('dialog').getByText('Customer call').first()).toBeVisible();
});

test('the app fits the window and settings has the usual sections', async ({ page }) => {
  await open(page, '/#/settings');
  for (const name of ['Sync', 'Appearance', 'About']) await expect(page.getByRole('heading', { name, exact: false }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the bottom bar does not cover the last task', async ({ page }) => {
  phoneOnly();
  await open(page, '/#/tasks?demo');
  const rows = page.locator('.trow');
  await expect(rows.first()).toBeVisible();
  await page.locator('.scroll[data-scroll]').evaluate((e) => { e.scrollTop = e.scrollHeight; });
  const row = (await rows.last().boundingBox())!;
  const covered = await page.evaluate(([x, y]) => !document.elementFromPoint(x, y)?.closest('.trow'), [row.x + 100, row.y + row.height / 2]);
  expect(covered).toBe(false);
});

test('the day grid ends just above the composer, without blank space', async ({ page }) => {
  phoneOnly();
  await open(page, '/#/plan?demo');
  const grid = page.locator('.grid');
  await expect(grid).toBeVisible();
  await page.locator('.scroll[data-scroll]').evaluate((e) => { e.scrollTop = e.scrollHeight; });
  const g = (await grid.boundingBox())!;
  const t = (await page.locator('.timer').boundingBox())!;
  expect(t.y - (g.y + g.height)).toBeGreaterThanOrEqual(0);
  expect(t.y - (g.y + g.height)).toBeLessThan(24);
});
