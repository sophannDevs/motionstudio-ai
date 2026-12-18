// The Workflow bar on a step screen (SYS-08; SCR-15; DEV-056). Completion comes from project data, as the owner
// approved for DQ-25 on 2026-12-16 (DEV-056 record, Q3): Create, a project is open; Import, at least one asset;
// Characters, at least one character; Timeline, at least one clip; Export, an export of this project finished
// in this session. Prompt, Storyboard and Voices have no feature in the MVP and are disabled with a reason
// (DD-02); Preview has no completion rule. Every step navigates through the router, so the leave guard applies.
import { useMemo } from 'react';
import { WorkflowBar as Bar, type WorkflowStep } from '../ui';
import type { ProjectDocument } from '../../shared/schema';
import { useProjectStore } from '../state/projectStore';
import { useTaskStore } from '../state/taskStore';
import { href, useGo, type Route } from '../nav';
import { screenById } from './screens';

const note = (id: string, fallback: string) => {
  const a = screenById(id)?.availability;
  return a && a.kind !== 'built' ? a.note : fallback;
};

interface StepDef {
  short: string;
  full: string;
  description: string;
  route: Route;
  unavailable?: string;
  done?: (doc: ProjectDocument, exported: boolean) => boolean;
}

export const WORKFLOW_STEPS: readonly StepDef[] = [
  { short: 'Create', full: 'Create project', description: 'Name, format and storage', route: { to: 'home' }, done: () => true },
  { short: 'Import', full: 'Import assets', description: 'Images, audio and characters', route: { to: 'library' }, done: (d) => Object.keys(d.entities.assets).length > 0 },
  { short: 'Characters', full: 'Prepare characters', description: 'Cut out, rig and voice the cast', route: { to: 'characters' }, done: (d) => Object.keys(d.entities.characters).length > 0 },
  { short: 'Prompt', full: 'Animation prompt', description: 'Script or prompt to a scene plan', route: { to: 'screen', id: 'ai-studio' }, unavailable: note('ai-studio', 'Not part of the MVP.') },
  { short: 'Storyboard', full: 'Storyboard', description: 'Review and reorder scenes', route: { to: 'editor' }, unavailable: 'The storyboard comes in a later version.' },
  { short: 'Voices', full: 'Voiceovers', description: 'Generate and approve dialogue', route: { to: 'screen', id: 'voice' }, unavailable: note('voice', 'Not part of the MVP.') },
  {
    short: 'Timeline',
    full: 'Edit timeline',
    description: 'Layers, keyframes and timing',
    route: { to: 'editor' },
    done: (d) => Object.keys(d.entities.clips).length + Object.keys(d.entities.audioClips).length > 0,
  },
  { short: 'Preview', full: 'Preview', description: 'Watch, check and note fixes', route: { to: 'preview' } },
  { short: 'Export', full: 'Export', description: 'Render the final video', route: { to: 'editor', export: true }, done: (_d, exported) => exported },
];

/** The steps with completion for a document (null: no project open, so nothing is done). */
export function workflowSteps(doc: ProjectDocument | null, exported: boolean): WorkflowStep[] {
  return WORKFLOW_STEPS.map((s) => ({
    short: s.short,
    full: s.full,
    description: s.description,
    href: href(s.route),
    done: doc !== null && !s.unavailable && (s.done?.(doc, exported) ?? false),
    ...(s.unavailable ? { unavailable: s.unavailable } : {}),
  }));
}

/** Step numbers as the design counts them, 1 to 9. */
export type WorkflowStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export function WorkflowBar({ step }: { step: WorkflowStepNumber }) {
  const doc = useProjectStore((s) => s.doc);
  const projectId = useProjectStore((s) => s.projectId);
  const exported = useTaskStore((s) => projectId !== null && s.tasks.some((t) => t.kind === 'export' && t.status === 'done' && t.projectId === projectId));
  const steps = useMemo(() => workflowSteps(doc, exported), [doc, exported]);
  const go = useGo();
  return <Bar steps={steps} current={step - 1} onGo={(i) => go(WORKFLOW_STEPS[i]!.route)} />;
}
