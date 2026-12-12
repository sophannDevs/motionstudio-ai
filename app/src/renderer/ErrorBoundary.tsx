// Renderer error boundary: shows a plain message, logs to main, offers a reload. No stack in the UI.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button, ErrorState } from './ui';
import { logToMain } from './ipc/client';

function Fallback({ onReload }: { onReload: () => void }) {
  return (
    <div className="flex h-full items-center justify-center p-24">
      <div className="w-480">
        <ErrorState
          title="Something went wrong"
          action={
            <Button size="lg" variant="primary" onClick={onReload}>
              Reload the window
            </Button>
          }
        >
          This part of the app stopped working. The problem was logged. Reloading usually fixes it.
        </ErrorState>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    logToMain('error', 'ui', `render error: ${error.name}: ${error.message}`.slice(0, 500));
    void info;
  }
  override render() {
    return this.state.failed ? <Fallback onReload={() => window.location.reload()} /> : this.props.children;
  }
}

export function RouteError() {
  const err = useRouteError();
  const notFound = isRouteErrorResponse(err) && err.status === 404;
  if (!notFound) logToMain('error', 'router', err instanceof Error ? `${err.name}: ${err.message}`.slice(0, 500) : 'route error');
  return notFound ? (
    <NotFound />
  ) : (
    <Fallback onReload={() => window.location.reload()} />
  );
}

export function NotFound() {
  return (
    <div className="p-24">
      <ErrorState title="Page not found">This screen does not exist.</ErrorState>
    </div>
  );
}
