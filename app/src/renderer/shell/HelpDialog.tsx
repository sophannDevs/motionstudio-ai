// Help: in the design an in-place drawer with articles (help articles are Could). M0 shows version
// information from app:info and the licence links through IPC-04.
import { useState } from 'react';
import { Button, Dialog, StatusIndicator, Tabs } from '../ui';
import { useUiStore } from '../state/uiStore';
import { openLink } from '../ipc/client';
import type { LinkId } from '../../shared/schema';

export function HelpDialog() {
  const open = useUiStore((s) => s.helpOpen);
  const setOpen = useUiStore((s) => s.setHelpOpen);
  const info = useUiStore((s) => s.appInfo);
  const [tab, setTab] = useState('about');
  const [linkError, setLinkError] = useState<string | null>(null);

  const go = async (id: LinkId) => {
    setLinkError(null);
    const r = await openLink(id);
    if (!r.ok && r.error.code !== 'E_DENIED') setLinkError(r.error.message);
  };

  return (
    <Dialog
      open={open}
      title="Help"
      onRequestClose={() => setOpen(false)}
      footer={
        <Button size="lg" variant="primary" onClick={() => setOpen(false)}>
          Close
        </Button>
      }
    >
      <Tabs
        label="Help sections"
        value={tab}
        onChange={setTab}
        items={[
          {
            id: 'about',
            label: 'About',
            panel: (
              <dl className="grid grid-cols-[140px_1fr] gap-y-6 text-body">
                <dt className="text-fg-muted">Version</dt>
                <dd>{info?.appVersion ?? 'Unknown'}</dd>
                <dt className="text-fg-muted">Electron</dt>
                <dd>{info?.electron ?? 'Unknown'}</dd>
                <dt className="text-fg-muted">Chromium</dt>
                <dd>{info?.chrome ?? 'Unknown'}</dd>
                <dt className="text-fg-muted">Platform</dt>
                <dd>{info?.platform ?? 'Unknown'}</dd>
                <dt className="text-fg-muted">Help articles</dt>
                <dd>
                  <StatusIndicator status="neutral">Not available yet</StatusIndicator>
                </dd>
              </dl>
            ),
          },
          {
            id: 'licences',
            label: 'Licences',
            panel: (
              <div className="flex flex-col items-start gap-8 text-body">
                <p className="text-fg-2">These open in your web browser after you confirm.</p>
                <Button icon="external" onClick={() => void go('licence.ofl')}>
                  SIL Open Font License (Inter, Noto Sans)
                </Button>
                <Button icon="external" onClick={() => void go('licence.electron')}>
                  Electron licence (MIT)
                </Button>
                {linkError ? <StatusIndicator status="error">{linkError}</StatusIndicator> : null}
              </div>
            ),
          },
        ]}
      />
    </Dialog>
  );
}
