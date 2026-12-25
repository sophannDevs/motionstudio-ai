// The template library as this window shows it (IPC-62 to IPC-64; PROJ-07, PROJ-08; DEV-231). Main reads the folder for
// every list, so what is kept here is only its last answer.
import { create } from 'zustand';
import type { RequestOf, CH, Result, TemplateItem, TemplateList } from '../../shared/schema';
import { call } from './projectActions';
import { toast } from './toastStore';

/** Null before the first answer. An error leaves the last list alone. */
export const useTemplatesStore = create<{ list: TemplateList | null; error: string | null }>()(() => ({ list: null, error: null }));

let asked = 0;
export async function loadTemplates(): Promise<void> {
  const n = ++asked;
  const r = await call((a) => a.templates.list());
  if (n !== asked) return; // asked again since, and that answer is newer
  useTemplatesStore.setState(r.ok ? { list: r.value, error: null } : { error: r.error.message });
}

/** Main asks the user first. False when the template stays. */
export async function deleteTemplate({ ref, name }: TemplateItem): Promise<boolean> {
  const r = await call((a) => a.templates.delete({ ref }));
  if (!r.ok) {
    // Cancel in the system's question is no failure.
    if (r.error.code !== 'E_DENIED') toast({ tone: 'error', title: 'The template was not deleted', detail: r.error.message });
  } else
    toast({
      tone: 'info',
      title: 'Template deleted',
      detail: `“${name}”`,
      action: {
        label: 'Undo',
        run: () =>
          void call((a) => a.templates.undoDelete({ ref })).then((u) => {
            if (!u.ok) toast({ tone: 'error', title: 'The template could not be restored', detail: u.error.message });
            void loadTemplates();
          }),
      },
    });
  await loadTemplates();
  return r.ok;
}

/** Copies the files and writes the template, all in main. The list follows on its own. */
export async function saveTemplate(req: RequestOf<typeof CH.templatesSave>): Promise<Result<{ ref: string }>> {
  const r = await call((a) => a.templates.save(req));
  if (r.ok) void loadTemplates();
  return r;
}
