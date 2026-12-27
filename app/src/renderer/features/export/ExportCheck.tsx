// The pre-export check (EXPORT-05), shared by the Export dialog and the Preview aside (DD-18). Main runs it,
// because main knows which files exist and whether the encoder is there.
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router';
import { href, parseRoute } from '../../nav';
import { BUILTIN_PRESETS, presetFits, type RangeChoice } from '../../../shared/export';
import type { ExportConfig, ProjectDocument } from '../../../shared/schema';
import { Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';

export type Problem = { kind: 'blocker' | 'warning'; code: string; message: string; fix?: { label: string; route: string } | undefined };

/** The preset of the project's own size, else the first of its shape; standard quality, named after the project. */
export function defaultConfig(doc: ProjectDocument): ExportConfig {
  // Size before shape, so a 2560×1440 project does not default to 1080p (DD-41).
  const fit =
    BUILTIN_PRESETS.find((p) => p.width === doc.settings.width && p.height === doc.settings.height) ??
    BUILTIN_PRESETS.find((p) => presetFits(p, doc.settings));
  return { presetId: (fit?.id ?? 'youtube') as ExportConfig['presetId'], quality: 'standard', fileName: doc.project.name };
}

/** The problems for this export, or null while the check runs. It runs again shortly after any input changes. */
export function usePreflight(doc: ProjectDocument, config: ExportConfig, range: RangeChoice, enabled = true): Problem[] | null {
  return usePreflightResult(doc, config, range, enabled)?.problems ?? null;
}

export type Estimate = { bytes: number; durationMs: number };

/** The check with the size and time estimate (IPC-40); null while it runs. */
export function usePreflightResult(doc: ProjectDocument, config: ExportConfig, range: RangeChoice, enabled = true): { problems: Problem[]; estimate: Estimate | null } | null {
  const projectId = useProjectStore((s) => s.projectId);
  const [result, setResult] = useState<{ problems: Problem[]; estimate: Estimate | null } | null>(null);
  const setProblems = (p: Problem[] | null, estimate: Estimate | null = null) => setResult(p ? { problems: p, estimate } : null);
  const { presetId, quality, fileName } = config;
  const rangeKey = JSON.stringify(range);
  useEffect(() => {
    if (!enabled || !projectId) return;
    let live = true;
    setProblems(null);
    const t = setTimeout(() => {
      const failed = (message: string): Problem[] => [{ kind: 'blocker', code: 'error', message }];
      const api = window.msApi;
      if (!api) return setProblems(failed('The export check is not available in this window.'));
      api.export
        .preflight({ projectId, document: doc, config: { presetId, quality, fileName }, range: JSON.parse(rangeKey) as RangeChoice })
        .then((r) => live && (r.ok ? setProblems(r.value.problems, r.value.estimate) : setProblems(failed(r.error.message))))
        .catch(() => live && setProblems(failed('The export check could not run. Try again; if it keeps failing, check the log.')));
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [enabled, projectId, doc, presetId, quality, fileName, rangeKey]);
  return result;
}

/** The check's result: "Checking…", "Ready to export." or the problems, blockers first, each with its fix. */
export function ExportCheckList({ problems }: { problems: Problem[] | null }) {
  return (
    <div aria-live="polite">
      <CheckResult problems={problems} />
    </div>
  );
}

function CheckResult({ problems }: { problems: Problem[] | null }) {
  if (problems === null) return <p className="text-label text-fg-3">Checking…</p>;
  if (problems.length === 0)
    return (
      <p className="flex items-center gap-6 text-label text-success-text">
        <Icon name="success" size={13} /> Ready to export.
      </p>
    );
  const sorted = [...problems.filter((p) => p.kind === 'blocker'), ...problems.filter((p) => p.kind === 'warning')];
  return (
    <ul className="flex flex-col gap-4">
      {sorted.map((p, i) => (
        <li key={i} className={cx('flex items-start gap-6 text-label', p.kind === 'blocker' ? 'text-error-text' : 'text-warning-text')}>
          <Icon name="warning" size={13} className="mt-2 shrink-0" />
          <span className="flex flex-col gap-2">
            <span>
              <span className="sr-only">{p.kind === 'blocker' ? 'Blocks export: ' : 'Warning: '}</span>
              {p.message}
            </span>
            {p.fix && parseRoute(p.fix.route) ? (
              <NavLink to={href(parseRoute(p.fix.route)!)} className="text-accent-text hover:underline">
                {p.fix.label} →
              </NavLink>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
