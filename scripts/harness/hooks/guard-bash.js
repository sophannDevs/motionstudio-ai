#!/usr/bin/env node
// PreToolUse hook for the Bash tool: blocks a small set of destructive shell commands.
//
// Purpose: cover forms the permission deny rules in .claude/settings.json can miss, such as
// `git -C <dir> push --force`, or shell writes into design/prototype/ (the deny rules cover
// the Edit and Write tools only). It is a pattern check, not a sandbox: a determined
// command can evade it. The permission rules stay the main control.
//
// Contract: reads the hook JSON on stdin. Exit 2 with a reason on stderr blocks the call.
// Exit 0 allows it. Unreadable input fails open with a warning, so a bug here can never
// stop all shell use. It never runs the command, installs, commits, pushes or logs secrets.
"use strict";

const PROTECTED = /design[\\/]+prototype\b/;
// Verbs that write, move or delete. Reading (cat, ls, grep, diff, git diff) is not listed.
const WRITE_VERB = /(^|[\s;&|(])(rm|mv|cp|touch|truncate|dd|tee|chmod|chown|ln|install|rsync|patch)\s|>>?\s*\S|\bsed\s+(-[a-zA-Z]*i|--in-place)|\bperl\s+-[a-zA-Z]*i|\bgit\s+(checkout|restore|stash|apply|rm|mv)\b/;

const RULES = [
  [/\bgit\b[^|;&]*\bpush\b[^|;&]*(--force\b|--force-with-lease|--mirror|--delete|\s-f\b|\s-d\b|\s\+\S)/,
    "force, mirror or delete pushes are blocked (history is protected)"],
  [/\bgit\b[^|;&]*\breset\b[^|;&]*--hard\b/, "git reset --hard is blocked; undo with git revert"],
  [/\bgit\b[^|;&]*\bclean\b[^|;&]*-[a-zA-Z]*[fdx]/, "git clean is blocked (it deletes untracked files)"],
  [/\bgit\b[^|;&]*\btag\b[^|;&]*(\s-d\b|--delete|\s-f\b|--force)/, "tags are never moved or deleted"],
  [/\bgit\b[^|;&]*\bbranch\b[^|;&]*(\s-D\b|\s-d\b|--delete|\s-f\b|--force)/, "branches are never deleted or force-moved"],
  [/\bgit\b[^|;&]*\b(filter-branch|filter-repo)\b/, "history rewriting is blocked"],
  [/\bgit\b[^|;&]*\b(update-ref\s+-d|reflog\s+expire)\b/, "ref deletion is blocked"],
  [/\brm\s+(-[a-zA-Z]*\s+)*(\/|~|\$HOME)(\s|$)/, "rm on the root or home directory is blocked"],
  [/\brm\s+-[a-zA-Z]*[rR][a-zA-Z]*\s+[^|;&]*\.git(\s|\/|$)/, "deleting .git is blocked"],
];

function evaluate(command) {
  if (typeof command !== "string" || !command.trim()) return null;
  for (const [re, why] of RULES) if (re.test(command)) return why;
  if (PROTECTED.test(command) && WRITE_VERB.test(command)) {
    return "design/prototype/ is the approved read-only baseline; shell writes to it are blocked";
  }
  return null;
}

function main() {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (d) => (raw += d));
  process.stdin.on("end", () => {
    let input;
    try { input = JSON.parse(raw); } catch (e) {
      process.stderr.write("guard-bash: could not read hook input; allowing (fail open)\n");
      process.exit(0);
    }
    const cmd = input && input.tool_input && input.tool_input.command;
    const why = evaluate(cmd);
    if (why) {
      process.stderr.write("Blocked by the project guard hook: " + why +
        ". If this is intended, ask the owner and run it yourself.\n");
      process.exit(2);
    }
    process.exit(0);
  });
}

if (require.main === module) main();
module.exports = { evaluate };
