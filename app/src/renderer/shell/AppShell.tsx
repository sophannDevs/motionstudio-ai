import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import { HelpDialog } from './HelpDialog';
import { ProjectRuntime } from './ProjectRuntime';

export function AppShell() {
  return (
    <div className="flex h-full bg-app">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>
      <HelpDialog />
      <ProjectRuntime />
    </div>
  );
}
