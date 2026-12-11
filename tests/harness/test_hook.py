"""Tests for scripts/harness/hooks/guard-bash.js (needs Node.js; skipped if absent).

Run:  python3 -m unittest discover -s tests/harness -v
The hook is fed fixture JSON on stdin, exactly as Claude Code does, and its exit code is checked.
"""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

HOOK = Path(__file__).resolve().parents[2] / "scripts" / "harness" / "hooks" / "guard-bash.js"
NODE = shutil.which("node")


def fire(command=None, raw=None):
    payload = raw if raw is not None else json.dumps({"hook_event_name": "PreToolUse", "tool_name": "Bash",
                                                      "tool_input": {"command": command}})
    p = subprocess.run([NODE, str(HOOK)], input=payload, capture_output=True, text=True)
    return p.returncode, p.stderr


@unittest.skipUnless(NODE, "node not installed")
class GuardBash(unittest.TestCase):
    def assertBlocked(self, cmd):
        code, err = fire(cmd)
        self.assertEqual(code, 2, "should block: %s" % cmd)
        self.assertIn("Blocked by the project guard hook", err)

    def assertAllowed(self, cmd):
        self.assertEqual(fire(cmd)[0], 0, "should allow: %s" % cmd)

    def test_blocks_destructive_git(self):
        for c in ["git push --force origin main", "git -C . push -f", "git push origin +main",
                  "git reset --hard HEAD~1", "git clean -fdx", "git tag -d design-v2-baseline",
                  "git branch -D old", "git filter-branch --all", "git push origin --delete x"]:
            self.assertBlocked(c)

    def test_blocks_writes_to_prototype(self):
        for c in ["echo x > design/prototype/index.html", "sed -i s/a/b/ design/prototype/a.js",
                  "rm -rf design/prototype", "cp x.html design/prototype/", "git checkout -- design/prototype",
                  "touch design\\prototype\\a"]:
            self.assertBlocked(c)

    def test_blocks_rm_of_home_and_git(self):
        self.assertBlocked("rm -rf ~")
        self.assertBlocked("rm -rf .git")

    def test_allows_normal_work(self):
        for c in ["git status", "git log --oneline", "git diff design-v2-baseline -- design/prototype",
                  "ls design/prototype", "cat design/prototype/index.html", "grep -r foo design/prototype",
                  "python3 tools/docs/check_docs.py", "git push origin chore/agent-harness",
                  "git branch --show-current", "git tag -l"]:
            self.assertAllowed(c)

    def test_fails_open_on_bad_input_and_empty_command(self):
        code, err = fire(raw="not json")
        self.assertEqual(code, 0)
        self.assertIn("fail open", err)
        self.assertEqual(fire(raw=json.dumps({"tool_input": {}}))[0], 0)


SETTINGS = HOOK.parents[3] / ".claude" / "settings.json"


@unittest.skipUnless(NODE, "node not installed")
class SettingsWiring(unittest.TestCase):
    """The hook command in .claude/settings.json runs and blocks. This tests the
    configuration text, not whether Claude Code loads it (that needs a live session)."""

    def hook_command(self):
        d = json.loads(SETTINGS.read_text(encoding="utf-8"))
        groups = d["hooks"]["PreToolUse"]
        self.assertEqual(groups[0]["matcher"], "Bash|PowerShell")
        return groups[0]["hooks"][0]["command"]

    def test_command_from_settings_blocks_and_allows(self):
        cmd = self.hook_command().replace("${CLAUDE_PROJECT_DIR}", str(HOOK.parents[3]))
        for command, expected in (("git push --force", 2), ("git status", 0)):
            p = subprocess.run(cmd, shell=True, input=json.dumps({"tool_input": {"command": command}}),
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, expected, p.stderr)

    def test_no_deny_rule_removed(self):
        d = json.loads(SETTINGS.read_text(encoding="utf-8"))
        for rule in ("Edit(/design/prototype/**)", "Bash(git push --force*)", "Bash(git reset --hard*)"):
            self.assertIn(rule, d["permissions"]["deny"])
        self.assertTrue(d["permissions"]["disableBypassPermissionsMode"])


if __name__ == "__main__":
    unittest.main()
