// Settings › About (SCR-13; DEV-063 Q6): the version from app:info (IPC-01) and the licences of what ships, opened
// through IPC-04, as the Help dialog shows them. Hidden until they exist (DQ-06): Check for updates (MS-11) and the
// AI model licences (no models ship in the MVP) of the design (Settings.dc.html:140-145, :185).
import { useState } from 'react';
import type { LinkId } from '../../../shared/schema';
import { openLink } from '../../ipc/client';
import { useUiStore } from '../../state/uiStore';
import { Button, StatusIndicator } from '../../ui';

const LICENCES: readonly { id: LinkId; label: string }[] = [
  { id: 'licence.ofl', label: 'SIL Open Font License (Inter, Noto Sans)' },
  { id: 'licence.electron', label: 'Electron licence (MIT)' },
];

const PLATFORM: Record<string, string> = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };

export function AboutSection() {
  const info = useUiStore((s) => s.appInfo);
  const [linkError, setLinkError] = useState<string | null>(null);
  const go = async (id: LinkId) => {
    setLinkError(null);
    const r = await openLink(id);
    if (!r.ok && r.error.code !== 'E_DENIED') setLinkError(r.error.message);
  };
  return (
    <section aria-labelledby="settings-section-title" className="flex flex-col gap-12">
      <div>
        <h2 id="settings-section-title" className="text-[1.45em] font-semibold">
          About
        </h2>
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-card p-16">
        <span>
          <b className="text-[1.3em]">MotionStudio AI</b> <span className="text-label text-fg-3">(working title)</span>
        </span>
        <dl data-about className="mt-6 grid grid-cols-[140px_1fr] gap-y-6 text-body">
          <dt className="text-fg-muted">Version</dt>
          <dd>{info?.appVersion ?? 'Unknown'}</dd>
          <dt className="text-fg-muted">Electron</dt>
          <dd>{info?.electron ?? 'Unknown'}</dd>
          <dt className="text-fg-muted">Chromium</dt>
          <dd>{info?.chrome ?? 'Unknown'}</dd>
          <dt className="text-fg-muted">Platform</dt>
          <dd>{info ? (PLATFORM[info.platform] ?? info.platform) : 'Unknown'}</dd>
        </dl>
      </div>
      <div className="flex flex-col items-start gap-8 rounded-lg border border-line bg-card p-16 text-body">
        <b>Licence texts</b>
        <p className="text-fg-2">These open in your web browser after you confirm.</p>
        {LICENCES.map((l) => (
          <Button key={l.id} icon="external" onClick={() => void go(l.id)}>
            {l.label}
          </Button>
        ))}
        <span role="alert">{linkError ? <StatusIndicator status="error">{linkError}</StatusIndicator> : null}</span>
      </div>
    </section>
  );
}
