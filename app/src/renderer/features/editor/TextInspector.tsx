// Text layer properties (ANIM-05, SYS-06 AC1; DEV-082): the words, font, size, colour and alignment. Each
// change is one undo step; invalid input is refused with an inline message (INTERACTION_SPEC §4).
import { useEffect, useId, useRef, useState } from 'react';
import type { Layer } from '../../../shared/schema';
import { TEXT_ALIGNS, TEXT_FONTS, TEXT_LIMITS, fontForScript, type TextAlign, type TextFont } from '../../../shared/commands';
import type { TextContent } from '../../../shared/evaluator';
import { Icon, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { setTextFor } from './textActions';

const ALIGN: Record<TextAlign, { label: string; icon: IconName }> = {
  left: { label: 'Left', icon: 'alignLeft' },
  center: { label: 'Centre', icon: 'alignCenter' },
  right: { label: 'Right', icon: 'alignRight' },
};
const SCRIPT: Record<TextFont, string> = { Inter: 'Latin', 'Noto Sans Khmer': 'Khmer', 'Noto Sans KR': 'Korean' };

const legend = 'mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3';
const input = 'h-28 w-full min-w-0 rounded-md border border-line bg-app px-8 text-body text-fg focus:border-accent';

export function TextInspector({ layer, readOnly }: { layer: Layer; readOnly: boolean }) {
  const t = layer.text!;
  const id = useId();
  const [message, setMessage] = useState<string | null>(null);
  const name = `“${layer.name}”`;
  const set = (patch: Partial<TextContent>, label: string): boolean => {
    const problem = setTextFor(layer.id, patch, label);
    setMessage(problem);
    return problem === null;
  };
  const suggested = fontForScript(t.value);
  return (
    <fieldset className="flex flex-col gap-8">
      <legend className={legend}>Text</legend>
      <TextValue key={layer.id} value={t.value} readOnly={readOnly} fontFamily={t.fontFamily} describedBy={`${id}-msg ${id}-hint`} onCommit={(value) => set({ value }, `Edit text of ${name}`)} />
      <p id={`${id}-hint`} className="-mt-4 text-[11px] text-fg-3">
        Applies when you leave the field or press Ctrl+Enter; Esc puts the words back.
      </p>
      {suggested && suggested !== t.fontFamily ? (
        <div className="flex flex-col gap-6 rounded-md border border-warning px-8 py-6 text-label text-warning-text">
          <span className="flex items-start gap-6">
            <Icon name="warning" size={13} className="mt-2 shrink-0" />
            {`This text has ${SCRIPT[suggested]} letters, which ${t.fontFamily} does not cover. Use ${suggested} so every letter is drawn with a bundled font.`}
          </span>
          <button
            type="button"
            aria-disabled={readOnly || undefined}
            title={readOnly ? 'Locked. Unlock the layer to edit it.' : undefined}
            onClick={() => !readOnly && set({ fontFamily: suggested }, `Set font of ${name} to ${suggested}`)}
            className="h-24 self-start rounded-md border border-line px-8 text-label text-fg hover:bg-raised aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--disabled-opacity)]"
          >
            Use {suggested}
          </button>
        </div>
      ) : null}
      <div className="grid grid-cols-[1fr_88px] gap-8">
        <label className="flex flex-col gap-2 text-label text-fg-3">
          Font
          <select disabled={readOnly} value={t.fontFamily} onChange={(e) => set({ fontFamily: e.target.value as TextFont }, `Set font of ${name} to ${e.target.value}`)} className={input}>
            {TEXT_FONTS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <SizeField key={`${layer.id}:${t.fontSize}`} describedBy={`${id}-msg`} size={t.fontSize} readOnly={readOnly} onCommit={(fontSize) => set({ fontSize }, `Set text size of ${name}`)} onProblem={setMessage} />
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-8">
        <ColourField key={`${layer.id}:${t.color}`} describedBy={`${id}-msg`} colour={t.color} readOnly={readOnly} onCommit={(color) => set({ color }, `Set text colour of ${name}`)} onProblem={setMessage} />
        <div role="group" aria-label="Alignment" className="flex gap-2">
          {TEXT_ALIGNS.map((a) => (
            <button
              key={a}
              type="button"
              aria-disabled={readOnly || undefined}
              aria-pressed={t.align === a}
              aria-label={`Align ${ALIGN[a].label.toLowerCase()}`}
              title={readOnly ? 'Locked. Unlock the layer to edit it.' : `Align ${ALIGN[a].label.toLowerCase()}`}
              onClick={() => !readOnly && t.align !== a && set({ align: a }, `Align ${name} ${a === 'center' ? 'centre' : a}`)}
              className={cx('flex size-28 items-center justify-center rounded-md border', t.align === a ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2 hover:bg-raised', 'aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--disabled-opacity)]')}
            >
              <Icon name={ALIGN[a].icon} size={14} />
            </button>
          ))}
        </div>
      </div>
      <p id={`${id}-msg`} role="status" className={cx('text-[11px] text-warning-text', !message && 'sr-only')}>
        {message ?? ''}
      </p>
    </fieldset>
  );
}

/** The words: committed on blur or Ctrl+Enter; Esc puts back the stored text. */
function TextValue({ value, readOnly, fontFamily, describedBy, onCommit }: { value: string; readOnly: boolean; fontFamily: TextFont; describedBy: string; onCommit: (v: string) => boolean }) {
  const [text, setText] = useState(value);
  const dirty = useRef(false);
  useEffect(() => {
    if (!dirty.current) setText(value);
  }, [value]);
  const commit = () => {
    if (!dirty.current) return;
    dirty.current = false;
    // A refused value goes back to the stored one; the message says why.
    if (text !== value && !onCommit(text)) setText(value);
  };
  return (
    <textarea
      aria-label="Text"
      aria-describedby={describedBy}
      value={text}
      readOnly={readOnly}
      rows={3}
      onChange={(e) => {
        dirty.current = true;
        setText(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          commit();
        } else if (e.key === 'Escape') {
          dirty.current = false;
          setText(value);
        }
      }}
      style={{ fontFamily: `"${fontFamily}", Inter, sans-serif` }}
      data-content="font"
      className="min-h-56 resize-y rounded-md border border-line bg-app px-8 py-6 text-body leading-snug text-fg focus:border-accent"
    />
  );
}

function SizeField({ size, readOnly, describedBy, onCommit, onProblem }: { size: number; readOnly: boolean; describedBy: string; onCommit: (v: number) => void; onProblem: (m: string | null) => void }) {
  const [text, setText] = useState(String(size));
  const commit = () => {
    const n = Number(text.replace(',', '.').trim());
    if (text.trim() === '' || !Number.isFinite(n)) {
      onProblem('Enter a number.');
      setText(String(size));
      return;
    }
    const v = Math.round(Math.min(TEXT_LIMITS.maxSize, Math.max(TEXT_LIMITS.minSize, n)) * 100) / 100;
    setText(String(v));
    if (v !== size) onCommit(v);
    // After the commit, which clears the message when it succeeds.
    onProblem(v !== n ? `Size is limited to ${TEXT_LIMITS.minSize}–${TEXT_LIMITS.maxSize} px.` : null);
  };
  const id = useId();
  return (
    <div className="flex flex-col gap-2 text-label text-fg-3">
      <label htmlFor={id}>Size</label>
      <span className="flex h-28 items-center rounded-md border border-line bg-app px-8 focus-within:border-accent">
        <input
          id={id}
          aria-describedby={describedBy}
          inputMode="decimal"
          value={text}
          readOnly={readOnly}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => !readOnly && text !== String(size) && commit()}
          onKeyDown={(e) => {
            if (readOnly) return;
            if (e.key === 'Enter') commit();
            else if (e.key === 'Escape') setText(String(size));
          }}
          className="w-full min-w-0 bg-transparent text-body tabular-nums text-fg"
        />
        <span className="pl-4 text-label text-fg-muted">px</span>
      </span>
    </div>
  );
}

function ColourField({ colour, readOnly, describedBy, onCommit, onProblem }: { colour: string; readOnly: boolean; describedBy: string; onCommit: (v: string) => void; onProblem: (m: string | null) => void }) {
  const [text, setText] = useState(colour);
  const commit = (raw: string) => {
    const v = (raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`).toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(v)) {
      onProblem('Colour is a hex value such as #FFFFFF.');
      setText(colour);
      return;
    }
    onProblem(null);
    setText(v);
    if (v !== colour.toUpperCase()) onCommit(v);
  };
  return (
    <label className="flex flex-col gap-2 text-label text-fg-3">
      Colour
      <span className="flex h-28 items-center gap-6 rounded-md border border-line bg-app pl-4 pr-8 focus-within:border-accent">
        <input
          type="color"
          aria-label="Colour picker"
          value={colour.toLowerCase()}
          disabled={readOnly}
          onChange={(e) => commit(e.target.value)}
          className="h-20 w-24 shrink-0 cursor-pointer border-0 bg-transparent p-0"
        />
        <input
          aria-label="Colour hex value"
          aria-describedby={describedBy}
          value={text}
          readOnly={readOnly}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => !readOnly && text !== colour && commit(text)}
          onKeyDown={(e) => {
            if (readOnly) return;
            if (e.key === 'Enter') commit(text);
            else if (e.key === 'Escape') setText(colour);
          }}
          className="w-full min-w-0 bg-transparent text-body uppercase tabular-nums text-fg"
        />
      </span>
    </label>
  );
}
