#!/usr/bin/env python3
"""AI usage log for building planhd.

    python3 scripts/usage.py snapshot --note "auto-compact"     # read the session transcripts, append to docs/usage.jsonl, rebuild docs/USAGE.md
    python3 scripts/usage.py add --session ID --cost 19.9 --input 110839 --output 432121 --cache-read 99174593 --cache-write 1409450 --note "compact"
                                                                # same, from numbers you were given (for example the `usage` block of get_session)
    python3 scripts/usage.py report                             # rebuild docs/USAGE.md only

Claude Code keeps a transcript per session (~/.claude/projects/*/<session>.jsonl) with a running `cost-state` record: cost, tokens per
model, API time, lines changed. A snapshot copies the latest one. Snapshots are cumulative per session; the report shows the deltas.
Nothing from the conversation itself is copied, only the counters.

The report also estimates energy, carbon and water from the token counts (see IMPACT below) and writes badge files to docs/badges/.
"""
import argparse, datetime as dt, glob, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, 'docs', 'usage.jsonl')
MD = os.path.join(ROOT, 'docs', 'USAGE.md')
BADGES = os.path.join(ROOT, 'docs', 'badges')

# Rough footprint model. Anthropic does not publish energy per token, so these are assumptions, not measurements.
# Calibration: a short chat prompt (about 2,000 tokens in, 400 out) comes to about 0.3 Wh, the order of magnitude Google reports for a median
# Gemini text prompt (0.24 Wh, 0.03 gCO2e, 0.26 mL water; arXiv 2508.15734) and commonly estimated for ChatGPT (0.3 Wh).
# Cached input is read from memory instead of recomputed, so it is priced at a tenth of fresh input. Thinking tokens count as output.
# Published estimates differ by about an order of magnitude, hence the low and high cases (x0.3 and x3 on energy).
WH_PER_MTOK = {'in': 50.0, 'out': 500.0, 'cache_read': 5.0, 'cache_write': 60.0}
ENERGY_SPREAD = (0.3, 3.0)
GRID_KG_PER_KWH = (0.1, 0.4, 0.7)     # clean grid, about the world average, carbon-heavy grid
WATER_L_PER_KWH = 1.1                 # Google: 0.26 mL for 0.24 Wh
CAR_KG_PER_KM = 0.17                  # average petrol car, for scale


def transcripts():
    base = os.environ.get('CLAUDE_CONFIG_DIR') or os.path.expanduser('~/.claude')
    return glob.glob(os.path.join(base, 'projects', '*', '*.jsonl'))


def last_cost_state(path):
    last = None
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            if '"cost-state"' in line:
                try:
                    d = json.loads(line)
                except ValueError:
                    continue
                if d.get('type') == 'cost-state':
                    last = d
    return last


def entry_from_cost_state(d, note):
    models = {}
    for name, m in (d.get('modelUsage') or {}).items():
        models[name] = {'in': m.get('inputTokens', 0), 'out': m.get('outputTokens', 0), 'think': m.get('thinkingTokens', 0),
                        'cache_read': m.get('cacheReadInputTokens', 0), 'cache_write': m.get('cacheCreationInputTokens', 0),
                        'web': m.get('webSearchRequests', 0), 'cost': round(m.get('costUSD', 0), 4)}
    return {'t': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'session': d.get('sessionId'), 'note': note,
            'cost': round(d.get('totalCostUSD', 0), 4), 'api_ms': d.get('totalAPIDuration', 0), 'wall_ms': d.get('totalDuration', 0),
            'lines_added': d.get('totalLinesAdded', 0), 'lines_removed': d.get('totalLinesRemoved', 0), 'models': models}


def read_log():
    if not os.path.exists(LOG):
        return []
    with open(LOG, encoding='utf-8') as f:
        return [json.loads(x) for x in f if x.strip()]


def append(e):
    prev = [x for x in read_log() if x['session'] == e['session']]
    if prev and abs(prev[-1]['cost'] - e['cost']) < 0.0001:
        return False
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(json.dumps(e, sort_keys=True) + '\n')
    return True


def tok(n):
    return f'{n / 1e6:.2f}M' if n >= 1e6 else f'{n / 1e3:.1f}k' if n >= 1e3 else str(int(n))


def total(e, k):
    return sum(m.get(k, 0) for m in e['models'].values())


def footprint(models):
    wh = sum(WH_PER_MTOK['in'] * m['in'] + WH_PER_MTOK['out'] * (m['out'] + m['think']) + WH_PER_MTOK['cache_read'] * m['cache_read']
             + WH_PER_MTOK['cache_write'] * m['cache_write'] for m in models.values()) / 1e6
    return wh


def fmt_energy(wh):
    return f'{wh / 1000:.1f} kWh' if wh >= 1000 else f'{wh:.0f} Wh'


def fmt_mass(kg):
    return f'{kg:.2f} kg' if kg >= 1 else f'{kg * 1000:.0f} g'


def badge(name, label, message, color):
    os.makedirs(BADGES, exist_ok=True)
    with open(os.path.join(BADGES, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'schemaVersion': 1, 'label': label, 'message': message, 'color': color}, f)
        f.write('\n')


def report():
    log = read_log()
    if not log:
        return
    latest = {}
    for e in log:
        latest[e['session']] = e          # the last snapshot of each session is its total
    sessions = sorted(latest.values(), key=lambda e: e['t'])
    models = {}
    for e in sessions:
        for n, m in e['models'].items():
            a = models.setdefault(n, {k: 0 for k in ('in', 'out', 'think', 'cache_read', 'cache_write', 'web', 'cost')})
            for k in a:
                a[k] += m.get(k, 0)
    cost = sum(e['cost'] for e in sessions)
    all_tokens = sum(m[k] for m in models.values() for k in ('in', 'out', 'think', 'cache_read', 'cache_write'))
    wh = footprint(models)
    lo, hi = wh * ENERGY_SPREAD[0], wh * ENERGY_SPREAD[1]
    co2 = wh / 1000 * GRID_KG_PER_KWH[1]
    try:
        commits = subprocess.run(['git', '-C', ROOT, 'rev-list', '--count', 'HEAD'], capture_output=True, text=True).stdout.strip()
    except OSError:
        commits = '?'
    L = ['# AI usage building PlanHD', '',
         f'Generated by `scripts/usage.py` from `docs/usage.jsonl` on {dt.date.today().isoformat()}. Only counters are stored, never conversation text.', '',
         f'**Total: ${cost:,.2f}** across {len(sessions)} session(s), {commits} commits, '
         f'{sum(e["lines_added"] for e in sessions):,} lines added by the edit tools, {sum(e["api_ms"] for e in sessions) / 3.6e6:.1f} h of model time.', '',
         '## By model', '', '| Model | Input | Output | Thinking | Cache read | Cache write | Web searches | Cost |', '|---|---:|---:|---:|---:|---:|---:|---:|']
    for n, m in sorted(models.items(), key=lambda kv: -kv[1]['cost']):
        L.append(f"| {n} | {tok(m['in'])} | {tok(m['out'])} | {tok(m['think'])} | {tok(m['cache_read'])} | {tok(m['cache_write'])} | {int(m['web'])} | ${m['cost']:.2f} |")
    L += ['', 'Cache reads are the same context re-read on every turn, so they dwarf everything else and cost far less per token than input.', '',
          '## Snapshots', '', 'Each row is a snapshot; the deltas are since the previous snapshot of the same session.', '',
          '| When (UTC) | Session | Note | Cost | Δ cost | Δ output | Δ cache read | Lines added |', '|---|---|---|---:|---:|---:|---:|---:|']
    prev = {}
    for e in log:
        p = prev.get(e['session'])
        dc = e['cost'] - (p['cost'] if p else 0)
        do = total(e, 'out') - (total(p, 'out') if p else 0)
        dr = total(e, 'cache_read') - (total(p, 'cache_read') if p else 0)
        L.append(f"| {e['t'].replace('T', ' ')[:16]} | {str(e['session'])[:8]} | {e.get('note') or ''} | ${e['cost']:.2f} | +${dc:.2f} | +{tok(do)} | +{tok(dr)} | {e['lines_added']} |")
        prev[e['session']] = e
    L += ['', '## Estimated footprint', '',
          f'Roughly **{fmt_energy(wh)}** of electricity (plausible range {fmt_energy(lo)} to {fmt_energy(hi)}), about **{fmt_mass(co2)} CO2e** on an average grid '
          f'({fmt_mass(lo / 1000 * GRID_KG_PER_KWH[0])} to {fmt_mass(hi / 1000 * GRID_KG_PER_KWH[2])} across the range), and about {wh / 1000 * WATER_L_PER_KWH:.1f} L of water for cooling. '
          f'The central CO2e equals about {co2 / CAR_KG_PER_KM:.1f} km in an average petrol car.', '',
          '**This is an estimate, not a measurement.** Anthropic does not publish energy per token. The figures come from the token counts above and these assumptions:', '',
          '| | Wh per million tokens |', '|---|---:|']
    for k, label in (('in', 'Fresh input'), ('out', 'Output and thinking'), ('cache_read', 'Cached input read'), ('cache_write', 'Cache write')):
        L.append(f'| {label} | {WH_PER_MTOK[k]:g} |')
    L += ['', f'- Calibrated so a short chat prompt (about 2,000 tokens in, 400 out) is about 0.3 Wh, the order of magnitude Google reports for a median Gemini prompt ([0.24 Wh, 0.03 gCO2e, 0.26 mL water](https://cloud.google.com/blog/products/infrastructure/measuring-the-environmental-impact-of-ai-inference), [paper](https://arxiv.org/abs/2508.15734)) and commonly estimated for ChatGPT.',
          f'- Published estimates differ by about an order of magnitude, so the range multiplies energy by {ENERGY_SPREAD[0]} and {ENERGY_SPREAD[1]}.',
          f'- Carbon uses {GRID_KG_PER_KWH[1]} kg CO2e per kWh (about the world average); the range uses {GRID_KG_PER_KWH[0]} and {GRID_KG_PER_KWH[2]}. Water is {WATER_L_PER_KWH} L per kWh, from the same Google figure.',
          '- Not counted: training the models, making the hardware, the developer\'s own devices, and the apps\' runtime (the app is a static site with no server).',
          '', 'Tune `WH_PER_MTOK` and the other constants at the top of `scripts/usage.py` if better numbers appear.']
    open(MD, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    badge('tokens', 'AI tokens', tok(all_tokens), 'blue')
    badge('cost', 'AI cost', f'${cost:,.0f}', 'blue')
    badge('energy', 'AI energy (est.)', fmt_energy(wh), 'green')
    badge('co2', 'AI CO2e (est.)', fmt_mass(co2), 'green')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('snapshot'); s.add_argument('--note', default=''); s.add_argument('--quiet', action='store_true')
    s.add_argument('--session', help='only this session id (default: every transcript found)')
    a = sub.add_parser('add'); a.add_argument('--session', required=True); a.add_argument('--note', default='')
    a.add_argument('--cost', type=float, required=True); a.add_argument('--input', type=int, default=0); a.add_argument('--output', type=int, default=0)
    a.add_argument('--cache-read', type=int, default=0); a.add_argument('--cache-write', type=int, default=0); a.add_argument('--model', default='total (from get_session)')
    sub.add_parser('report')
    args = ap.parse_args()
    if args.cmd == 'snapshot':
        n = 0
        for p in transcripts():
            if args.session and args.session not in p:
                continue
            d = last_cost_state(p)
            if d and append(entry_from_cost_state(d, args.note)):
                n += 1
        report()
        if not args.quiet:
            print(f'{n} new snapshot(s). docs/USAGE.md updated.' if n else 'No change since the last snapshot, or no transcript found. Use `add` with numbers from get_session.')
    elif args.cmd == 'add':
        e = {'t': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'session': args.session, 'note': args.note, 'cost': round(args.cost, 4),
             'api_ms': 0, 'wall_ms': 0, 'lines_added': 0, 'lines_removed': 0,
             'models': {args.model: {'in': args.input, 'out': args.output, 'think': 0, 'cache_read': args.cache_read, 'cache_write': args.cache_write, 'web': 0, 'cost': round(args.cost, 4)}}}
        print('Recorded.' if append(e) else 'No change since the last snapshot.')
        report()
    else:
        report()


if __name__ == '__main__':
    main()
