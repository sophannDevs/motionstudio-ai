// Stand-in parent for the parent-death check: starts a sidecar like the supervisor does, prints its pid, waits.
// Usage: orphan-helper.mjs <python> <script> <cwd> stdio|http
import { spawn } from "node:child_process";
import { ENV } from "./supervisor.mjs";

const [python, script, cwd, mode] = process.argv.slice(2);
const p = spawn(python, ["-E", "-s", script], { cwd, env: ENV, detached: true, stdio: ["pipe", "pipe", "ignore"] });
if (mode === "http") p.stdin.write("helper-token\n");
p.stdout.once("data", () => process.stdout.write(JSON.stringify({ sidecarPid: p.pid }) + "\n"));
setInterval(() => {}, 1 << 30);
