import { EditorScreen } from '../features/editor/EditorScreen';
import { HelpDialog } from './HelpDialog';
import { ProjectRuntime } from './ProjectRuntime';

/** The editor's frame: no app sidebar, the same project runtime (shortcuts, toasts, quit guard, recovery). */
export function EditorShell() {
  return (
    <div className="h-full bg-app">
      <EditorScreen />
      <HelpDialog />
      <ProjectRuntime />
    </div>
  );
}
