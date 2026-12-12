// A clearly labelled placeholder for screens that are not built yet. It never pretends to work.
import { EmptyState, StatusIndicator } from '../../ui';
import { AppHeader } from '../../shell/AppHeader';
import type { ScreenDef } from '../../shell/screens';

export function NotAvailableScreen({ screen }: { screen: ScreenDef }) {
  const a = screen.availability;
  const deferred = a.kind === 'deferred';
  return (
    <>
      <AppHeader title={screen.label} actions={<StatusIndicator status={deferred ? 'warning' : 'neutral'}>{deferred ? 'Not in the MVP' : 'Not available yet'}</StatusIndicator>} />
      <div className="flex-1 overflow-y-auto px-24 py-24">
        <EmptyState icon={screen.icon} title={deferred ? `${screen.label} is not part of the MVP` : `${screen.label} is not available yet`}>
          {a.kind === 'built' ? null : a.note} This screen is a placeholder in this build.
        </EmptyState>
      </div>
    </>
  );
}
