// The root layout route (DEV-056, Decision A). It wraps every screen, including the editor, Preview and
// Settings, and holds the app's only `useBlocker`: a router uses only the last blocker registered with it
// (react-router 8.5.4, `router.js:1341`), so no screen calls `useBlocker` itself (a test checks this).
// It also mounts the app's one toast host, so every screen shows toasts the same way (REQ-06 AC1; DEV-058).
import { useEffect } from 'react';
import { Outlet, useBlocker, useLocation, useNavigationType } from 'react-router';
import { Button, Dialog, ToastHost } from '../ui';
import { activeGuard, isLeaveOk, useLeavePrompt, type LeaveGuardDef } from './guard';
import { followHistory, useHistoryTrail } from './history';

const where = (l: { pathname: string; search: string }) => l.pathname + l.search;

function LeaveDialog({ guard, onStay, onLeave }: { guard: LeaveGuardDef | null; onStay: () => void; onLeave: () => void }) {
  return (
    <Dialog
      open={guard !== null}
      title={guard?.title ?? ''}
      width={420}
      onRequestClose={onStay}
      footer={
        <>
          <Button variant="ghost" data-autofocus onClick={onStay}>
            Stay
          </Button>
          <Button variant="primary" onClick={onLeave}>
            Leave
          </Button>
        </>
      }
    >
      <p className="text-body text-fg-2">{guard?.body}</p>
    </Dialog>
  );
}

export function RootLayout() {
  const location = useLocation();
  const action = useNavigationType();

  // Back and Forward know where they can go.
  useEffect(() => {
    useHistoryTrail.setState((t) => followHistory(t, action, location.key));
  }, [location.key, action]);

  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => {
    // LEAVE_OK passes only the navigation that set it: on Back or Forward the state is the stored entry's.
    if (historyAction !== 'POP' && isLeaveOk(nextLocation.state)) return false;
    if (where(currentLocation) === where(nextLocation)) return false;
    return activeGuard() !== null;
  });
  // The guard that was active when the navigation was blocked; read on render, as it does not change while asked.
  const blocked = blocker.state === 'blocked' ? activeGuard() : null;
  // A blocked navigation whose guard has gone since (the dialog it protected closed) is let through.
  useEffect(() => {
    if (blocker.state === 'blocked' && activeGuard() === null) blocker.proceed();
  }, [blocker]);

  const prompt = useLeavePrompt((s) => s.prompt);

  return (
    <>
      <Outlet />
      <ToastHost />
      {blocked ? (
        <LeaveDialog guard={blocked} onStay={() => blocker.reset?.()} onLeave={() => blocker.proceed?.()} />
      ) : (
        <LeaveDialog guard={prompt?.guard ?? null} onStay={() => prompt?.resolve(false)} onLeave={() => prompt?.resolve(true)} />
      )}
    </>
  );
}
