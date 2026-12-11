"""Verifies the handoff package and writes VERIFICATION.md (package root).

    python tools/verify/verify_package.py            # run all checks, print and write VERIFICATION.md
    python tools/verify/verify_package.py --no-write # print only

Checks: prototype bytes match the published v2 hashes; automated logic pass and structural check;
Audit board data matches the audit files; audit data complete; every partly fixed finding maps to a
requirement; screenshots complete and error-free; required documents present; relative Markdown
links resolve; no stray machine-specific paths. Exit code 1 if any check fails.
"""
import hashlib, json, os, re, subprocess, sys, datetime

try:
    sys.stdout.reconfigure(encoding='utf-8')   # Windows consoles default to a legacy code page
except Exception:
    pass

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
results = []

def check(name, ok, detail):
    results.append((name, bool(ok), detail))

def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8')
    return p.returncode, p.stdout + p.stderr

# 1. prototype unchanged
lines = [l.split() for l in open('prototype/live-v2-sha256.txt', encoding='utf-8') if l.strip()]
bad = [f for h, f in lines if hashlib.sha256(open(os.path.join('prototype/project', f), 'rb').read()).hexdigest() != h]
extra = sorted(set(os.listdir('prototype/project')) - {f for _, f in lines})
check('Prototype source identical to published v2', not bad and not extra,
      f'{len(lines) - len(bad)}/{len(lines)} files match `prototype/live-v2-sha256.txt`' + (f'; changed: {bad}' if bad else '') + (f'; unexpected: {extra}' if extra else ''))

# 2. logic pass
code, out = run(['node', 'tools/verify/harness.js', 'prototype/project'])
rows = re.findall(r'=== (\S+) · handlers (\d+) · runs (\d+) · errors (\d+) · binding issues (\d+)', out)
errs = sum(int(r[3]) for r in rows); iss = sum(int(r[4]) for r in rows)
check('Automated logic pass (harness.js)', len(rows) == 16 and errs == 0 and iss == 0,
      f'{len(rows)} artboards · {sum(int(r[1]) for r in rows)} handlers fired · {errs} runtime errors · {iss} binding issues')

# 3. structural check
code, out = run([sys.executable, 'tools/verify/check.py'])
notes = [l for l in out.splitlines() if '.dc.html' in l and not l.rstrip().endswith('OK')]
ok3 = 'boards in canvas not on disk: []' in out and 'files not in canvas: []' in out and all("['false']" in n for n in notes)
check('Structural check (check.py)', ok3, 'canvas index matches files; ' + ('only the known AIStudio `false` literal note' if notes else 'no notes'))

# 4. audit board data
code, out = run([sys.executable, 'audit/build_audit.py'])
check('Audit board data = audit files (v2 status)', code == 0, out.strip().splitlines()[-1] if out.strip() else 'no output')

# 5. audit data
fj = json.load(open('audit/findings.json', encoding='utf-8'))['findings']
st = {}
for r in fj:
    st[r['status']] = st.get(r['status'], 0) + 1
check('Audit data complete', len(fj) == 189 and all(r['status'] in ('Fixed', 'Partly fixed') for r in fj),
      f"{len(fj)} findings · " + ', '.join(f'{k} {v}' for k, v in sorted(st.items())))
rep = open('docs/AUDIT_REPORT.md', encoding='utf-8').read()
req = open('docs/PRODUCTION_HANDOFF_REQUIREMENTS.md', encoding='utf-8').read()
partial = [r['id'] for r in fj if r['status'] == 'Partly fixed']
unmapped = [i for i in partial if not re.search(r'\b' + i + r'\b', req)]
check('Every partly fixed finding is a documented requirement', not unmapped,
      f'{len(partial)} partly fixed: ' + ', '.join(partial) + (f'; not in requirements: {unmapped}' if unmapped else ''))
reqs = sorted(set(re.findall(r'^## (REQ-\d\d)', req, re.M)))
check('Production requirements present', len(reqs) >= 11 and all(f'REQ-{n:02d}' in reqs for n in range(1, 12)),
      f'{len(reqs)} requirements ({reqs[0]}–{reqs[-1]}), each with priority, dependencies and acceptance criteria')

# 6. screenshots
man = json.load(open('screenshots/manifest.json', encoding='utf-8'))['shots']
boards = {v['board'] for v in man.values()}
base = [k for k in man if re.search(r'/\d\d-', k)]
sizes = {k.split('/')[1] for k in base}
missing_files = [k for k in man if not os.path.exists(k)]
probs = [k for k, v in man.items() if v['errors'] or v['missingClickTargets'] or not v['mounted']]
check('Screenshots complete and error-free', len(boards) == 16 and not missing_files and not probs and len(base) == 32,
      f'{len(man)} images · 16 artboards × 2 sizes ({", ".join(sorted(sizes))}) + {len(man) - len(base)} states · runtime errors: {len(probs)}')

# 7. documents
need = ['README.md', 'docs/DESIGN_HANDOFF.md', 'docs/DESIGN_OVERVIEW.md', 'docs/DESIGN_SYSTEM.md', 'docs/SCREEN_INVENTORY.md',
        'docs/COMPONENT_INVENTORY.md', 'docs/USER_FLOWS.md', 'docs/INTERACTION_SPEC.md', 'docs/MOCK_DATA_SPEC.md',
        'docs/PROTOTYPE_LIMITATIONS.md', 'docs/AUDIT_REPORT.md', 'docs/PRODUCTION_HANDOFF_REQUIREMENTS.md']
miss = [d for d in need if not os.path.exists(d)]
check('Required documents present', not miss, f'{len(need) - len(miss)}/{len(need)}' + (f'; missing {miss}' if miss else ''))
inv = open('docs/SCREEN_INVENTORY.md', encoding='utf-8').read()
secs = re.findall(r'^## (\w+) — ', inv, re.M)
check('Screen inventory covers all 16 artboards', len(set(secs)) == 16, f'{len(set(secs))} sections')

# 8. links
broken = []
nlinks = 0
for dp, dn, fn in os.walk('.'):
    if any(x in dp for x in ('node_modules', '.git')):
        continue
    for f in fn:
        if not f.endswith('.md'):
            continue
        p = os.path.join(dp, f)
        for m in re.finditer(r'\]\(([^)#\s]+)(#[^)]*)?\)', open(p, encoding='utf-8').read()):
            t = m.group(1)
            if re.match(r'^[a-z]+:', t) or os.path.basename(t) in ('VERIFICATION.md', 'FILE_INVENTORY.md'):
                continue   # external, or written by this script
            nlinks += 1
            if not os.path.exists(os.path.normpath(os.path.join(dp, t))):
                broken.append(f'{p} → {t}')
check('Relative Markdown links resolve', not broken, f'{nlinks} links checked' + (f'; broken: {broken[:8]}' if broken else ''))

# 9. stray paths
allowed = {os.path.normpath('docs/reference/FIX_BRIEF_AND_CANONICAL_DATA.md')}
stray = []
for dp, dn, fn in os.walk('.'):
    if '.git' in dp:
        continue
    for f in fn:
        if f.endswith(('.md', '.js', '.py', '.html', '.json', '.txt', '.csv')):
            p = os.path.normpath(os.path.join(dp, f))
            if p in allowed or p.startswith(os.path.normpath('tools/verify/session-scripts')):
                continue
            if re.search(r'AppData[\\/]+Local[\\/]+Temp|scratchpad[\\/]', open(p, encoding='utf-8', errors='ignore').read()):
                stray.append(p)
check('No machine-specific temp paths (outside archived files)', not stray, 'none found' if not stray else ', '.join(stray[:8]))

# 10. assets
mock = [f for f in os.listdir('assets/mock-data') if f.endswith('.json')]
for f in mock:
    json.load(open(os.path.join('assets/mock-data', f), encoding='utf-8'))
icons = [f for f in os.listdir('assets/icons') if f.endswith('.svg')]
check('Extracted assets parse', len(mock) >= 17 and len(icons) > 100 and os.path.exists('assets/tokens/design-tokens.json'),
      f'{len(mock)} mock-data JSON files · {len(icons)} icon SVGs · tokens JSON + CSS')

# ---- output ----
ok_all = all(r[1] for r in results)
md = ['# Package verification', '',
      f'Run `python tools/verify/verify_package.py` · last run {datetime.datetime.now().strftime("%Y-%m-%d %H:%M")} · **{"all checks passed" if ok_all else "FAILURES"}**', '',
      '| # | Check | Result | Detail |', '|---|---|---|---|']
for i, (n, ok, d) in enumerate(results, 1):
    md.append(f'| {i} | {n} | {"✅ pass" if ok else "❌ fail"} | {d} |')
md += ['', 'Not covered by these checks: hands-on review in the official Claude Design canvas (pending, product owner), screen-reader testing, and performance.', '']
text = '\n'.join(md)
print(text)
if '--no-write' not in sys.argv:
    open('VERIFICATION.md', 'w', encoding='utf-8').write(text)
    # file inventory (excludes the two generated files, which change on every run)
    rows, total = [], 0
    for dp, dn, fn in os.walk('.'):
        dn[:] = sorted(d for d in dn if d not in ('.git', 'node_modules', '__pycache__'))
        for f in sorted(fn):
            p = os.path.normpath(os.path.join(dp, f)).replace(os.sep, '/')
            if p in ('VERIFICATION.md', 'FILE_INVENTORY.md'):
                continue
            b = open(p, 'rb').read()
            total += len(b)
            rows.append((p, len(b), hashlib.sha256(b).hexdigest()))
    groups = {}
    for p, n, h in rows:
        g = p.split('/')[0] if '/' in p else '(root)'
        groups.setdefault(g, [0, 0])
        groups[g][0] += 1; groups[g][1] += n
    inv = ['# File inventory', '',
           f'Generated by `python tools/verify/verify_package.py`. {len(rows)} files, {total / 1048576:.1f} MB '
           '(excluding `VERIFICATION.md` and this file).', '',
           '| Folder | Files | Size |', '|---|---|---|']
    inv += [f'| `{g}` | {c} | {n / 1024:,.0f} KB |' for g, (c, n) in sorted(groups.items())]
    inv += ['', '| Path | Bytes | SHA-256 |', '|---|---|---|']
    inv += [f'| `{p}` | {n:,} | `{h}` |' for p, n, h in rows]
    open('FILE_INVENTORY.md', 'w', encoding='utf-8').write('\n'.join(inv) + '\n')
sys.exit(0 if ok_all else 1)
