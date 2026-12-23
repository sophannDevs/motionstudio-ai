// Try a pose (CHAR-11 AC4, DEV-211): the rig as Apply would make it, drawn from the tool's own pixels with the shared
// evaluator's math. The angles live only in this screen: nothing is written to the project.
import { useMemo } from 'react';
import { useProjectStore } from '../../../state/projectStore';
import { cutOutPreview, type CutOut } from '../../../../shared/commands';
import { armTurn, isArmName, type CutWork } from '../../../../shared/character';
import { apply, multiply, rigMatrices, translate, type Character } from '../../../../shared/evaluator';
import type { ProjectDocument } from '../../../../shared/schema';
import { mediaUrl, rigView } from '../parts';
import { PixelCanvas } from './CutCanvas';

type Rig = NonNullable<Character['rig']>;
export interface PosePlan {
  doc: ProjectDocument;
  rig: Rig;
  /** Each cut part's pixels, with the overlap at the joints. */
  pixels: Map<string, Uint32Array>;
}

/** The rig that Apply would make now, or why it cannot be made. */
export function planPose(doc: ProjectDocument, characterId: string, input: CutOut, work: CutWork): PosePlan | string {
  const next = cutOutPreview(doc, characterId, input);
  if (typeof next === 'string') return next;
  return { doc: next, rig: next.entities.characters[characterId]!.rig!, pixels: work.withOverlaps() };
}

/** How far a part can turn: its limits, or once round. */
export const turnRange = (part: Rig['parts'][string]): { min: number; max: number } => part.rotationLimits ?? { min: part.rest.rotation - 180, max: part.rest.rotation + 180 };

/** The angles that put the arms up or out, inside their limits. */
export function armAngles(plan: PosePlan, work: CutWork, to: 'up' | 'out'): Record<string, number> {
  const at = rigMatrices(plan.rig, undefined, 0);
  const middle = work.width / 2;
  const out: Record<string, number> = {};
  for (const part of Object.values(plan.rig.parts)) {
    const m = at.get(part.id);
    if (!m || !plan.pixels.has(part.id) || !isArmName(part.name)) continue;
    const centre = work.centreOf(part.id);
    const turn = armTurn(to, apply(m, part.pivot.x, part.pivot.y), apply(m, centre.x, centre.y), middle);
    const { min, max } = turnRange(part);
    out[part.id] = Math.max(min, Math.min(max, part.rest.rotation + turn));
  }
  return out;
}

const NONE: ReadonlySet<string> = new Set();
/** Room around the character, so that a raised arm stays in view. */
const margin = (r: { width: number; height: number }) => Math.max(r.width, r.height) * 0.3;

export function poseSize(plan: PosePlan): { width: number; height: number } {
  const { box } = rigView(plan.doc, plan.rig, NONE);
  return { width: box.width + margin(box) * 2, height: box.height + margin(box) * 2 };
}

export function PoseView({ plan, angles, work, scale }: { plan: PosePlan; angles: Readonly<Record<string, number>>; work: CutWork; scale: number }) {
  const session = useProjectStore((s) => s.session)!;
  const rest = useMemo(() => rigView(plan.doc, plan.rig, NONE), [plan]);
  const posed = useMemo(() => {
    const parts = Object.fromEntries(Object.entries(plan.rig.parts).map(([id, p]) => [id, { ...p, rest: { ...p.rest, rotation: angles[id] ?? p.rest.rotation } }]));
    return rigView(plan.doc, { ...plan.rig, parts }, NONE);
  }, [plan, angles]);
  const gap = margin(rest.box);
  const view = multiply([scale, 0, 0, scale, 0, 0], translate(gap - rest.box.x, gap - rest.box.y));
  return (
    <div role="img" aria-label="The character in the pose you are trying" className="absolute inset-0">
      {posed.parts.map((p) => {
        const style = { width: p.width, height: p.height, transformOrigin: '0 0', transform: `matrix(${multiply(view, p.matrix).join(',')})` };
        const data = plan.pixels.get(p.partId);
        return data ? (
          <PixelCanvas key={p.partId} pixels={{ width: work.width, height: work.height, data }} version={plan} style={style} className="max-w-none" data-pose-part={p.partId} />
        ) : (
          <img key={p.partId} src={mediaUrl(session, p.assetId)} alt="" draggable={false} className="absolute left-0 top-0 max-w-none" style={style} data-pose-part={p.partId} />
        );
      })}
    </div>
  );
}
