import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Button, Dialog, IconButton, StatusIndicator, Tabs } from '../../src/renderer/ui';

describe('Button', () => {
  it('runs onClick when enabled', () => {
    const f = vi.fn();
    render(<Button onClick={f}>Go</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(f).toHaveBeenCalledOnce();
  });
  it('with a disabled reason: stays focusable, is aria-disabled, explains why, and does nothing', () => {
    const f = vi.fn();
    render(
      <Button onClick={f} disabledReason="Comes later.">
        New
      </Button>,
    );
    const b = screen.getByRole('button', { name: 'New' });
    expect(b.getAttribute('aria-disabled')).toBe('true');
    expect(b.hasAttribute('disabled')).toBe(false);
    expect(document.getElementById(b.getAttribute('aria-describedby')!)?.textContent).toBe('Comes later.');
    fireEvent.click(b);
    expect(f).not.toHaveBeenCalled();
  });
  it('only uses the three control sizes', () => {
    render(
      <>
        <Button size="sm">a</Button>
        <Button size="md">b</Button>
        <Button size="lg">c</Button>
      </>,
    );
    expect(screen.getAllByRole('button').map((b) => b.className.match(/\bh-(\d+)\b/)?.[1])).toEqual(['26', '28', '32']);
  });
});

describe('IconButton', () => {
  it('has an accessible name and a tooltip', () => {
    render(<IconButton icon="close" label="Close" />);
    const b = screen.getByRole('button', { name: 'Close' });
    expect(document.getElementById(b.getAttribute('aria-describedby')!)?.getAttribute('role')).toBe('tooltip');
  });
});

describe('StatusIndicator', () => {
  it('shows text with an icon, not colour alone', () => {
    const { container } = render(<StatusIndicator status="error">Failed</StatusIndicator>);
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

function TabsHarness() {
  const [v, setV] = useState('a');
  return (
    <Tabs
      label="T"
      value={v}
      onChange={setV}
      items={[
        { id: 'a', label: 'A', panel: 'pa' },
        { id: 'b', label: 'B', panel: 'pb' },
        { id: 'c', label: 'C', panel: 'pc' },
      ]}
    />
  );
}

describe('Tabs (REQ-12 AC5)', () => {
  it('moves with arrows (wrapping), Home and End, with a roving tabindex', () => {
    render(<TabsHarness />);
    const tab = (n: string) => screen.getByRole('tab', { name: n });
    const selected = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')!.textContent;
    tab('A').focus();
    fireEvent.keyDown(tab('A'), { key: 'ArrowRight' });
    expect(selected()).toBe('B');
    expect(document.activeElement).toBe(tab('B'));
    fireEvent.keyDown(tab('B'), { key: 'End' });
    expect(selected()).toBe('C');
    fireEvent.keyDown(tab('C'), { key: 'ArrowRight' });
    expect(selected()).toBe('A');
    fireEvent.keyDown(tab('A'), { key: 'ArrowLeft' });
    expect(selected()).toBe('C');
    fireEvent.keyDown(tab('C'), { key: 'Home' });
    expect(selected()).toBe('A');
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    expect(screen.getByRole('tabpanel').textContent).toBe('pa');
  });
});

function DialogHarness({ dirty = false }: { dirty?: boolean }) {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {asked ? <p>asked</p> : null}
      <Dialog
        open={open}
        title="D"
        onRequestClose={() => {
          if (dirty) {
            setAsked(true);
            return false;
          }
          setOpen(false);
        }}
        footer={<button type="button">Last</button>}
      >
        <input aria-label="field" />
      </Dialog>
    </>
  );
}

describe('Dialog (REQ-12 AC2)', () => {
  it('moves focus in, cycles Tab inside, closes on Esc, and returns focus to the opener', () => {
    render(<DialogHarness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = document.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
  it('asks instead of closing when there are unsaved edits', () => {
    render(<DialogHarness dirty />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    fireEvent(document.querySelector('dialog')!, new Event('cancel', { cancelable: true }));
    expect(document.querySelector('dialog')!.hasAttribute('open')).toBe(true);
    expect(screen.getByText('asked')).toBeTruthy();
  });
});
