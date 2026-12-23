import type { Draft } from 'immer';
import type { ImportedCharacter, ProjectDocument } from '../schema';
import { uniqueCharacterName } from './characters';

/** Adds an imported character and its images together, as one undo step (CHAR-13 AC5). A taken name gets a number. */
export const addImportedCharacter =
  ({ character, assets }: Pick<ImportedCharacter, 'character' | 'assets'>) =>
  (d: Draft<ProjectDocument>): void => {
    if (d.entities.characters[character.id]) return;
    for (const a of assets) d.entities.assets[a.id] = { ...a } as Draft<ProjectDocument>['entities']['assets'][string];
    const name = uniqueCharacterName(d as ProjectDocument, character.name);
    d.entities.characters[character.id] = { ...character, name } as Draft<ProjectDocument>['entities']['characters'][string];
  };
