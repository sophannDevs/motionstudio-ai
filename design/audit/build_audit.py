"""Audit board data builder (package version of the script used to build v2).

The Audit board (prototype/project/Audit.dc.html) embeds the findings as `const F=[...]`, one row per
finding: [id, severity C/H/M/L, screen, area, category, finding, fix, status F/P/D/O, note].

    python audit/build_audit.py            # check: does the board's data match findings.md + fix-status.txt?
    python audit/build_audit.py --write    # rewrite const F in prototype/project/Audit.dc.html (changes the prototype!)
    python audit/build_audit.py --write --with-reverification
                                           # also apply audit/handoff-reverification.txt (statuses found at handoff)

Status files hold lines `ID | F/P/D | note`; a later line for the same ID overrides an earlier one.
Default is check-only so the approved v2 prototype is never changed by accident.
"""
import json, re, sys, os, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOARD = os.path.join(ROOT, 'prototype', 'project', 'Audit.dc.html')

def read_status(path, into):
    if not os.path.exists(path):
        return
    for line in open(path, encoding='utf-8'):
        m = re.match(r'^\s*([SCXE]\d\d)\s*\|\s*([FPDO])\s*\|\s*(.*)$', line.strip())
        if m:
            into[m.group(1)] = (m.group(2), m.group(3).strip())

rows = []
for line in open(os.path.join(ROOT, 'audit', 'findings.md'), encoding='utf-8'):
    line = line.rstrip('\n')
    if not re.match(r'^[SCXE]\d\d\|', line):
        continue
    p = line.split('|')
    assert len(p) == 7, (line, len(p))
    rows.append(p)
status = {}
read_status(os.path.join(ROOT, 'audit', 'fix-status.txt'), status)
if '--with-reverification' in sys.argv:
    read_status(os.path.join(ROOT, 'audit', 'handoff-reverification.txt'), status)
F = [r + list(status.get(r[0], ('O', ''))) for r in rows]
print('findings', len(rows), dict(collections.Counter(r[1] for r in rows)), 'status', dict(collections.Counter(f[7] for f in F)))

src = open(BOARD, encoding='utf-8').read()
m = re.search(r'const F=(.*?);\n', src, re.S)
current = json.loads(m.group(1)) if m else None
if '--write' in sys.argv:
    js = 'const F=' + json.dumps(F, ensure_ascii=False) + ';\n'
    src = re.sub(r'const F=.*?;\n', lambda _: js, src, count=1, flags=re.S)
    open(BOARD, 'w', encoding='utf-8').write(src)
    print('wrote', BOARD)
else:
    print('board data matches' if current == F else 'board data DIFFERS from the audit files (run with --write to update the board)')
    sys.exit(0 if current == F else 1)
