// "Sort into a character" for the pictures ticked in the Library (ASSET-06, DEV-241; P16A_IMPORT_UI_PROPOSAL §2). File
// names only suggest: every suggestion is marked, can be changed, and is used only when the button is pressed. What the
// step does, and why it cannot be taken, comes from planSort, which the preview shows too.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { EXPRESSIONS, MOUTH_SHAPES, planSort, tagName, type PartChoice, type PictureRow, type SortIds } from '../../../shared/commands';
import type { Asset } from '../../../shared/schema';
import { characterIn, nameFrom, ownWords, suggestUse, type PictureUse } from '../../../shared/text/pictureNames';
import { lineLanguage } from '../../../shared/text/khmer';
import { confirmLeave, useGo, useLeaveGuard } from '../../nav';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { Button, Dialog, Icon, Select } from '../../ui';
import { cx } from '../../ui/cx';
import { RigCanvas, mediaUrl } from '../characters/parts';
import { newId } from '../editor/editorActions';
import { moveInList } from './moveInList';
import { plural } from './SaveTemplateDialog';

const USES: { value: PictureRow['use']; label: string }[] = [
  { value: 'expression', label: 'Expression' },
  { value: 'mouth', label: 'Mouth shape' },
  { value: 'pose', label: 'Pose' },
  { value: 'part', label: 'Body part' },
  { value: 'skip', label: 'Skip' },
];
const FACES = EXPRESSIONS.map(tagName);
const SHAPES = MOUTH_SHAPES.map(tagName);
const OTHER = 'other';
/** Not a character's ID: those have no "+". */
const NEW = '+new';
const field = 'h-28 min-w-0 rounded-md border border-line bg-app px-9 text-ctl-md text-fg outline-none focus:border-accent';
/** The picture, its use, its label, and what there is to say about it. */
const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_116px_minmax(0,236px)_minmax(0,176px)] gap-x-10';

interface Answer {
  use: PictureRow['use'];
  label: string;
  /** An expression with a name of its own. */
  other: boolean;
  inUse: PictureRow['inUse'];
}

const options = (labels: readonly string[]) => labels.map((l) => ({ value: l, label: l }));
/** Until there is an answer, the list says so. */
const orChoose = (list: { value: string; label: string }[], value: string | undefined) => (value ? list : [{ value: '', label: 'Choose…' }, ...list]);

function PartSelect({ label, choice, onChange }: { label: string; choice: PartChoice | null; onChange: (id: string) => void }) {
  // One part is no choice.
  if (!choice || choice.options.length < 2) return null;
  return (
    <label className="flex items-center gap-8">
      {label}
      <Select value={choice.value ?? ''} options={orChoose(choice.options.map((o) => ({ value: o.id, label: o.name })), choice.value)} onChange={onChange} className="max-w-160" />
    </label>
  );
}

const Note = ({ icon, tone, children }: { icon: 'info' | 'warning'; tone?: string; children: ReactNode }) => (
  <p className={cx('flex items-start gap-6', tone)}>
    <Icon name={icon} className="mt-2 shrink-0" />
    <span className="[overflow-wrap:anywhere]">{children}</span>
  </p>
);

/** `onClose` gets the pictures that were left out when the others were added, or null when nothing was done. */
export function SortDialog({ ids, onClose }: { ids: readonly string[]; onClose: (left: Asset[] | null) => void }) {
  const go = useGo();
  const id = useId();
  const doc = useProjectStore((s) => s.doc)!;
  const session = useProjectStore((s) => s.session)!;
  // The pictures ticked when the window opened, by name, each with the ID of what is made from it.
  const [pictures] = useState(() =>
    ids.flatMap((x) => (doc.entities.assets[x] ? [{ row: newId('var'), asset: doc.entities.assets[x] }] : [])).sort((a, b) => a.asset.name.localeCompare(b.asset.name, undefined, { numeric: true })),
  );
  const [made] = useState(
    (): SortIds => ({ character: newId('char'), body: newId('part'), own: newId('var'), sets: { expression: newId('set'), mouth: newId('set'), pose: newId('set') }, parts: { expression: newId('part'), mouth: newId('part') } }),
  );
  const cast = useMemo(() => Object.values(doc.entities.characters).filter((c) => c.kind !== 'voiceOnly').sort((a, b) => a.name.localeCompare(b.name)), [doc]);
  const files = pictures.map((p) => p.asset.name);
  const [start] = useState(() => {
    const names = cast.map((c) => c.name);
    const said = files.flatMap((f) => characterIn(f, names) ?? []);
    const most = names.map((n) => ({ n, times: said.filter((x) => x === n).length })).sort((a, b) => b.times - a.times)[0];
    const fresh = nameFrom(files);
    return { who: most && most.times > 0 ? cast.find((c) => c.name === most.n)!.id : cast.length === 0 || fresh ? NEW : '', name: fresh };
  });
  const [who, setWho] = useState(start.who);
  const [name, setName] = useState(start.name);
  const [answers, setAnswers] = useState<Readonly<Record<string, Answer>>>({});
  const [hangFrom, setHangFrom] = useState<string>();
  const [takeOver, setTakeOver] = useState<string>();
  const [seen, setSeen] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const [left, setLeft] = useState<Asset[] | null>(null);

  const chosen = cast.find((c) => c.id === who);
  const whose = chosen?.name ?? (who === NEW ? name.trim() : '');
  // The words of a file name that are the character's. A new character can get another name than its files have.
  const nameIn = (file: string) => (who === NEW && characterIn(file, [whose]) === null ? start.name : whose);
  const rows = pictures.map(({ row, asset }) => {
    // A picture named after another character waits for a round of its own.
    const other = characterIn(asset.name, cast.map((c) => c.name));
    const foreign = other !== null && other !== whose ? other : null;
    const guess = foreign ? null : suggestUse(asset.name, nameIn(asset.name));
    const answer: Answer = answers[row] ?? { use: guess?.use ?? 'skip', label: guess?.label ?? '', other: guess?.use === 'expression' && !FACES.includes(guess.label), inUse: 'replace' };
    return { id: row, asset, ...answer, suggested: guess !== null && !answers[row], foreign: answers[row] ? null : foreign };
  });
  type Row = (typeof rows)[number];
  const plan = planSort(doc, {
    to: who === NEW ? { name } : { characterId: who },
    rows,
    ...(hangFrom !== undefined ? { hangFrom } : {}),
    ...(takeOver !== undefined ? { takeOver } : {}),
    ids: made,
  });
  const change = ({ use, label, other, inUse, id: row }: Row, patch: Partial<Answer>) => {
    setAnswers((all) => ({ ...all, [row]: { use, label, other, inUse, ...patch } }));
    setSeen(row);
  };
  const setUse = (r: Row, use: Answer['use']) => {
    // The name is offered again for a pose or a part; an expression or a mouth shape is chosen.
    const of = nameIn(r.asset.name);
    const guess = suggestUse(r.asset.name, of);
    const label = guess && guess.use === use ? guess.label : use === 'pose' || use === 'part' ? ownWords(r.asset.name, of) : '';
    change(r, { use, label, other: use === 'expression' && label !== '' && !FACES.includes(label) });
  };

  const changed = who !== start.who || name !== start.name || Object.keys(answers).length > 0 || hangFrom !== undefined || takeOver !== undefined;
  useLeaveGuard(open && changed, { title: 'Leave Sort into a character?', body: 'The pictures have not been added yet. If you leave, your choices are lost.' });
  // First the dialog closes and gives the focus back, then it goes away.
  useEffect(() => {
    if (!open) onClose(left);
  }, [open, left, onClose]);
  const askToClose = async () => {
    if (!changed || (await confirmLeave())) setOpen(false);
  };

  const target = chosen?.name ?? name.trim();
  const what = `Add ${plan.count > 0 ? plural(plan.count, 'picture') : 'pictures'}${target ? ` to ${target}` : ''}`;
  const add = () => {
    const store = useProjectStore.getState();
    if (plan.problem !== null || !store.apply(what, plan.recipe)) return;
    const { characterId } = plan;
    const undo = useProjectStore.getState().lastApplied;
    toast({
      tone: 'success',
      title: `Added ${plural(plan.count, 'picture')} to ${target}`,
      ...(plan.replaced > 0 ? { detail: `${plan.replaced} took the place of ${plan.replaced === 1 ? 'a picture' : 'pictures'} ${target} had.` } : {}),
      ...(undo !== null ? { undo } : {}),
      action: { label: `Open ${target}`, run: () => go({ to: 'characters', id: characterId, tab: 'expressions' }) },
    });
    setLeft(rows.filter((r) => r.use === 'skip').map((r) => r.asset));
    setOpen(false);
  };

  const tabStop = rows.find((r) => r.id === seen)?.id ?? rows[0]?.id;
  const look = rows.find((r) => r.id === seen) ?? rows.find((r) => plan.rows[r.id]?.shown);
  const shown = look ? (plan.rows[look.id]?.shown ?? null) : null;
  const rig = plan.after?.entities.characters[plan.characterId]?.rig;
  // A new part is simply seen on the character.
  const show = shown && 'setId' in shown ? shown : undefined;

  return (
    <Dialog
      open={open}
      title={`Sort ${plural(pictures.length, 'picture')} into a character`}
      width={880}
      onRequestClose={() => void askToClose()}
      footer={
        <>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" disabledReason={plan.problem ?? undefined} onClick={add}>
            <span className="max-w-480 truncate">{what}</span>
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-12 text-body text-fg-2">
        <div className="flex flex-wrap items-center gap-x-16 gap-y-8">
          <label className="flex items-center gap-8">
            Character
            <Select
              data-autofocus=""
              className="max-w-260"
              value={who}
              options={orChoose([...cast.map((c) => ({ value: c.id, label: c.name })), { value: NEW, label: 'New character…' }], who)}
              onChange={(v) => {
                setWho(v);
                setHangFrom(undefined);
                setTakeOver(undefined);
              }}
            />
          </label>
          {who === NEW ? (
            <label className="flex items-center gap-8">
              Name
              <input lang={lineLanguage(name, 'en')} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={cx(field, 'w-200')} />
            </label>
          ) : null}
        </div>

        {/* Each control names itself, so the headings are for the eye only. */}
        <div aria-hidden="true" className={cx(COLUMNS, '-mb-8 px-11 text-label text-fg-3')}>
          <span>Picture</span>
          <span>Use as</span>
          <span>Label</span>
        </div>
        {/* The list takes the room the rest leaves in a window of 85vh, so that the button below stays in sight. */}
        <ul aria-label="Pictures" onKeyDown={(e) => (e.target as Element).matches('button') && moveInList(e)} className="flex max-h-[calc(85vh-430px)] min-h-120 flex-col gap-2 overflow-y-auto rounded-lg border border-line-subtle p-6">
          {rows.map((r) => {
            const p = plan.rows[r.id];
            const label = `Label of ${r.asset.name}`;
            const wrong = p?.problem ? { 'aria-invalid': true, 'aria-describedby': `${id}-${r.id}` } : {};
            return (
              <li key={r.id} className={cx(COLUMNS, 'items-center rounded-md p-4', look?.id === r.id && 'bg-raised')}>
                <button type="button" aria-pressed={look?.id === r.id} tabIndex={r.id === tabStop ? 0 : -1} onClick={() => setSeen(r.id)} className="flex min-w-0 items-center gap-8 rounded-md text-left text-fg">
                  <img src={mediaUrl(session, r.asset.id)} alt="" loading="lazy" decoding="async" className="checker size-36 shrink-0 rounded-sm object-contain" />
                  <span className="truncate" title={r.asset.name}>
                    {r.asset.name}
                  </span>
                </button>
                <Select aria-label={`Use of ${r.asset.name}`} value={r.use} options={USES} onChange={(use) => setUse(r, use)} />
                <span className="flex min-w-0 items-center gap-6">
                  {r.use === 'expression' ? (
                    <Select
                      aria-label={label}
                      className="w-108 shrink-0"
                      value={r.other ? OTHER : r.label}
                      options={orChoose([...options(FACES), { value: OTHER, label: 'Other…' }], r.other ? OTHER : r.label)}
                      onChange={(v) => change(r, v === OTHER ? { other: true, label: '' } : { other: false, label: v })}
                      {...(r.other ? {} : wrong)}
                    />
                  ) : r.use === 'mouth' ? (
                    <Select aria-label={label} className="w-108 shrink-0" value={r.label} options={orChoose(options(SHAPES), r.label)} onChange={(v) => change(r, { label: v })} {...wrong} />
                  ) : null}
                  {r.use === 'pose' || r.use === 'part' || (r.use === 'expression' && r.other) ? (
                    // A name that has just been asked for is typed next; one that was suggested is not.
                    <input
                      aria-label={r.use === 'expression' ? `Name of the expression in ${r.asset.name}` : label}
                      autoFocus={r.use === 'expression' && r.label === '' && answers[r.id] !== undefined}
                      lang={lineLanguage(r.label, 'en')}
                      value={r.label}
                      maxLength={120}
                      onChange={(e) => change(r, { label: e.target.value })}
                      className={cx(field, 'w-full')}
                      {...wrong}
                    />
                  ) : null}
                </span>
                <span className="flex min-w-0 items-center gap-6 text-label text-fg-3">
                  {p?.same ? (
                    'Already there'
                  ) : p?.taken ? (
                    <>
                      <span className="min-w-0 truncate" title={`${whose} has one`}>
                        {whose} has one:
                      </span>
                      <Select
                        compact
                        className="shrink-0"
                        aria-label={`${whose} has “${r.label.trim()}” already: ${r.asset.name}`}
                        value={r.inUse}
                        options={[
                          { value: 'replace', label: 'Replace' },
                          { value: 'skip', label: 'Skip' },
                        ]}
                        onChange={(inUse) => change(r, { inUse })}
                      />
                    </>
                  ) : r.suggested ? (
                    'suggested'
                  ) : r.foreign ? (
                    <span className="truncate" title={`Named after ${r.foreign}, so it is left for a round with that character`}>
                      Named after {r.foreign}
                    </span>
                  ) : null}
                </span>
                {p?.problem ? (
                  <span id={`${id}-${r.id}`} className="col-span-4 pl-44 pt-2 text-label text-warning-text">
                    {p.problem}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-x-20 gap-y-8 empty:hidden">
          <PartSelect label="New faces hang from" choice={plan.hang} onChange={setHangFrom} />
          <PartSelect label="Poses take over" choice={plan.takeOver} onChange={setTakeOver} />
        </div>

        <div className="flex items-start gap-16">
          <section aria-label="Preview" className="flex w-240 shrink-0 flex-col gap-4 overflow-hidden">
            {plan.after && rig ? (
              <RigCanvas doc={plan.after} rig={rig} {...(show ? { show } : {})} height={150} label={`${target || 'Character'} preview`} />
            ) : (
              <span className="checker h-150 rounded-lg border border-line-subtle" />
            )}
            <p className="truncate text-center text-label text-fg">{shown ? `${target} · ${look!.label.trim()}` : target}</p>
          </section>
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            <p className="text-label text-fg-3">Click a picture to see it on the character. Suggestions come from the file names. Nothing changes until you press the button.</p>
            <div role="status" className="flex flex-col gap-6">
              {plan.problem ? (
                <Note icon="warning" tone="text-warning-text">
                  {plan.problem}
                </Note>
              ) : null}
              {plan.becomesCutout ? <Note icon="info">{target} becomes a cut-out character, so that faces and poses can change.</Note> : null}
              {plan.notes.map((n) => (
                <Note key={n} icon="info">
                  {n}
                </Note>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
