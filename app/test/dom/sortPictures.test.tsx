// ASSET-06 (DEV-241) on screen: "Sort into a character" from the Library, "Edit…" on the Expressions tab, and the
// Library's filters. The rules behind the sort are in test/unit/sortPictures.test.ts.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { addPart, addSwapSet, createCharacter, type SwapVariant } from '../../src/shared/commands';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T10:00:00.000Z';
const picture = (id: string, width = 200, height = 400): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png',
  image: { width, height, hasAlpha: true }, origin: { kind: 'import' }, importedAt: NOW,
});
const store = () => useProjectStore.getState();
const doc = () => store().doc!;
const alex = () => doc().entities.characters.alex!;
const toasts = () => useToastStore.getState().toasts;
const valid = () => {
  const r = validateProject(doc());
  expect(r.ok ? [] : r.problems).toEqual([]);
};

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  useToastStore.getState().clear();
});

/** Alex has a body and a head; with `face`, also two expressions. */
function open(path: string, names: string[], { cast = true, face = false }: { cast?: boolean; face?: boolean } = {}, edit?: (d: ProjectDocument) => void) {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of [picture('torso'), picture('skull', 100, 100), ...names.map((n) => picture(n))]) document.entities.assets[a.id] = a;
  if (cast) {
    createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: document.entities.assets.torso!, speakerColor: '#9DB8FF', rootPartId: 'body' })(document as never);
    addPart('alex', { id: 'head', name: 'Head', asset: document.entities.assets.skull!, parentId: 'body' })(document as never);
  }
  if (face) {
    const variants: SwapVariant[] = [
      { id: 'v1', name: 'Happy', assetId: names[0]!, expression: 'happy' },
      { id: 'v2', name: 'Sad', assetId: names[1]!, expression: 'sad' },
    ];
    addSwapSet('alex', { set: { id: 'faces', slot: 'expression', name: 'Expressions' }, variants, part: { id: 'face', name: 'Face', parentId: 'head' } }, document.entities.assets)(document as never);
  }
  edit?.(document);
  store().load({ projectId: 'p1', displayName: 'T', session: 'abcdefabcdefabcd', document, revision: 0, availability: {} });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const tick = (...names: string[]) => names.forEach((n) => fireEvent.click(screen.getByRole('checkbox', { name: `Select ${n}.png` })));
const ticked = () => screen.queryAllByRole<HTMLInputElement>('checkbox', { name: /^Select / }).filter((b) => b.checked).map((b) => b.getAttribute('aria-label')!.replace(/^Select |\..*$/g, ''));
/** A real click also moves the focus, which goes back to this button when the window closes. */
const sort = () => {
  const b = screen.getByRole('button', { name: 'Sort into a character…' });
  act(() => b.focus());
  fireEvent.click(b);
};
const dialog = () => screen.getByRole('dialog', { name: /^Sort \d+ pictures? into a character$/ });
const inDialog = () => within(dialog());
const use = (n: string) => inDialog().getByRole<HTMLSelectElement>('combobox', { name: `Use of ${n}.png` });
const label = (n: string) => inDialog().getByLabelText<HTMLInputElement | HTMLSelectElement>(`Label of ${n}.png`);
const set = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const press = () => inDialog().getByRole('button', { name: /^Add / });
const reason = () => (press().getAttribute('aria-disabled') === 'true' ? 'off' : 'on');
const row = (n: string) => within(use(n).closest('li')!);

describe('Sort into a character', () => {
  it('suggests from the file names, marks it, and adds nothing until the button is pressed; then one Undo takes it all back', async () => {
    const router = open('/library', ['alex-happy', 'alex-scared', 'alex-walk', 'alex-mouth-o', 'IMG_2041']);
    tick('alex-happy', 'alex-scared', 'alex-walk', 'alex-mouth-o', 'IMG_2041');
    sort();
    expect(inDialog().getByRole<HTMLSelectElement>('combobox', { name: 'Character' }).value).toBe('alex');
    expect(document.activeElement).toBe(inDialog().getByRole('combobox', { name: 'Character' }));
    expect(['alex-happy', 'alex-scared', 'alex-walk', 'alex-mouth-o', 'IMG_2041'].map((n) => use(n).value)).toEqual(['expression', 'expression', 'pose', 'mouth', 'skip']);
    expect([label('alex-happy').value, label('alex-walk').value, label('alex-mouth-o').value]).toEqual(['Happy', 'Walk', 'O']);
    expect(inDialog().getByRole<HTMLInputElement>('textbox', { name: 'Name of the expression in alex-scared.png' }).value).toBe('Scared');
    expect(row('alex-happy').getByText('suggested')).toBeTruthy();
    expect(row('IMG_2041').queryByText('suggested')).toBeNull();
    expect(doc().entities.characters.alex!.rig!.swapSets).toEqual({});
    expect(store().past).toEqual([]);

    // A corrected suggestion is what is saved, and is no longer called one.
    set(label('alex-happy'), 'Wink');
    expect(row('alex-happy').queryByText('suggested')).toBeNull();
    expect(press().textContent).toBe('Add 4 pictures to Alex');
    fireEvent.click(press());
    valid();
    const names = Object.values(alex().rig!.swapSets).map((s) => [s.slot, s.variants.map((v) => v.name)]);
    expect(names).toEqual([['pose', ['torso', 'Walk']], ['expression', ['Wink', 'Scared']], ['mouth', ['O']]]);
    expect(store().past).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    // What was left out stays ticked, for another character.
    expect(ticked()).toEqual(['IMG_2041']);

    expect(toasts()).toMatchObject([{ tone: 'success', title: 'Added 4 pictures to Alex' }]);
    const note = within(screen.getByRole('region', { name: 'Notifications' }));
    expect(note.getAllByRole('button').map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual(['Undo', 'Open Alex', 'Dismiss']);
    fireEvent.click(note.getByRole('button', { name: 'Open Alex' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/alex/expressions'));
    act(() => void store().undo());
    expect(alex().rig!.swapSets).toEqual({});
  });

  it('Replace and Skip for a label that is in use; two of one label stop the step', () => {
    open('/library', ['h1', 's1', 'alex-happy', 'alex-smile'], { face: true });
    tick('alex-happy', 'alex-smile');
    sort();
    for (const n of ['alex-happy', 'alex-smile']) {
      expect(label(n).getAttribute('aria-invalid')).toBe('true');
      expect(document.getElementById(label(n).getAttribute('aria-describedby')!)!.textContent).toBe('Two pictures are Happy. Change one.');
    }
    expect(inDialog().getByRole('status').textContent).toBe('Two pictures are Happy. Change one.');
    expect(reason()).toBe('off');
    fireEvent.click(press());
    expect(store().past).toEqual([]);

    const taken = (n: string) => inDialog().getByRole<HTMLSelectElement>('combobox', { name: `Alex has “Happy” already: ${n}.png` });
    expect(taken('alex-smile').value).toBe('replace');
    set(taken('alex-smile'), 'skip');
    expect(press().textContent).toBe('Add 1 picture to Alex');
    fireEvent.click(press());
    expect(alex().rig!.swapSets.faces!.variants).toEqual([
      { id: 'v1', name: 'Happy', assetId: 'alex-happy', expression: 'happy' },
      { id: 'v2', name: 'Sad', assetId: 's1', expression: 'sad' },
    ]);
    expect(toasts()).toMatchObject([{ title: 'Added 1 picture to Alex', detail: '1 took the place of a picture Alex had.' }]);
    // Nothing was left on Skip in the list of uses, so the bar is empty and the focus is back on a card.
    expect(ticked()).toEqual([]);
    expect(document.activeElement?.closest('ul')?.getAttribute('aria-label')).toBe('Images');

    // The same picture under the same label is nothing to do.
    tick('alex-happy');
    sort();
    expect(row('alex-happy').getByText('Already there')).toBeTruthy();
    expect(reason()).toBe('off');
  });

  it('keeps the focus in the Library when the sorted pictures leave the “Not used” list', () => {
    open('/library', ['alex-happy', 'alex-sad']);
    fireEvent.click(screen.getByRole('button', { name: /^Not used/ }));
    tick('alex-happy');
    sort();
    fireEvent.click(press());
    expect(screen.queryByRole('checkbox', { name: 'Select alex-happy.png' })).toBeNull();
    expect(document.activeElement?.textContent).toContain('alex-sad.png');
    // The last one leaves an empty list, so the filter has the focus.
    tick('alex-sad');
    sort();
    fireEvent.click(press());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Not used/ }));
  });

  it('makes a new character, named after the files, and asks for a pose or a body part', () => {
    open('/library', ['kim-happy', 'kim-stand'], { cast: false });
    tick('kim-happy');
    sort();
    expect(inDialog().getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Kim');
    expect(inDialog().getByRole('status').textContent).toBe('A new character needs a picture that is a Pose or a Body part.');
    fireEvent.click(inDialog().getByRole('button', { name: 'Cancel' }));
    expect(ticked()).toEqual(['kim-happy']);
    tick('kim-stand');
    sort();
    set(inDialog().getByRole('textbox', { name: 'Name' }), 'Kim Sok');
    // The files still have the first name, which is not part of the label.
    expect([label('kim-stand').value, label('kim-happy').value]).toEqual(['Stand', 'Happy']);
    fireEvent.click(press());
    valid();
    const [kim] = Object.values(doc().entities.characters);
    expect(kim).toMatchObject({ name: 'Kim Sok', kind: 'cutout' });
    expect(Object.values(kim!.rig!.swapSets).map((s) => s.variants.map((v) => v.name))).toEqual([['Stand'], ['Happy']]);
    expect(store().past).toHaveLength(1);
  });

  it('leaves the pictures of another character on Skip, and follows the character that is chosen', () => {
    open('/library', ['alex-sad', 'bo-happy', 'alex-run'], {}, (d) => {
      createCharacter({ id: 'bo', name: 'Bo', kind: 'static', asset: d.entities.assets.torso!, speakerColor: '#36CFC0', rootPartId: 'x' })(d as never);
    });
    tick('alex-sad', 'bo-happy', 'alex-run');
    sort();
    expect(use('bo-happy').value).toBe('skip');
    expect(row('bo-happy').getByText('Named after Bo')).toBeTruthy();
    set(inDialog().getByRole('combobox', { name: 'Character' }), 'bo');
    expect([use('alex-sad').value, use('bo-happy').value]).toEqual(['skip', 'expression']);
    expect(inDialog().getByText('Bo becomes a cut-out character, so that faces and poses can change.')).toBeTruthy();
    expect(press().textContent).toBe('Add 1 picture to Bo');
  });

  it('asks which part a face hangs from when no part is a head, and what a new set takes over', () => {
    open('/library', ['alex-sad', 'alex-run'], {}, (d) => void (d.entities.characters.alex!.rig!.parts.head!.name = 'Hat'));
    tick('alex-sad', 'alex-run');
    sort();
    expect(inDialog().getByRole('status').textContent).toBe('Choose the part the face hangs from.');
    expect(inDialog().getByRole<HTMLSelectElement>('combobox', { name: 'Poses take over' }).value).toBe('body');
    set(inDialog().getByRole('combobox', { name: 'New faces hang from' }), 'head');
    expect(reason()).toBe('on');
    fireEvent.click(press());
    expect(Object.values(alex().rig!.parts).map((p) => [p.name, p.parentId])).toEqual([['Body', undefined], ['Hat', 'body'], ['Face', 'head']]);
  });

  it('shows the picture that is clicked on the character, and moves between the pictures with the arrow keys', () => {
    open('/library', ['alex-happy', 'alex-sad']);
    tick('alex-happy', 'alex-sad');
    sort();
    const drawn = () => [...inDialog().getByRole('group', { name: 'Alex preview' }).querySelectorAll('img')].map((i) => decodeURIComponent(i.getAttribute('src')!.split('/').pop()!));
    expect(drawn()).toEqual(['torso', 'skull', 'alex-happy']);
    const first = inDialog().getByRole('button', { name: 'alex-happy.png' });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(inDialog().getByRole('button', { name: 'alex-sad.png' }));
    expect(drawn()).toEqual(['torso', 'skull', 'alex-sad']);
    expect(inDialog().getByText('Alex · Sad')).toBeTruthy();
    // In a list the arrow keys keep their own meaning.
    expect(fireEvent.keyDown(use('alex-happy'), { key: 'ArrowDown' })).toBe(true);
  });

  it('Other… asks for a name at once, and a new use asks for its label', () => {
    open('/library', ['alex-happy']);
    tick('alex-happy');
    sort();
    set(label('alex-happy'), 'other');
    const own = inDialog().getByRole<HTMLInputElement>('textbox', { name: 'Name of the expression in alex-happy.png' });
    expect(document.activeElement).toBe(own);
    expect(inDialog().getByRole('status').textContent).toBe('It needs a label.');
    set(own, 'Laughing');
    expect(reason()).toBe('on');
    set(use('alex-happy'), 'mouth');
    expect(label('alex-happy').value).toBe('');
    expect(reason()).toBe('off');
    set(label('alex-happy'), 'Rest');
    expect(reason()).toBe('on');
    // A body part's name is offered from the file name.
    set(use('alex-happy'), 'part');
    expect(label('alex-happy').value).toBe('Happy');
  });

  it('Esc asks first when there are choices to lose', async () => {
    open('/library', ['alex-happy']);
    tick('alex-happy');
    sort();
    set(label('alex-happy'), 'Sad');
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    const ask = await screen.findByRole('dialog', { name: 'Leave Sort into a character?' });
    await act(async () => fireEvent.click(within(ask).getByRole('button', { name: /Stay|Keep/ })));
    expect(label('alex-happy').value).toBe('Sad');
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    await act(async () => fireEvent.click(within(await screen.findByRole('dialog', { name: 'Leave Sort into a character?' })).getByRole('button', { name: /Leave/ })));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Sort/ })).toBeNull());
    expect(store().past).toEqual([]);
  });
});

describe('the Library’s filters', () => {
  it('count and list the pictures by use, with the arrow keys, and say when there are none', () => {
    open('/library', ['spare', 'sky']);
    const nav = within(screen.getByRole('navigation', { name: 'Asset categories' }));
    const counts = () => nav.getAllByRole('button').map((b) => b.textContent);
    expect(counts()).toEqual(['All images 4', 'Backgrounds 0', 'Characters 2', 'Objects 0', 'Not used 2', 'All audio 0']);
    act(() =>
      void store().apply('Sky', (d) => {
        d.entities.layers.bg = { id: 'bg', name: 'Sky', kind: 'background', visible: true, locked: false, assetId: 'sky', base: {}, anim: {}, blendMode: 'normal' };
        d.order.visualRoot.push('bg');
      }),
    );
    expect(counts()).toEqual(['All images 4', 'Backgrounds 1', 'Characters 2', 'Objects 0', 'Not used 1', 'All audio 0']);
    const all = nav.getByRole('button', { name: /^All images/ });
    act(() => all.focus());
    fireEvent.keyDown(all, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(nav.getByRole('button', { name: /^Backgrounds/ }));
    expect(within(screen.getByRole('list', { name: 'Backgrounds' })).getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: 'Select sky.png' })).toBeTruthy();
    fireEvent.click(nav.getByRole('button', { name: /^Objects/ }));
    expect(screen.getByText('No image is used as an object yet.')).toBeTruthy();
    fireEvent.click(nav.getByRole('button', { name: /^Not used/ }));
    expect(screen.getByRole('checkbox', { name: 'Select spare.png' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Select sky.png' })).toBeNull();
    fireEvent.click(nav.getByRole('button', { name: /^All audio/ }));
    expect(nav.getByRole('button', { name: /^All audio/ }).getAttribute('aria-current')).toBe('page');
  });
});

describe('Edit… on the Expressions tab', () => {
  const edit = (name: string) => fireEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
  const box = () => within(screen.getByRole('dialog', { name: /^Edit / }));
  const faces = () => alex().rig!.swapSets.faces!.variants;

  it('corrects the label, the name and the image in one step, and the picture keeps its ID', async () => {
    open('/characters/alex/expressions', ['h1', 's1', 'other'], { face: true });
    edit('Happy');
    set(box().getByRole('combobox', { name: 'Label' }), 'wink');
    expect(box().getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Wink');
    fireEvent.click(box().getByRole('button', { name: 'Change the image' }));
    const picker = within(screen.getByRole('dialog', { name: 'Image for Happy' }));
    fireEvent.click(picker.getByRole('button', { name: /skull\.png/ }));
    fireEvent.click(picker.getByRole('button', { name: 'Use image' }));
    expect(box().getByText(/This image is 100×100 and the one before is 200×400/)).toBeTruthy();
    fireEvent.click(box().getByRole('button', { name: 'Save' }));
    valid();
    expect(faces()[0]).toEqual({ id: 'v1', name: 'Wink', assetId: 'skull', expression: 'wink' });
    expect(store().past).toHaveLength(1);
    expect(toasts()).toMatchObject([{ title: 'Saved “Wink”' }]);
    expect(screen.queryByRole('dialog', { name: /^Edit / })).toBeNull();
  });

  it('refuses a label that another picture has, and an empty name', () => {
    open('/characters/alex/expressions', ['h1', 's1'], { face: true });
    edit('Sad');
    set(box().getByRole('combobox', { name: 'Label' }), 'happy');
    expect(box().getByRole('status').textContent).toBe('Another picture is already Happy.');
    fireEvent.click(box().getByRole('button', { name: 'Save' }));
    expect(store().past).toEqual([]);
    // Other… takes the label off and keeps the name the user gives.
    set(box().getByRole('combobox', { name: 'Label' }), '');
    set(box().getByRole('textbox', { name: 'Name' }), '  ');
    expect(box().getByRole('status').textContent).toBe('Type a name.');
    set(box().getByRole('textbox', { name: 'Name' }), 'Crying');
    fireEvent.click(box().getByRole('button', { name: 'Save' }));
    expect(faces()[1]).toEqual({ id: 'v2', name: 'Crying', assetId: 's1' });

    // Its name was its label, so a label takes its place; a name typed here stays.
    edit('Crying');
    set(box().getByRole('combobox', { name: 'Label' }), 'wink');
    expect(box().getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Wink');
    set(box().getByRole('textbox', { name: 'Name' }), 'One eye');
    set(box().getByRole('combobox', { name: 'Label' }), 'sad');
    expect(box().getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('One eye');
    // A name that another picture has is refused like a label.
    set(box().getByRole('textbox', { name: 'Name' }), 'happy');
    expect(box().getByRole('status').textContent).toBe('Another picture is already happy.');
    set(box().getByRole('textbox', { name: 'Name' }), 'Tears');
    fireEvent.click(box().getByRole('button', { name: 'Save' }));
    expect(faces()[1]).toEqual({ id: 'v2', name: 'Tears', assetId: 's1', expression: 'sad' });
  });
});
