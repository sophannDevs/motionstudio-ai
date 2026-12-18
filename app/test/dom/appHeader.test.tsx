// One AppHeader (REQ-12 AC5) at the approved heights (DEV-064): the standard header is 47 px, the editor's 40 px,
// and Home has a page toolbar instead of a header (design/docs/DESIGN_SYSTEM.md §6.1, §13 item 7).
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppHeader, PageToolbar } from '../../src/renderer/shell/AppHeader';

// The renderer source as text, read by Vite at test time (no Node APIs in the dom project).
const SOURCES = import.meta.glob<string>('../../src/renderer/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const PREFIX = '../../src/renderer/';
const source = (rel: string) => SOURCES[PREFIX + rel]!;

describe('AppHeader (REQ-12 AC5, DEV-064)', () => {
  it('is 47 px with 18 px padding by default, and 40 px as the editor variant', () => {
    const { unmount } = render(<MemoryRouter><AppHeader title="Library" /></MemoryRouter>);
    const standard = screen.getByRole('banner');
    expect(standard.dataset.variant).toBe('standard');
    expect(standard.className).toMatch(/\bh-47\b/);
    expect(standard.className).toMatch(/\bpx-18\b/);
    unmount();
    render(<MemoryRouter><AppHeader title="Editor" variant="editor" /></MemoryRouter>);
    const editor = screen.getByRole('banner');
    expect(editor.dataset.variant).toBe('editor');
    expect(editor.className).toMatch(/\bh-40\b/);
  });

  it('shows the logo link to Home only when homeLink is set', () => {
    const { unmount } = render(<MemoryRouter><AppHeader title="Settings" /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: 'MotionStudio AI, go to Home' })).toBeNull();
    unmount();
    render(<MemoryRouter><AppHeader title="Preview" homeLink /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'MotionStudio AI, go to Home' }).getAttribute('href')).toBe('/home');
  });

  it('is the only header marked AppHeader in the renderer source', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(20);
    const own = Object.entries(SOURCES).filter(([, text]) => /data-component="AppHeader"/.test(text));
    expect(own.map(([path]) => path.slice(PREFIX.length))).toEqual(['shell/AppHeader.tsx']);
  });

  it('is used by the editor (40 px variant with the logo) and Preview (standard, with the logo)', () => {
    expect(source('features/editor/EditorScreen.tsx')).toMatch(/<AppHeader\s+title="Editor" variant="editor"\s+homeLink/);
    expect(source('features/preview/PreviewScreen.tsx')).toMatch(/<AppHeader\s+title="Preview"\s+homeLink/);
  });
});

describe('Home page toolbar (DEV-064)', () => {
  it('is about 58 px and is not an AppHeader', () => {
    render(<PageToolbar title="My Projects" />);
    const bar = screen.getByRole('banner');
    expect(bar.dataset.component).toBe('PageToolbar');
    expect(bar.className).toMatch(/\bh-58\b/);
    expect(source('features/home/HomeScreen.tsx')).not.toMatch(/<AppHeader\b/);
  });
});
