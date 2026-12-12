// Writer process for the forced-kill test: saves every 3rd revision, snapshots the others, reports after each completes.
import { saveProject, autosaveSnapshot } from "../src/projectio.ts";
import { readFileSync } from "node:fs";
const [dir, appData, docPath] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(docPath, "utf8"));
let saved = doc.revision;
for (let rev = doc.revision + 1; ; rev++) {
  doc.revision = rev;
  doc.project.layers.l0.props.x = rev;
  if (rev % 3 === 0) { await saveProject(dir, doc, appData); saved = rev; process.stdout.write(`SAVED ${rev}\n`); }
  else { await autosaveSnapshot(appData, doc, saved); process.stdout.write(`SNAP ${rev}\n`); }
}
