"""Shared helpers for the harness scripts (standard library only, Python 3.9+).

Task record format: a Markdown file that starts with a front-matter block between
`---` lines. Supported front-matter syntax is deliberately tiny:
  key: value                 (string)
  key: [a, b, c]             (inline list; [] is an empty list)
  history:                   (block of "  - YYYY-MM-DD FROM -> TO" lines)
"""
import re
from pathlib import Path

STATUSES = [
    "BACKLOG", "READY", "PLANNING", "AWAITING_APPROVAL", "IN_PROGRESS",
    "VERIFYING", "IN_REVIEW", "BLOCKED", "READY_FOR_APPROVAL",
    "COMPLETED", "CANCELLED",
]

# Allowed transitions. VERIFYING -> READY_FOR_APPROVAL is conditional (risk: low).
TRANSITIONS = {
    "BACKLOG": {"READY", "CANCELLED"},
    "READY": {"PLANNING", "BLOCKED", "CANCELLED"},
    "PLANNING": {"AWAITING_APPROVAL", "IN_PROGRESS", "BLOCKED", "CANCELLED"},
    "AWAITING_APPROVAL": {"IN_PROGRESS", "PLANNING", "CANCELLED"},
    "IN_PROGRESS": {"VERIFYING", "BLOCKED", "CANCELLED"},
    "VERIFYING": {"IN_REVIEW", "IN_PROGRESS", "BLOCKED"},
    "IN_REVIEW": {"READY_FOR_APPROVAL", "IN_PROGRESS", "BLOCKED"},
    "BLOCKED": {"READY", "PLANNING", "IN_PROGRESS", "CANCELLED"},
    "READY_FOR_APPROVAL": {"COMPLETED", "IN_PROGRESS", "CANCELLED"},
    "COMPLETED": set(),
    "CANCELLED": set(),
}

GATE_STATUSES = {"PASS", "FAIL", "BLOCKED", "NOT_RUN", "NOT_APPLICABLE"}
TASK_TYPES = {"doc", "research", "poc", "code"}

# Gates that must be PASS (or NOT_APPLICABLE with a reason) before completion.
MANDATORY_GATES = {
    "doc": ["G1", "G2", "G5", "G6"],
    "research": ["G1", "G2", "G5", "G6"],
    "poc": ["G1", "G2", "G4", "G5", "G6"],
    "code": ["G1", "G2", "G3", "G4", "G5", "G6"],
}

TASK_ID_RE = re.compile(r"^(DEV-\d{3}|HD-\d{2})$")
ABS_PATH_RE = re.compile(r"(/Users/|/home/|/private/|[A-Za-z]:\\+Users\\)")


def parse_record(path):
    """Return (meta, body). Raises ValueError with an actionable message."""
    text = Path(path).read_text(encoding="utf-8")
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        raise ValueError("%s: no front matter (file must start with '---')" % path)
    try:
        end = next(i for i in range(1, len(lines)) if lines[i].strip() == "---")
    except StopIteration:
        raise ValueError("%s: front matter is not closed with '---'" % path)
    meta = {}
    key = None
    for raw in lines[1:end]:
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        if raw.startswith((" ", "\t")):
            item = raw.strip()
            if key is None or not item.startswith("- "):
                raise ValueError("%s: unexpected indented line: %r" % (path, raw))
            meta.setdefault(key, []).append(item[2:].strip())
            continue
        if ":" not in raw:
            raise ValueError("%s: bad front-matter line: %r" % (path, raw))
        k, v = raw.split(":", 1)
        key, v = k.strip(), v.strip()
        if v.startswith("["):
            # An inline list, optionally followed by a comment (KI-29). A list that is not closed
            # is an error: reading it as text would make the validator skip its checks.
            m = re.match(r"^(\[[^\]]*\])(\s+#.*)?$", v)
            if not m:
                raise ValueError("%s: list value is not closed with ']': %r" % (path, raw))
            v = m.group(1)
        if v.startswith("[") and v.endswith("]"):
            inner = v[1:-1].strip()
            meta[key] = [x.strip() for x in inner.split(",")] if inner else []
        elif v == "":
            meta[key] = []
        else:
            meta[key] = v.strip("\"'")
    return meta, "\n".join(lines[end + 1:])


def section(body, title):
    """Return the text under '## <title>' up to the next '## ' heading, or None."""
    m = re.search(r"^##\s+%s\s*$" % re.escape(title), body, re.M | re.I)
    if not m:
        return None
    rest = body[m.end():]
    n = re.search(r"^##\s", rest, re.M)
    return rest[:n.start()] if n else rest


def bullets(text):
    return [l.strip()[2:].strip() for l in (text or "").splitlines()
            if l.strip().startswith(("- ", "* "))]


def parse_history(entries):
    """'2026-12-12 READY -> PLANNING' -> (date, from, to); raises ValueError."""
    out = []
    for e in entries:
        m = re.match(r"^(\d{4}-\d{2}-\d{2})\s+([A-Z_]+)\s*->\s*([A-Z_]+)$", e)
        if not m:
            raise ValueError("bad history entry %r (want 'YYYY-MM-DD FROM -> TO')" % e)
        out.append(m.groups())
    return out


def tasks_status(root):
    """Map DEV-xxx -> status text from docs/05-development/TASKS.md table rows."""
    p = Path(root) / "docs/05-development/TASKS.md"
    result = {}
    if not p.exists():
        return result
    for line in p.read_text(encoding="utf-8").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cells and re.fullmatch(r"DEV-\d{3}", cells[0]) and len(cells) >= 2:
            result[cells[0]] = cells[-1]
    return result
