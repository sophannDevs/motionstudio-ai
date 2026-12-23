// Saving a character as a folder and adding one from a folder (IPC-27, IPC-28; CHAR-13, DEV-213). Main does all the
// file work; the window names the project and a folder the user chose.
import { addImportedCharacter } from '../../shared/commands';
import { appError, characterImageIds, type AppError, type Grant, type Result } from '../../shared/schema';
import { ask } from './confirmStore';
import { commandToast } from './projectActions';
import { useProjectStore } from './projectStore';
import { toast } from './toastStore';

const store = () => useProjectStore.getState();
const bridge = async <T>(f: (a: NonNullable<typeof window.msApi>) => Promise<Result<T>>): Promise<Result<T>> => {
  if (!window.msApi) return { ok: false, error: appError('E_UNAVAILABLE', { message: 'The desktop bridge is not available.' }) };
  try {
    return await f(window.msApi);
  } catch {
    return { ok: false, error: appError('E_INTERNAL') };
  }
};
const choose = (purpose: 'characterExport' | 'characterImport'): Promise<Result<Grant | null>> => bridge((a) => a.dialogs.chooseFolder({ purpose }));

/** Asks for a location and saves the character there. 'cancelled' when no folder was chosen; otherwise the error, or null. */
export async function exportCharacterPackage(characterId: string, note: string): Promise<AppError | 'cancelled' | null> {
  const folder = await choose('characterExport');
  if (!folder.ok) return folder.error;
  if (!folder.value) return 'cancelled';
  // Read after the folder dialog, so that the character is the one shown now.
  const { projectId, doc } = store();
  const character = doc?.entities.characters[characterId];
  if (!projectId || !character) return appError('E_NOT_FOUND');
  const grant = folder.value;
  const text = note.trim();
  const images = Object.fromEntries(characterImageIds(character).flatMap((id) => (doc!.entities.assets[id] ? [[id, doc!.entities.assets[id].sha256]] : [])));
  const r = await bridge((a) => a.characters.exportPackage({ projectId, folder: grant, character, images, ...(text ? { note: text } : {}) }));
  if (!r.ok) return r.error;
  toast({ tone: 'success', title: `Saved ${r.value.folderName}`, detail: 'To share the character, share the whole folder.' });
  return null;
}

/** Asks for a character folder and adds it to the project as one undo step. Returns the new character's ID, or null. */
export async function importCharacterPackage(): Promise<string | null> {
  const { projectId } = store();
  if (!projectId) return null;
  const failed = (e: AppError) => {
    toast({ tone: 'error', title: 'The character was not imported', detail: e.message });
    return null;
  };
  const folder = await choose('characterImport');
  if (!folder.ok) return failed(folder.error);
  if (!folder.value) return null;
  const grant = folder.value;
  const r = await bridge((a) => a.characters.importPackage({ projectId, folder: grant }));
  if (!r.ok) return failed(r.error);
  if (store().projectId !== projectId) return null; // another project is open now; main removes unused files at close
  const { character, assets, note } = r.value;
  store().apply(`Import “${character.name}”`, addImportedCharacter({ character, assets }));
  const added = store().doc?.entities.characters[character.id];
  if (!added) return null;
  store().setAvailability(Object.fromEntries(assets.map((a) => [a.id, 'ok' as const])));
  commandToast({ tone: 'success', title: `“${added.name}” imported` });
  // The project has no place for the note, so it is shown once, here.
  if (note) void ask({ title: `About “${added.name}”`, body: `Its maker wrote: “${note}” This note stays in the character’s folder; the project does not keep it.`, buttons: [{ label: 'OK', value: 'ok', variant: 'primary' }] });
  return character.id;
}
