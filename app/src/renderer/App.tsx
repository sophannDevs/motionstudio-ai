// Root: error boundary, startup check (contract version, IPC_SPEC §12), then the router.
import { useEffect, useMemo } from 'react';
import { RouterProvider } from 'react-router/dom';
import { createHashRouter } from 'react-router';
import { ErrorBoundary } from './ErrorBoundary';
import { routes } from './router';
import { startPath } from './nav/routes';
import { useUiStore } from './state/uiStore';
import { contractMismatch, getAppInfo, logToMain } from './ipc/client';
import { watchSettings } from './state/settingsStore';
import { ErrorState, Spinner } from './ui';
import { appError } from '../shared/schema';

function Startup({ children }: { children: React.ReactNode }) {
  const status = useUiStore((s) => s.status);
  const error = useUiStore((s) => s.startupError);
  useEffect(() => {
    let live = true;
    let stopSettings = () => undefined as void;
    void getAppInfo().then((r) => {
      if (!live) return;
      const { setReady, setFailed } = useUiStore.getState();
      if (!r.ok) {
        setFailed(r.error);
        return;
      }
      if (contractMismatch(r.value)) {
        logToMain('error', 'startup', 'IPC contract version mismatch');
        setFailed(appError('E_INTERNAL', { message: 'This window and the app are out of step. Restart MotionStudio AI.' }));
        return;
      }
      setReady(r.value);
      stopSettings = watchSettings(); // app settings and the saved shortcut bindings (DEC-023)
    });
    return () => {
      live = false;
      stopSettings();
    };
  }, []);

  if (status === 'starting')
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner label="Starting MotionStudio AI" />
      </div>
    );
  if (status === 'failed')
    return (
      <div className="flex h-full items-center justify-center p-24">
        <div className="w-480">
          <ErrorState title="MotionStudio AI could not start">{error?.message}</ErrorState>
        </div>
      </div>
    );
  return <>{children}</>;
}

export function App() {
  const router = useMemo(() => {
    // A reload keeps the route in the hash (REQ-05 AC4 as approved); a hash that names no route opens Home.
    const fix = startPath(window.location.hash);
    if (fix) window.history.replaceState(null, '', `#${fix}`);
    return createHashRouter(routes);
  }, []);
  return (
    <ErrorBoundary>
      <Startup>
        <RouterProvider router={router} />
      </Startup>
    </ErrorBoundary>
  );
}
