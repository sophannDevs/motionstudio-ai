import type { ReactNode } from 'react';
import { EditorScreen } from '../features/editor/EditorScreen';
import { HelpDialog } from './HelpDialog';
import { ProjectRuntime } from './ProjectRuntime';

/** The editor's and Preview's frame: no app sidebar, the same project runtime (shortcuts, toasts, quit guard, recovery). */
export function EditorShell({ children }: { children?: ReactNode }) {
  return (
    <div className="h-full bg-app">
      {children ?? <EditorScreen />}
      <HelpDialog />
      <ProjectRuntime />
    </div>
  );
}
