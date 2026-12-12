import assert from 'node:assert/strict';
import { memoryStore } from 'git-as-backend/store';
import * as m from '../src/model.ts';

const T = (id, t, extra = {}) => ({ id, title: id, prio: 0, updatedAt: t, ...extra });
const S = (patch) => ({ ...m.emptyState(), ...patch });

// merge: newest wins, tombstone beats older edit, new records union
{
  const a = S({ tasks: { x: T('x', 10, { title: 'old' }), y: T('y', 5) } });
  const b = S({ tasks: { x: T('x', 20, { deleted: true }), z: T('z', 1) } });
  const r = m.mergeState(a, b);
  assert.equal(r.tasks.x.deleted, true);
  assert.deepEqual(Object.keys(r.tasks).sort(), ['x', 'y', 'z']);
  assert.deepEqual(m.mergeState(b, a).tasks.x.deleted, true);
  assert.equal(m.mergeState(a, a).tasks.x.title, 'old');
}

// files round trip, deterministic, entries sharded by month
{
  const e = (id, start) => ({ id, updatedAt: 1, start, end: start + 3600e3, desc: id });
  const s = S({ tasks: { t: T('t', 1, { notes: undefined }) }, entries: { a: e('a', new Date(2026, 10, 30, 10).getTime()), b: e('b', new Date(2026, 11, 1, 10).getTime()) } });
  const f = m.toFiles(s);
  assert.deepEqual(Object.keys(f).sort(), ['data.json', 'time/2026-11.json', 'time/2026-12.json']);
  assert.deepEqual(m.fromFiles(f).entries, s.entries);
  assert.equal(m.toFiles(m.fromFiles(f))['data.json'], f['data.json']);
}

// ordering: priority groups high to low, due date ascending with undated last
{
  const g = m.groupTasks([T('n', 1, { prio: 0 }), T('a', 1, { prio: 3, due: '2026-12-20' }), T('b', 1, { prio: 3, due: '2026-12-11' }), T('c', 1, { prio: 3 }), T('d', 1, { prio: 2 })]);
  assert.deepEqual(g.map((x) => x.prio), [3, 2, 0]);
  assert.deepEqual(g[0].tasks.map((t) => t.id), ['b', 'a', 'c']);
}

// order within a group: manual positions first, then due date, then when it was made, then title
{
  const g = m.groupTasks([T('a', 1, { prio: 1, due: '2026-12-20', created: 5 }), T('b', 1, { prio: 1, created: 3 }), T('c', 1, { prio: 1, created: 1 }), T('d', 1, { prio: 1, due: '2026-12-11', created: 9 })])[0].tasks.map((x) => x.id);
  assert.deepEqual(g, ['d', 'a', 'c', 'b']);
  const o = m.groupTasks([T('a', 1, { prio: 1, order: 2000 }), T('b', 1, { prio: 1, order: 1000 }), T('c', 1, { prio: 1, due: '2026-12-01' })])[0].tasks.map((x) => x.id);
  assert.deepEqual(o, ['b', 'a', 'c']);
}

// repeating tasks, prefs, and the archive of old done tasks
{
  assert.equal(m.nextDue('2026-01-31', { every: 1, unit: 'month' }), '2026-02-28');
  assert.equal(m.nextDue('2026-12-11', { every: 3, unit: 'day' }), '2026-12-14');
  assert.equal(m.nextDue('2026-12-11', { every: 1, unit: 'year' }), '2027-12-11');
  assert.equal(m.nextDue('2026-12-11', { every: 2, unit: 'week' }), '2026-12-25');
  assert.equal(m.nextDue('2026-12-11', { every: 2, unit: 'month' }), '2027-02-11');
  assert.equal(m.describeRepeat({ every: 2, unit: 'week' }), 'Every 2 weeks');
  assert.deepEqual(m.sanitizeState({ tasks: { a: { id: 'a', title: 't', repeat: 'week' } } }).tasks.a.repeat, { every: 1, unit: 'week' });
  const day = 86400e3, nowTs = Date.UTC(2026, 11, 11);
  const s = S({ tasks: { a: T('a', 1, { done: nowTs - 10 * day }), b: T('b', 1, { done: nowTs - 400 * day }), c: T('c', 1) }, prefs: { updatedAt: 5, value: { team: 'fox', dayStart: 7 } } });
  const f = m.toFiles(s, nowTs);
  assert.ok(f['done/2025.json'] && JSON.parse(f['data.json']).tasks.a && !JSON.parse(f['data.json']).tasks.b);
  assert.deepEqual(Object.keys(m.fromFiles(f).tasks).sort(), ['a', 'b', 'c']);
  assert.deepEqual(m.fromFiles(f).prefs, { updatedAt: 5, value: { team: 'fox', dayStart: 7 } });
  assert.equal(m.mergeState(s, S({ prefs: { updatedAt: 9, value: { team: 'mouse' } } })).prefs.value.team, 'mouse');
  assert.deepEqual(m.sanitizeState({ prefs: { updatedAt: 1, value: { team: 'bad', dayStart: 99, cals: ['x', 5] } } }).prefs.value, { cals: ['x'] });
  assert.equal(m.sanitizeState({ tasks: { a: { id: 'a', title: 't', repeat: { every: 0, unit: 'hour' } } } }).tasks.a.repeat, undefined);
}

// timer: start, switch, stop; very short runs are dropped; stop beats start in merge by clock
{
  let s = m.startRunning(S(), { start: 1000, desc: 'a' }, 1000);
  s = m.startRunning(s, { start: 61000, desc: 'b' }, 61000);
  assert.equal(Object.values(s.entries).length, 1);
  assert.equal(s.running.value.desc, 'b');
  s = m.stopRunning(s, 61500);
  assert.equal(s.running.value, null);
  assert.equal(Object.values(s.entries).length, 1);
}

// stats: entry across midnight is split between days; running timer counts
{
  const at = (d, h, mi = 0) => new Date(2026, 11, d, h, mi).getTime();
  const s = S({ projects: { p: { id: 'p', name: 'P', color: 'blue', updatedAt: 1 } }, entries: { a: { id: 'a', updatedAt: 1, start: at(10, 23), end: at(11, 1), desc: '', project: 'p' } }, running: { updatedAt: 1, value: { start: at(11, 8), desc: '' } } });
  const r = m.dailyStats(s, '2026-12-10', '2026-12-11', at(11, 9));
  assert.equal(r.byDay['2026-12-10'].p, 3600e3);
  assert.equal(r.byDay['2026-12-11'].p, 3600e3);
  assert.equal(r.byDay['2026-12-11'][''], 3600e3);
  assert.equal(r.total, 3 * 3600e3);
}

// dates
assert.equal(m.addDays('2026-12-31', 1), '2027-01-01');
assert.equal(m.dateKey(m.dayStart('2026-03-29')), '2026-03-29');
assert.equal(m.daysBetween('2026-12-30', '2027-01-02').length, 4);


// equal timestamps resolve the same way on both sides
{
  const a = S({ tasks: { x: T('x', 10, { title: 'A' }) } });
  const b = S({ tasks: { x: T('x', 10, { title: 'B' }) } });
  assert.equal(m.mergeState(a, b).tasks.x.title, m.mergeState(b, a).tasks.x.title);
}

// ids do not collide in practice
{
  const ids = new Set(Array.from({ length: 50000 }, () => m.uid('e_')));
  assert.equal(ids.size, 50000);
  assert.match(m.uid('t_'), /^t_[0-9a-f]{12}$/);
}

// untrusted data is repaired, not dropped; unknown fields survive; bad JSON names the file
{
  const bad = { tasks: { a: { id: 'a', title: 5, prio: 9, updatedAt: 'x', due: 'soon', extra: 1 }, b: 'nope' }, projects: { p: { name: 'P', color: 'red); evil', updatedAt: 2 } }, running: { updatedAt: 1, value: { start: 'now' } } };
  const r = m.sanitizeState(bad);
  assert.deepEqual(Object.keys(r.tasks), ['a']);
  assert.equal(r.tasks.a.title, '(untitled)');
  assert.equal(r.tasks.a.prio, 0);
  assert.equal(r.tasks.a.updatedAt, 0);
  assert.equal(r.tasks.a.due, undefined);
  assert.equal(r.tasks.a.extra, 1);
  assert.equal(r.projects.p.color, 'base');
  assert.equal(typeof r.running.value.start, 'number');
  assert.deepEqual(m.sanitizeState(null), m.emptyState());
  assert.throws(() => m.fromFiles({ 'data.json': '{oops' }), /data\.json.*not valid JSON/);
}

// old read and dropped triage decisions are pruned, todo ones are kept
{
  const t = (id, decision, at) => ({ id, decision, updatedAt: at });
  const day = 86400e3;
  const s = S({ triage: { a: t('a', 'read', 1), b: t('b', 'todo', 1), c: t('c', 'drop', 1000 * day), d: t('d', 'read', 1000 * day), 'm:1': t('m:1', 'read', 1000 * day), 'm:2': t('m:2', 'snooze', 1000 * day) } });
  assert.deepEqual(Object.keys(m.pruneTriage(s, 1050 * day, 90).triage).sort(), ['b', 'c', 'd', 'm:2']);
  // sender and subject from older records are stripped on read
  const old = m.sanitizeState({ triage: { x: { id: 'x', decision: 'todo', subject: 'Salary', from: 'Boss', updatedAt: 5, task: 't' } } });
  assert.deepEqual(old.triage.x, { id: 'x', decision: 'todo', updatedAt: 5, task: 't' });
}

// only https links are opened
assert.equal(m.safeUrl('javascript:alert(1)'), undefined);
assert.equal(m.safeUrl('https://github.com/a/b/pull/1'), 'https://github.com/a/b/pull/1');

// sync over a memory store: two devices converge, files only written when changed
{
  const { syncState } = await import('../src/syncCore.ts');
  const store = memoryStore();
  store.files; // initial commit so the branch exists
  await store.commit(null, {}, 'x').catch(() => {});
  const mk = (t) => S({ tasks: { [t]: T(t, 100) } });
  const a = await syncState(store, mk('a'));
  const b = await syncState(store, mk('b'));
  assert.deepEqual(Object.keys(b.tasks).sort(), ['a', 'b']);
  const a2 = await syncState(store, a);
  assert.deepEqual(Object.keys(a2.tasks).sort(), ['a', 'b']);
  const before = JSON.stringify(store.files);
  await syncState(store, a2);
  assert.equal(JSON.stringify(store.files), before);
  // a commit sneaks in between fetch and commit: retried and merged
  let n = 0;
  store.beforeCommit = () => { if (!n++) store.commitElsewhere({ 'data.json': m.toFiles(S({ tasks: { c: T('c', 200) } }))['data.json'] }); };
  const c = await syncState(store, S({ tasks: { d: T('d', 300) } }));
  assert.deepEqual(Object.keys(c.tasks).sort(), ['a', 'b', 'c', 'd']);
}
// a momentary GitHub 500 on the commit is retried; a real error is not
{
  const { syncState } = await import('../src/syncCore.ts');
  const store = memoryStore();
  await store.commit(null, {}, 'x').catch(() => {});
  const real = store.commit.bind(store);
  let fails = 1;
  const flaky = { ...store, fetch: store.fetch.bind(store), read: store.read.bind(store), commit: async (...a) => { if (fails-- > 0) throw new Error('GitHub 500 for PATCH /git/refs/heads/main'); return real(...a); } };
  const r = await syncState(flaky, S({ tasks: { f: T('f', 5) } }), {}, 0);
  assert.ok(r.tasks.f);
  assert.ok(store.files['data.json'].includes('"f"'));
  fails = 1;
  const bad = { ...flaky, commit: async () => { throw new Error('GitHub 403: no permission'); } };
  await assert.rejects(() => syncState(bad, S({ tasks: { g: T('g', 6) } }), {}, 0), /403/);
}
console.log('model-check ok');
