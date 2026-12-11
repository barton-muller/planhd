#!/usr/bin/env python3
"""Writes THIRD_PARTY_LICENSES.md and public/licenses.txt: the licences of what PlanHD builds on.

    python3 scripts/licenses.py        # needs node_modules (npm install) and cargo

Web app: the runtime npm packages that end up in the bundle. Apps: the Rust crates of src-tauri (from `cargo metadata`) and the Android
libraries. Standard licence texts are appended once; each entry lists its name, version, licence and authors or repository.
"""
import glob, json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)


def npm_pkg(name):
    p = os.path.join('node_modules', name, 'package.json')
    return json.load(open(p)) if os.path.exists(p) else None


def lic(j):
    l = j.get('license')
    return l if isinstance(l, str) else (l or {}).get('type') or '?'


def closure(roots):
    seen, todo = {}, list(roots)
    while todo:
        n = todo.pop()
        if n in seen:
            continue
        j = npm_pkg(n)
        if not j:
            continue
        seen[n] = j
        todo += list((j.get('dependencies') or {}).keys())
    return seen


npm = closure(['react', 'react-dom', 'idb-keyval', 'git-as-backend'])
for d in sorted(os.listdir('node_modules')):          # the service worker bundles Workbox
    if d.startswith('workbox-') and npm_pkg(d):
        npm[d] = npm_pkg(d)

meta = json.loads(subprocess.run(['cargo', 'metadata', '--format-version', '1', '--manifest-path', 'src-tauri/Cargo.toml'], capture_output=True, text=True, check=True).stdout)
rust = sorted((p for p in meta['packages'] if p['name'] != 'planhd'), key=lambda p: (p['name'], p['version']))

ANDROID = [
    ('androidx.webkit:webkit', 'Apache-2.0', 'Android Open Source Project'),
    ('androidx.core, androidx.appcompat, androidx.activity (Tauri template)', 'Apache-2.0', 'Android Open Source Project'),
    ('org.jetbrains.kotlin:kotlin-stdlib', 'Apache-2.0', 'JetBrains s.r.o. and Kotlin contributors'),
    ('com.google.android.gms:play-services-auth', 'Android Software Development Kit License / Google APIs Terms of Service (proprietary, free to use, not open source)', 'Google LLC'),
]


def read_text(pattern_dirs, names):
    for d in pattern_dirs:
        for n in names:
            for f in glob.glob(os.path.join(d, n)):
                return open(f, errors='replace').read().strip()
    return None


reg = glob.glob(os.path.expanduser('~/.cargo/registry/src/*'))
def crate_text(stem, names):
    return read_text([d for r in reg for d in glob.glob(os.path.join(r, stem + '-*'))], names)

TEXTS = {
    'MIT': ('MIT License', 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'),
    'Apache-2.0': ('Apache License 2.0', crate_text('serde', ['LICENSE-APACHE']) or 'See https://www.apache.org/licenses/LICENSE-2.0.txt'),
    'BSD-3-Clause': ('BSD 3-Clause', 'Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met: (1) redistributions of source code must retain the copyright notice, this list of conditions and the following disclaimer; (2) redistributions in binary form must reproduce them in the documentation and/or other materials provided with the distribution; (3) the name of the copyright holder may not be used to endorse or promote products derived from this software without specific prior written permission. THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES ARE DISCLAIMED. See https://opensource.org/license/bsd-3-clause for the full text.'),
    'BSD-2-Clause': ('BSD 2-Clause', 'Redistribution and use in source and binary forms, with or without modification, are permitted provided that source redistributions retain the copyright notice, conditions and disclaimer, and binary redistributions reproduce them in the documentation. THIS SOFTWARE IS PROVIDED "AS IS" WITHOUT WARRANTY. See https://opensource.org/license/bsd-2-clause for the full text.'),
    'ISC': ('ISC License', 'Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES. See https://opensource.org/license/isc-license-txt.'),
    'Zlib': ('zlib License', 'This software is provided "as-is", without any express or implied warranty. Permission is granted to use it for any purpose, including commercial applications, and to alter it and redistribute it freely, subject to: the origin must not be misrepresented; altered versions must be plainly marked; this notice may not be removed or altered. See https://zlib.net/zlib_license.html.'),
    'Unlicense': ('The Unlicense', 'Dedicated to the public domain. See https://unlicense.org.'),
    'MPL-2.0': ('Mozilla Public License 2.0', 'File-level copyleft. The affected crates are used unmodified from crates.io; their source is available at the repositories listed above. Full text: https://www.mozilla.org/MPL/2.0/.'),
    'Unicode-3.0': ('Unicode License v3', 'See https://www.unicode.org/license.txt.'),
    'CC-BY-4.0': ('Creative Commons Attribution 4.0', 'See https://creativecommons.org/licenses/by/4.0/legalcode.'),
    'CDLA-Permissive-2.0': ('Community Data License Agreement Permissive 2.0', 'See https://cdla.dev/permissive-2-0/.'),
    '0BSD': ('Zero-Clause BSD', 'Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted.'),
}

L = ['# Third-party licences', '',
     'PlanHD is released under the [MIT licence](LICENSE). It is built on the open-source software below. Every package keeps its own licence and its own copyright holders; the licence texts are printed once at the end. This file is generated by `scripts/licenses.py`. Where a package is offered under more than one licence ("MIT OR Apache-2.0"), PlanHD uses it under the more permissive choice.', '',
     '## Web app (bundled in the site)', '', '| Package | Version | Licence | Source |', '|---|---|---|---|']
for n, j in sorted(npm.items()):
    repo = j.get('repository'); repo = repo.get('url') if isinstance(repo, dict) else repo
    L.append(f"| {n} | {j.get('version', '')} | {lic(j)} | {(repo or j.get('homepage') or '').replace('git+', '').replace('.git', '')} |")
L += ['', '## Apps (Rust crates of the Android and desktop shells)', '',
      f'{len(rust)} crates, from `cargo metadata`. The list covers every platform, so a given build contains only part of it.', '', '| Crate | Version | Licence | Authors or source |', '|---|---|---|---|']
for p in rust:
    who = ', '.join(a.split('<')[0].strip() for a in (p.get('authors') or [])[:3]) or (p.get('repository') or '')
    L.append(f"| {p['name']} | {p['version']} | {p.get('license') or p.get('license_file') or '?'} | {who} |")
L += ['', '## Android libraries', '', '| Library | Licence | Holder |', '|---|---|---|']
for n, l, h in ANDROID:
    L.append(f'| {n} | {l} | {h} |')
L += ['', '## Design and tools', '',
      '- Colours: [Flexoki](https://stephango.com/flexoki) by Steph Ango, MIT.',
      '- Sync: [git-as-backend](https://github.com/barton-muller/git-as-backend), MIT.',
      '- Build tools (Vite, TypeScript, Tauri CLI, Playwright) are not part of what is distributed.', '', '## Licence texts', '']
used = set()
for blob in [lic(j) for j in npm.values()] + [p.get('license') or '' for p in rust]:
    for k in TEXTS:
        if k in blob:
            used.add(k)
for k in sorted(used):
    title, text = TEXTS[k]
    L += [f'### {title} ({k})', '', text, '']
out = '\n'.join(L) + '\n'
open('THIRD_PARTY_LICENSES.md', 'w').write(out)
open('public/licenses.txt', 'w').write(out)
print(f'{len(npm)} npm packages, {len(rust)} crates, {len(used)} licence texts, {len(out) // 1024} KB')
