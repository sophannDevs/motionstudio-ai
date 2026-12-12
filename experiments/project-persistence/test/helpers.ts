import { makeProject, TPS } from "../../shared-state/src/fixture.ts";
import type { ProjectFile } from "../src/format.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const tmp = (tag: string) => mkdtempSync(path.join(tmpdir(), `poc-te10-${tag}-`));
export function makeFile(scale = 1): ProjectFile {
  const project = makeProject(scale);
  const animation: ProjectFile["animation"] = {};
  for (const id of project.layerOrder.slice(0, Math.min(10 * scale, project.layerOrder.length))) {
    animation[id] = { x: [{ t: 0, value: 0, ease: "linear" }, { t: 2 * TPS, value: 500, ease: "inOut" }], opacity: [{ t: 0, value: 0, ease: "hold" }, { t: TPS, value: 1, ease: "linear" }] };
  }
  return { format: "motionstudio.project", schemaVersion: 1, revision: 0, project, animation, assetFiles: {} };
}
