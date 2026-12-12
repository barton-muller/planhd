#!/usr/bin/env python3
"""Safe edits to planhd data. Run from the planhd/ folder of the data repo.

    import sys; sys.path.insert(0, 'scripts')
    from data import *
    db, orig = load()
    t = task(db, 'Reply to supervisor', prio=3, due='2026-12-11', project=project(db, 'Thesis', 'blue'))
    done(db, t)
    save(db, orig)

Everything that is not a plain read goes through save(), which refuses invalid data, hard deletes, and changed records whose
updatedAt was not bumped (the functions here bump it for you).
"""
import copy, datetime as dt, glob, json, os, sys, time, uuid

COLORS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'magenta', 'base']
COLLS = ['projects', 'tasks', 'boxes', 'triage', 'evmeta']  # live in data.json; entries live in time/YYYY-MM.json


def now():
    return int(time.time() * 1000)


def ts(text):
    """'2026-12-10 14:30' (local time) to epoch milliseconds."""
    return int(dt.datetime.strptime(text, '%Y-%m-%d %H:%M').timestamp() * 1000)


def fmt(ms):
    return dt.datetime.fromtimestamp(ms / 1000).strftime('%Y-%m-%d %H:%M')


def _uid(prefix):
    return prefix + uuid.uuid4().hex[:7]


def _canon(v):
    return json.dumps(v, sort_keys=True, indent=1, ensure_ascii=False) + '\n'


def _read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def load():
    """Returns (db, orig). db['data'] is data.json, db['months'] maps 'time/YYYY-MM.json' to its entries."""
    data = _read('data.json') if os.path.exists('data.json') else {'v': 1, 'projects': {}, 'tasks': {}, 'boxes': {}, 'triage': {}, 'evmeta': {}, 'running': {'updatedAt': 0, 'value': None}}
    for c in COLLS:
        data.setdefault(c, {})
    months = {p: _read(p).get('entries', {}) for p in sorted(glob.glob('time/*.json'))}
    # Tasks finished long ago are kept by the app in done/YYYY.json. They are read here so they can be found; if one is changed it is saved
    # into data.json and the app moves it back on its next sync.
    for p in sorted(glob.glob('done/*.json')):
        for k, t in _read(p).get('tasks', {}).items():
            if k not in data['tasks'] or t.get('updatedAt', 0) > data['tasks'][k].get('updatedAt', 0):
                data['tasks'][k] = t
    db = {'data': data, 'months': months}
    return db, copy.deepcopy(db)


def _put(coll, rec_id, fields):
    rec = coll.get(rec_id, {'id': rec_id})
    rec.update({k: v for k, v in fields.items() if v is not None})
    rec['updatedAt'] = max(now(), rec.get('updatedAt', 0) + 1)
    coll[rec_id] = rec
    return rec_id


def project(db, name, color='base'):
    """Finds a live project by name, or makes it. Returns its id."""
    for p in db['data']['projects'].values():
        if p['name'].lower() == name.lower() and not p.get('deleted'):
            return p['id']
    return _put(db['data']['projects'], _uid('p_'), {'name': name, 'color': color})


def task(db, title=None, id=None, **kw):
    """Creates a task, or updates the one with this id. Fields: prio 0-3 (3 high), due 'YYYY-MM-DD', project id, est minutes,
    today 'YYYY-MM-DD', notes, parent task id, done (epoch ms), repeat (day, weekday, week, month, year), order (manual position among
    siblings, lower first), created (epoch ms, set for you on new tasks)."""
    tid = id or _uid('t_')
    f = dict(kw)
    if title is not None:
        f['title'] = title
    if id is None:
        f.setdefault('prio', 0)
        f.setdefault('created', now())
    return _put(db['data']['tasks'], tid, f)


def _next_due(frm, repeat):
    d = dt.date.fromisoformat(frm)
    if repeat == 'day':
        return (d + dt.timedelta(days=1)).isoformat()
    if repeat == 'week':
        return (d + dt.timedelta(days=7)).isoformat()
    if repeat == 'weekday':
        d += dt.timedelta(days=1)
        while d.weekday() >= 5:
            d += dt.timedelta(days=1)
        return d.isoformat()
    months = 1 if repeat == 'month' else 12
    y, m = divmod(d.year * 12 + d.month - 1 + months, 12)
    last = (dt.date(y + (m + 1) // 12, (m + 1) % 12 + 1, 1) - dt.timedelta(days=1)).day
    return dt.date(y, m + 1, min(d.day, last)).isoformat()


def done(db, tid, undo=False):
    """Marks a task done (or not done). A repeating task (repeat: day, weekday, week, month or year) also gets its next occurrence, as in the app."""
    t = db['data']['tasks'][tid]
    if undo:
        t.pop('done', None)
        t['updatedAt'] = max(now(), t['updatedAt'] + 1)
    else:
        _put(db['data']['tasks'], tid, {'done': now()})
        if t.get('repeat') in ('day', 'weekday', 'week', 'month', 'year'):
            today = dt.date.today().isoformat()
            due = _next_due(t.get('due') or today, t['repeat'])
            while due <= today:
                due = _next_due(due, t['repeat'])
            keep = {k: t[k] for k in ('title', 'prio', 'project', 'est', 'notes', 'repeat') if k in t}
            task(db, due=due, created=now(), **{k: v for k, v in keep.items() if k != 'title'}, title=keep.get('title'))


def box(db, task_id, start, end):
    """A planned timebox for a task. start and end are 'YYYY-MM-DD HH:MM' local time."""
    return _put(db['data']['boxes'], _uid('b_'), {'task': task_id, 'start': ts(start), 'end': ts(end)})


def entry(db, start, end, desc='', task_id=None, project_id=None):
    """A tracked time entry. Goes into the month file of its start."""
    s, e = ts(start), ts(end)
    path = 'time/' + fmt(s)[:7] + '.json'
    months = db['months'].setdefault(path, {})
    return _put(months, _uid('e_'), {'start': s, 'end': e, 'desc': desc, 'task': task_id, 'project': project_id})


def kill(db, coll, rec_id):
    """Tombstone: marks a record deleted. coll is one of projects, tasks, boxes, triage, evmeta, or an entries month path."""
    src = db['months'][coll] if coll.startswith('time/') else db['data'][coll]
    _put(src, rec_id, {'deleted': True})


def _check(db):
    d = db['data']
    problems = []
    for c in COLLS:
        for k, r in d[c].items():
            if r.get('id') != k:
                problems.append(f'{c}/{k}: id must equal its key')
            if not isinstance(r.get('updatedAt'), int):
                problems.append(f'{c}/{k}: updatedAt must be epoch milliseconds')
    for k, t in d['tasks'].items():
        if t.get('prio') not in (0, 1, 2, 3):
            problems.append(f'task {k}: prio must be 0 to 3')
        for f in ('due', 'today'):
            if t.get(f):
                try:
                    dt.date.fromisoformat(t[f])
                except ValueError:
                    problems.append(f'task {k}: {f} must be YYYY-MM-DD')
        if t.get('parent') and t['parent'] not in d['tasks']:
            problems.append(f'task {k}: parent {t["parent"]} does not exist')
        if t.get('project') and t['project'] not in d['projects']:
            problems.append(f'task {k}: project {t["project"]} does not exist')
    for k, p in d['projects'].items():
        if p.get('color') not in COLORS:
            problems.append(f'project {k}: colour must be one of {COLORS}')
    for k, b in d['boxes'].items():
        if b['task'] not in d['tasks'] or b['end'] <= b['start']:
            problems.append(f'box {k}: needs an existing task and end after start')
    for path, es in db['months'].items():
        for k, e in es.items():
            if e['end'] <= e['start']:
                problems.append(f'{path} {k}: end must be after start')
            if 'time/' + fmt(e['start'])[:7] + '.json' != path:
                problems.append(f'{path} {k}: entry belongs in the month file of its start')
    return problems


def _changes(new, old, where, problems):
    for k, r in old.items():
        if k not in new:
            problems.append(f'{where}/{k}: records may not be removed, use kill()')
    for k, r in new.items():
        if k in old and r != old[k] and r.get('updatedAt', 0) <= old[k].get('updatedAt', 0):
            problems.append(f'{where}/{k}: changed without a newer updatedAt')


def save(db, orig):
    problems = _check(db)
    for c in COLLS:
        _changes(db['data'][c], orig['data'][c], c, problems)
    for path, es in db['months'].items():
        _changes(es, orig['months'].get(path, {}), path, problems)
    for path, es in orig['months'].items():
        if path not in db['months']:
            problems.append(f'{path}: file may not be removed')
    if problems:
        sys.exit('Not saved:\n  ' + '\n  '.join(problems))
    run_new, run_old = db['data'].get('running'), orig['data'].get('running')
    if run_new != run_old and run_new['updatedAt'] <= run_old['updatedAt']:
        sys.exit('Not saved: running timer changed without a newer updatedAt')
    if db['data'] != orig['data']:
        with open('data.json', 'w', encoding='utf-8') as f:
            f.write(_canon({**db['data'], 'v': 1}))
    os.makedirs('time', exist_ok=True)
    for path, es in db['months'].items():
        if es != orig['months'].get(path):
            with open(path, 'w', encoding='utf-8') as f:
                f.write(_canon({'v': 1, 'entries': es}))
    print('Saved.')


def summary(db=None):
    db = db or load()[0]
    d = db['data']
    live = lambda m: [r for r in m.values() if not r.get('deleted')]
    pname = lambda i: d['projects'].get(i, {}).get('name', '-') if i else '-'
    today = dt.date.today().isoformat()
    open_tasks = [t for t in live(d['tasks']) if not t.get('done') and not t.get('parent')]
    print(f'{len(open_tasks)} open tasks')
    for t in sorted(open_tasks, key=lambda t: (-t.get('prio', 0), t.get('due') or '9999', t['title'])):
        flag = ' [today]' if t.get('today') and t['today'] <= today else ''
        print(f"  P{t.get('prio', 0)} {t.get('due') or '          '} {pname(t.get('project')):<12} {t['title']}{flag}  ({t['id']})")
    for b in sorted(live(d['boxes']), key=lambda b: b['start']):
        if fmt(b['start'])[:10] >= today:
            print(f"  planned {fmt(b['start'])} to {fmt(b['end'])[11:]}  {d['tasks'].get(b['task'], {}).get('title', '?')}")
    r = d['running']['value']
    print('Running:', f"{r['desc'] or '(no description)'} since {fmt(r['start'])}" if r else 'nothing')
    week = {}
    for es in db['months'].values():
        for e in live(es):
            day = fmt(e['start'])[:10]
            if day >= (dt.date.today() - dt.timedelta(days=6)).isoformat():
                week.setdefault(day, {}).setdefault(pname(e.get('project')), 0)
                week[day][pname(e.get('project'))] += (e['end'] - e['start']) / 3600000
    for day in sorted(week):
        print(' ', day, ', '.join(f'{k} {v:.1f}h' for k, v in sorted(week[day].items())))


if __name__ == '__main__':
    summary()
