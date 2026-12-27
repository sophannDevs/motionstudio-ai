"""Tests for scripts/harness (standard library unittest).

Run:  python3 -m unittest discover -s tests/harness -v
Negative cases build throw-away fixture repositories in a temporary directory with
--root, so they never touch real project files.
"""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
S = REPO / "scripts" / "harness"

RECORD = """---
id: DEV-001
title: Example task
type: doc
status: {status}
priority: P2
owner_role: product-manager
risk: {risk}
requirements: [REQ-01]
dependencies: {deps}
{extra}history:
{history}
---
# Example

## Scope
- one thing

## Out of scope
- everything else

## Acceptance criteria
{criteria}

## Verification commands
- python3 tools/docs/check_docs.py
"""


def cli(script, *args):
    p = subprocess.run([sys.executable, str(S / script)] + [str(a) for a in args],
                       capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


class Fixture:
    """A minimal fixture repository."""

    def __init__(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.write("docs/05-development/TASKS.md",
                   "| ID | Task | Status |\n|---|---|---|\n| DEV-001 | A | Not started |\n| DEV-002 | B | Done |\n")
        self.write("design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md", "| REQ-01 | x |\n")
        self.write("docs/INDEX.md", "[a](a.md) [t](05-development/TASKS.md)\n")
        self.write("docs/a.md", "# a\n")

    def write(self, rel, text):
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
        return p

    def record(self, status="IN_PROGRESS", risk="medium", deps="[]", extra="", criteria="- it works",
               history=None):
        if history is None:
            history = "  - 2026-12-12 BACKLOG -> READY\n  - 2026-12-12 READY -> PLANNING\n" \
                      "  - 2026-12-12 PLANNING -> IN_PROGRESS" if status == "IN_PROGRESS" else \
                      "  - 2026-12-12 BACKLOG -> READY"
        return self.write("rec.md", RECORD.format(status=status, risk=risk, deps=deps, extra=extra,
                                                  criteria=criteria, history=history))

    def evidence(self, **gate_overrides):
        gates = {g: {"status": "PASS", "commands": [0]} for g in ("G1", "G2", "G5", "G6")}
        gates["G2"] = {"status": "PASS", "review": {"by": "reviewer", "summary": "ok"}}
        gates.update(gate_overrides)
        ev = {"task": "DEV-001", "date": "2026-12-12", "environment": {"os": "test"},
              "git": {"commit": "abc"}, "commands": [{"cmd": "x", "exit_code": 0}], "gates": gates}
        return self.write("docs/05-development/evidence/DEV-001.json", json.dumps(ev))

    def close(self):
        self.tmp.cleanup()


class Base(unittest.TestCase):
    def setUp(self):
        self.f = Fixture()
        self.addCleanup(self.f.close)


class CheckIds(Base):
    def test_duplicate_row_fails(self):
        self.f.write("docs/05-development/TASKS.md", "| DEV-001 | A |\n| DEV-001 | B |\n")
        code, out = cli("check_ids.py", "--root", self.f.root)
        self.assertEqual(code, 1)
        self.assertIn("DEV-001 is defined 2 times", out)

    def test_duplicate_heading_fails(self):
        self.f.write("docs/08-decisions/DECISION_LOG.md", "## DEC-001 · a\n## DEC-001 · b\n")
        self.assertEqual(cli("check_ids.py", "--root", self.f.root)[0], 1)

    def test_unique_ids_pass_missing_registries_reported(self):
        code, out = cli("check_ids.py", "--root", self.f.root)
        self.assertEqual(code, 2)  # other registries absent in the fixture
        self.assertIn("MISSING registry file", out)

    def test_real_repo_has_no_duplicates(self):
        self.assertEqual(cli("check_ids.py")[0], 0)


class CheckIndex(Base):
    def test_consistent(self):
        self.assertEqual(cli("check_index.py", "--root", self.f.root)[0], 0)

    def test_missing_required_document(self):
        self.f.write("docs/INDEX.md", "[a](a.md) [t](05-development/TASKS.md) [gone](gone.md)\n")
        code, out = cli("check_index.py", "--root", self.f.root)
        self.assertEqual(code, 1)
        self.assertIn("missing document: gone.md", out)

    def test_unlisted_document(self):
        self.f.write("docs/b.md", "# b\n")
        code, out = cli("check_index.py", "--root", self.f.root)
        self.assertEqual(code, 1)
        self.assertIn("not listed in INDEX.md: b.md", out)

    def test_task_records_need_no_index_entry(self):
        self.f.write("docs/05-development/tasks/DEV-001.md", "# record\n")
        self.assertEqual(cli("check_index.py", "--root", self.f.root)[0], 0)

    def test_no_index(self):
        (self.f.root / "docs/INDEX.md").unlink()
        self.assertEqual(cli("check_index.py", "--root", self.f.root)[0], 2)

    def test_real_repo(self):
        self.assertEqual(cli("check_index.py")[0], 0)


class ValidateTask(Base):
    def run_v(self, **kw):
        return cli("validate_task.py", "--root", self.f.root, self.f.record(**kw))

    def test_valid_record(self):
        self.assertEqual(self.run_v()[0], 0)

    def test_missing_acceptance_criteria(self):
        code, out = self.run_v(criteria="")
        self.assertEqual(code, 1)
        self.assertIn("no acceptance criteria", out)

    def test_illegal_transition(self):
        code, out = self.run_v(history="  - 2026-12-12 BACKLOG -> READY\n  - 2026-12-12 READY -> IN_PROGRESS")
        self.assertEqual(code, 1)
        self.assertIn("illegal transition READY -> IN_PROGRESS", out)

    def test_history_must_end_in_status(self):
        code, out = self.run_v(status="IN_PROGRESS", history="  - 2026-12-12 BACKLOG -> READY")
        self.assertEqual(code, 1)
        self.assertIn("does not match the last history entry", out)

    def test_unknown_task_id_and_requirement(self):
        rec = self.f.record().read_text().replace("id: DEV-001", "id: DEV-999").replace("REQ-01", "REQ-77")
        self.f.write("rec.md", rec)
        code, out = cli("validate_task.py", "--root", self.f.root, self.f.root / "rec.md")
        self.assertEqual(code, 1)
        self.assertIn("DEV-999 is not in docs/05-development/TASKS.md", out)
        self.assertIn("REQ-77 does not exist", out)

    def test_dependency_not_done_blocks_start(self):
        code, out = self.run_v(deps="[DEV-001]")
        self.assertEqual(code, 1)
        self.assertIn("dependency DEV-001", out)

    def test_done_dependency_ok(self):
        self.assertEqual(self.run_v(deps="[DEV-002]")[0], 0)

    def test_low_risk_may_skip_review_only_when_low(self):
        h = ("  - 2026-12-12 BACKLOG -> READY\n  - 2026-12-12 READY -> PLANNING\n"
             "  - 2026-12-12 PLANNING -> IN_PROGRESS\n  - 2026-12-12 IN_PROGRESS -> VERIFYING\n"
             "  - 2026-12-12 VERIFYING -> READY_FOR_APPROVAL")
        self.assertEqual(self.run_v(status="READY_FOR_APPROVAL", risk="low", history=h)[0], 0)
        self.assertEqual(self.run_v(status="READY_FOR_APPROVAL", risk="medium", history=h)[0], 1)

    def test_completed_without_evidence_is_refused(self):
        h = ("  - 2026-12-12 BACKLOG -> READY\n  - 2026-12-12 READY -> PLANNING\n"
             "  - 2026-12-12 PLANNING -> IN_PROGRESS\n  - 2026-12-12 IN_PROGRESS -> VERIFYING\n"
             "  - 2026-12-12 VERIFYING -> IN_REVIEW\n  - 2026-12-12 IN_REVIEW -> READY_FOR_APPROVAL\n"
             "  - 2026-12-12 READY_FOR_APPROVAL -> COMPLETED")
        code, out = self.run_v(status="COMPLETED", history=h)
        self.assertEqual(code, 1)
        self.assertIn("no evidence file", out)

    def test_bad_front_matter_is_unreadable(self):
        self.f.write("bad.md", "no front matter\n")
        self.assertEqual(cli("validate_task.py", "--root", self.f.root, self.f.root / "bad.md")[0], 2)


class ValidateTaskComments(Base):
    """KI-29 (HD-02): a list line with a trailing comment must still be read as a list."""

    def run_v(self, **kw):
        return cli("validate_task.py", "--root", self.f.root, self.f.record(**kw))

    def test_parse_record_returns_a_list_for_a_trailing_comment(self):
        sys.path.insert(0, str(S))
        try:
            import _common
            path = self.f.record(deps="[DEV-002, DEV-001]   # waived by the owner, 2026-12-20")
            meta, _ = _common.parse_record(path)
        finally:
            sys.path.remove(str(S))
        self.assertEqual(meta["dependencies"], ["DEV-002", "DEV-001"])

    def test_dependency_check_runs_with_a_trailing_comment(self):
        code, out = self.run_v(deps="[DEV-001]   # a note")
        self.assertEqual(code, 1)
        self.assertIn("dependency DEV-001", out)

    def test_id_check_runs_with_a_trailing_comment(self):
        code, out = self.run_v(deps="[DEV-777]   # a note")
        self.assertEqual(code, 1)
        self.assertIn("DEV-777 does not exist", out)

    def test_done_dependency_with_a_trailing_comment_is_ok(self):
        self.assertEqual(self.run_v(deps="[DEV-002]   # a note")[0], 0)

    def test_unclosed_list_is_refused_not_read_as_text(self):
        code, out = self.run_v(deps="[DEV-002   # a note")
        self.assertEqual(code, 2)
        self.assertIn("list", out)


class ValidateTaskWaivers(Base):
    """HD-02: waived_dependencies skips the Done check only, and only for a listed dependency."""

    def run_v(self, **kw):
        return cli("validate_task.py", "--root", self.f.root, self.f.record(**kw))

    def test_waived_dependency_skips_the_done_check(self):
        code, out = self.run_v(deps="[DEV-001]", extra="waived_dependencies: [DEV-001]\n")
        self.assertEqual(code, 0, out)

    def test_waiver_must_name_a_dependency(self):
        code, out = self.run_v(deps="[DEV-002]", extra="waived_dependencies: [DEV-001]\n")
        self.assertEqual(code, 1)
        self.assertIn("waived dependency DEV-001 is not in dependencies", out)

    def test_waived_dependency_must_still_exist(self):
        code, out = self.run_v(deps="[DEV-777]", extra="waived_dependencies: [DEV-777]\n")
        self.assertEqual(code, 1)
        self.assertIn("DEV-777 does not exist", out)

    def test_an_unwaived_dependency_still_blocks(self):
        code, out = self.run_v(deps="[DEV-001, DEV-002]", extra="waived_dependencies: [DEV-002]\n")
        self.assertEqual(code, 1)
        self.assertIn("dependency DEV-001", out)


class CheckCompletion(Base):
    def go(self, target="READY_FOR_APPROVAL", extra=""):
        return cli("check_completion.py", "--root", self.f.root, "--target", target,
                   self.f.record(extra=extra))

    def test_all_gates_pass(self):
        self.f.evidence()
        self.assertEqual(self.go()[0], 0)

    def test_failed_gate_blocks(self):
        self.f.evidence(G6={"status": "FAIL", "commands": [0]})
        code, out = self.go()
        self.assertEqual(code, 1)
        self.assertIn("gate G6 is FAIL", out)

    def test_not_run_gate_is_not_a_pass(self):
        self.f.evidence(G2={"status": "NOT_RUN"})
        code, out = self.go()
        self.assertEqual(code, 1)
        self.assertIn("gate G2 is NOT_RUN", out)

    def test_missing_gate_blocks(self):
        ev = self.f.evidence()
        d = json.loads(ev.read_text())
        del d["gates"]["G5"]
        ev.write_text(json.dumps(d))
        self.assertIn("gate G5 has no result", self.go()[1])

    def test_pass_must_cite_successful_command(self):
        ev = self.f.evidence()
        d = json.loads(ev.read_text())
        d["commands"][0]["exit_code"] = 1
        ev.write_text(json.dumps(d))
        code, out = self.go()
        self.assertEqual(code, 1)
        self.assertIn("exited 1", out)

    def test_pass_without_commands_or_review_is_incomplete_evidence(self):
        self.f.evidence(G1={"status": "PASS"})
        self.assertIn("PASS without commands or a named review", self.go()[1])

    def test_not_applicable_needs_reason(self):
        self.f.evidence(G5={"status": "NOT_APPLICABLE"})
        self.assertIn("without a reason", self.go()[1])
        self.f.evidence(G5={"status": "NOT_APPLICABLE", "reason": "no files touched"})
        self.assertEqual(self.go()[0], 0)

    def test_completed_needs_owner_approval(self):
        self.f.evidence()
        self.assertEqual(self.go("COMPLETED")[0], 1)
        self.assertEqual(self.go("COMPLETED", extra="completion_approval: owner 2026-12-12\n")[0], 0)

    def test_missing_evidence_file(self):
        code, out = self.go()
        self.assertEqual(code, 1)
        self.assertIn("no evidence file", out)

    def test_absolute_paths_rejected(self):
        ev = self.f.evidence()
        ev.write_text(ev.read_text().replace('"os": "test"', '"os": "/Users/someone/x"'))
        self.assertIn("absolute local path", self.go()[1])


class RunGates(Base):
    def test_stub_failure_marks_g6_fail_and_exit_1(self):
        # a fixture repo whose docs check always fails
        self.f.write("tools/docs/check_docs.py", "import sys; print('boom'); sys.exit(1)\n")
        for name in ("check_ids.py", "check_index.py"):
            dst = self.f.root / "scripts/harness" / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(S / name, dst)
        code, out = cli("run_gates.py", "--root", self.f.root, self.f.record())
        self.assertEqual(code, 1)
        self.assertRegex(out, r"G6\s+FAIL")

    def test_missing_tools_are_blocked_not_pass(self):
        code, out = cli("run_gates.py", "--root", self.f.root, self.f.record())
        self.assertEqual(code, 1)
        self.assertRegex(out, r"G5\s+BLOCKED")
        self.assertRegex(out, r"G6\s+BLOCKED")
        self.assertRegex(out, r"G2\s+NOT_RUN")
        self.assertRegex(out, r"G7\s+NOT_RUN")

    def test_runner_never_creates_review_pass(self):
        cli("run_gates.py", "--root", self.f.root, "--write", self.f.record())
        ev = json.loads((self.f.root / "docs/05-development/evidence/DEV-001.json").read_text())
        self.assertEqual(ev["gates"]["G2"]["status"], "NOT_RUN")
        self.assertEqual(ev["gates"]["G3"]["status"], "NOT_APPLICABLE")
        self.assertNotIn(str(self.f.root), json.dumps(ev))


@unittest.skipUnless(shutil.which("node"), "node is not installed")
class RunGatesG3(Base):
    """G3 runs the code checks that app/scripts/check-all.mjs lists."""

    def app(self, exit_code=0, packages=True):
        checks = [["a check", ["-e", "process.exit(%d)" % exit_code]]]
        self.f.write("app/scripts/check-all.mjs", "console.log(%s)\n" % json.dumps(json.dumps(checks)))
        if packages:
            self.f.write("app/node_modules/.keep", "")

    def gates(self, type_="code"):
        record = self.f.record()
        record.write_text(record.read_text().replace("type: doc", "type: " + type_))
        cli("run_gates.py", "--root", self.f.root, "--write", record)
        return json.loads(self.evidence_path().read_text())

    def evidence_path(self):
        return self.f.root / "docs/05-development/evidence/DEV-001.json"

    def old_evidence(self, **gates):
        self.f.write("docs/05-development/evidence/DEV-001.json", json.dumps({
            "task": "DEV-001", "commands": [{"cmd": "old test run", "exit_code": 0, "summary": "ok"}],
            "gates": gates}))

    def command_names(self, ev, gate):
        return [ev["commands"][i]["cmd"] for i in ev["gates"][gate]["commands"]]

    def test_every_command_exits_0_is_pass(self):
        self.app()
        ev = self.gates()
        self.assertEqual(ev["gates"]["G3"]["status"], "PASS")
        self.assertEqual(self.command_names(ev, "G3"), ["a check"])

    def test_a_failing_command_is_fail(self):
        self.app(exit_code=1)
        self.assertEqual(self.gates()["gates"]["G3"]["status"], "FAIL")

    def test_missing_packages_are_blocked(self):
        self.app(packages=False)
        self.assertEqual(self.gates()["gates"]["G3"]["status"], "BLOCKED")

    def test_missing_list_is_blocked(self):
        self.assertEqual(self.gates()["gates"]["G3"]["status"], "BLOCKED")

    def test_poc_stays_not_run(self):
        self.app()
        self.assertEqual(self.gates("poc")["gates"]["G3"]["status"], "NOT_RUN")

    def test_old_pass_never_replaces_a_new_fail(self):
        self.app(exit_code=1)
        review = {"by": "qa-engineer", "summary": "passed last week"}
        self.old_evidence(G3={"status": "PASS", "commands": [0], "review": review})
        g3 = self.gates()["gates"]["G3"]
        self.assertEqual(g3["status"], "FAIL")
        self.assertNotIn("review", g3)
        self.assertEqual(g3["previous_review"], review)

    def test_kept_entry_still_points_at_its_own_commands(self):
        self.app()
        self.old_evidence(G4={"status": "PASS", "commands": [0]})
        ev = self.gates()
        self.assertEqual(self.command_names(ev, "G4"), ["old test run"])
        # and again, from the evidence just written
        self.assertEqual(self.command_names(self.gates(), "G4"), ["old test run"])


class Handoff(unittest.TestCase):
    """Uses a throw-away git repository."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.r = Path(self.tmp.name)
        env = ["-c", "user.name=t", "-c", "user.email=t@example.invalid"]
        subprocess.run(["git", "init", "-q", "-b", "work"], cwd=self.r, check=True)
        (self.r / "docs/05-development/tasks").mkdir(parents=True)
        (self.r / "docs/05-development/tasks/DEV-001.md").write_text(
            "---\nid: DEV-001\nstatus: IN_PROGRESS\n---\n")
        subprocess.run(["git", "add", "-A"], cwd=self.r, check=True)
        subprocess.run(["git"] + env + ["commit", "-q", "-m", "x"], cwd=self.r, check=True)
        self.head = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=self.r,
                                   capture_output=True, text=True).stdout.strip()

    def handoff(self, **kw):
        v = dict(task="DEV-001", branch="work", commit=self.head, task_status="IN_PROGRESS")
        v.update(kw)
        body = "---\n" + "".join("%s: %s\n" % kv for kv in v.items()) + "---\n# h\n"
        p = self.r / "handoff.md"
        p.write_text(body)
        return p

    def test_matching_handoff_recovers(self):
        self.assertEqual(cli("check_handoff.py", "--root", self.r, self.handoff())[0], 0)

    def test_stale_handoff_is_reported(self):
        code, out = cli("check_handoff.py", "--root", self.r,
                        self.handoff(branch="other", commit="0000000", task_status="VERIFYING"))
        self.assertEqual(code, 1)
        for text in ("branch is", "HEAD is", "task record status is IN_PROGRESS"):
            self.assertIn(text, out)

    def test_incomplete_handoff(self):
        p = self.r / "h.md"
        p.write_text("---\ntask: DEV-001\n---\n")
        self.assertEqual(cli("check_handoff.py", "--root", self.r, p)[0], 1)


class DesignBaseline(unittest.TestCase):
    def test_prototype_identical_to_baseline_tag(self):
        tag = subprocess.run(["git", "rev-parse", "--verify", "-q", "design-v2-baseline"],
                             cwd=str(REPO), capture_output=True)
        if tag.returncode != 0:
            self.skipTest("design-v2-baseline tag not present")
        p = subprocess.run(["git", "diff", "--quiet", "design-v2-baseline", "--", "design/prototype"],
                           cwd=str(REPO))
        self.assertEqual(p.returncode, 0, "design/prototype differs from the baseline tag")


if __name__ == "__main__":
    unittest.main()
