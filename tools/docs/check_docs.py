#!/usr/bin/env python3
"""Check the engineering documentation and AI configuration before a commit.

Checks (standard library only, read-only):
  1. Relative Markdown links resolve to an existing file, and #anchors to a heading.
  2. No absolute user or temp paths (the repository is public).
  3. No email addresses, except allow-listed service addresses.
  4. No secret-like strings (API keys, tokens, private keys).

Scope: docs/**/*.md, CLAUDE.md, README.md, .claude/**/*.md, .claude/settings.json, .mcp.json.
design/ is out of scope (read-only, checked by design/tools/verify/verify_package.py).

Usage:  python tools/docs/check_docs.py [path ...]
Exit code 0 when no problems are found, 1 otherwise.
"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[2]

DEFAULT_GLOBS = ["docs/**/*.md", "CLAUDE.md", "README.md", ".claude/**/*.md",
                 ".claude/settings.json", ".mcp.json"]
SKIP_NAMES = {"settings.local.json"}  # personal, gitignored

LINK_RE = re.compile(r"\[(?:[^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
INLINE_CODE_RE = re.compile(r"`[^`]*`")

PRIVATE_PATTERNS = [
    ("absolute user path", re.compile(r"[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s]+", re.I)),
    ("absolute home path", re.compile(r"(?<![\w.:/])/(?:Users|home)/[A-Za-z0-9._-]+")),
    ("temp path", re.compile(r"AppData[\\/]+Local[\\/]+Temp", re.I)),
    ("scratch path", re.compile(r"[\\/]scratchpad[\\/]", re.I)),
]
SECRET_PATTERNS = [
    ("API key (sk-)", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}")),
    ("GitHub fine-grained token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}")),
    ("Context7 key", re.compile(r"\bctx7sk[A-Za-z0-9_-]{10,}")),
    ("Hugging Face token", re.compile(r"\bhf_[A-Za-z0-9]{30,}")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Slack token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}")),
    ("private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
]
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
EMAIL_ALLOW = {"noreply@anthropic.com", "git@github.com"}
EMAIL_ALLOW_SUFFIX = ("@users.noreply.github.com",)


def slugify(text):
    """GitHub-style heading anchor."""
    text = re.sub(r"`|\*\*|__|\[|\]\([^)]*\)", "", text).strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


def anchors_of(path, cache):
    if path not in cache:
        seen, result, in_code = {}, set(), False
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.lstrip().startswith("```"):
                in_code = not in_code
                continue
            m = None if in_code else HEADING_RE.match(line)
            if m:
                slug = slugify(m.group(2))
                n = seen.get(slug, 0)
                result.add(slug if n == 0 else f"{slug}-{n}")
                seen[slug] = n + 1
        cache[path] = result
    return cache[path]


def collect(args):
    if args:
        files = []
        for a in args:
            p = (ROOT / a).resolve() if not Path(a).is_absolute() else Path(a)
            files.extend(sorted(p.rglob("*.md")) if p.is_dir() else [p])
    else:
        files = sorted({p for g in DEFAULT_GLOBS for p in ROOT.glob(g) if p.is_file()})
    return [f for f in files if f.name not in SKIP_NAMES and ".claude/worktrees" not in f.as_posix()]


def check_file(path, problems, anchor_cache):
    try:
        rel = path.relative_to(ROOT).as_posix()
    except ValueError:
        rel = path.as_posix()
    text = path.read_text(encoding="utf-8", errors="replace")
    is_md = path.suffix.lower() == ".md"
    in_code = False
    links = 0
    for no, line in enumerate(text.splitlines(), 1):
        for kind, rx in PRIVATE_PATTERNS + SECRET_PATTERNS:
            if rx.search(line):
                problems.append(f"{rel}:{no}: [{kind}] remove or redact")
        for email in EMAIL_RE.findall(line):
            if email.lower() not in EMAIL_ALLOW and not email.lower().endswith(EMAIL_ALLOW_SUFFIX):
                problems.append(f"{rel}:{no}: [email address] {email}")
        if not is_md:
            continue
        if line.lstrip().startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        for target in LINK_RE.findall(INLINE_CODE_RE.sub("", line)):
            if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I):
                continue  # http(s), mailto and other schemes
            links += 1
            file_part, _, anchor = target.partition("#")
            dest = path if not file_part else (path.parent / unquote(file_part)).resolve()
            if not dest.exists():
                problems.append(f"{rel}:{no}: [broken link] {target}")
            elif anchor and dest.suffix.lower() == ".md" and unquote(anchor).lower() not in anchors_of(dest, anchor_cache):
                problems.append(f"{rel}:{no}: [broken anchor] {target}")
    return links


def main(argv):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    files = collect(argv[1:])
    problems, anchor_cache, links = [], {}, 0
    for f in files:
        if not f.exists():
            problems.append(f"{f}: [missing file]")
            continue
        links += check_file(f, problems, anchor_cache)
    for p in problems:
        print(p)
    print(f"check_docs: {len(files)} files, {links} relative links, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
