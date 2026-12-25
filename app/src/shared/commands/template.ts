// A project from a template (PROJ-06, DEV-230): everything is copied and nothing refers back to the template. Pure, so
// the same template and words always give the same project.
import type { Draft } from 'immer';
import type { ProjectDocument, Template } from '../schema';
import { fontForScript, uncoveredScripts } from '../text';
import { setText, textProblem } from './text';

export interface ProjectStart {
  projectId: string;
  name: string;
  description?: string | undefined;
  /** When and with which app the project is made. */
  now: string;
  appVersion: string;
  /** The new words, by the slot's ID. They go into every layer of the slot. A slot that is left out keeps the template's words. */
  words: Readonly<Record<string, string>>;
}

export type ProjectFromTemplate = { ok: true; document: ProjectDocument } | { ok: false; slotId: string; message: string };

/**
 * The project a template and its new words make. Each layer keeps its own look; its font changes only when it has no
 * letters for the words. The template must have passed parseTemplate. It is not changed.
 */
export function projectFromTemplate(template: Template, start: ProjectStart): ProjectFromTemplate {
  const { content, slots } = template;
  const layers = { ...content.entities.layers };
  const assets = Object.fromEntries(Object.values(content.entities.assets).map((a) => [a.id, { ...a, importedAt: start.now }]));
  const document: ProjectDocument = {
    ...content,
    appVersion: start.appVersion,
    project: {
      id: start.projectId,
      name: start.name,
      ...(start.description ? { description: start.description } : {}),
      createdAt: start.now,
      modifiedAt: start.now,
    },
    entities: { ...content.entities, layers, assets },
  };
  for (const [slotId, value] of Object.entries(start.words)) {
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, slotId, message: 'This template does not ask for that text.' };
    const problem = textProblem({ value });
    if (problem) return { ok: false, slotId, message: problem };
    for (const layerId of slot.layerIds) {
      const layer = layers[layerId];
      if (!layer?.text) return { ok: false, slotId, message: 'This template does not ask for that text.' };
      const font = uncoveredScripts(value, layer.text.fontFamily).length > 0 ? fontForScript(value) : null;
      // A copy of the layer, so the command below changes this project only.
      layers[layerId] = { ...layer, text: { ...layer.text } };
      setText(layerId, { value, ...(font ? { fontFamily: font } : {}) })(document as Draft<ProjectDocument>);
    }
  }
  return { ok: true, document };
}
