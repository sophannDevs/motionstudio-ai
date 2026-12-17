// DEV-055 (REQ-12, SYS-01): ProgressBar and Select from the tokens (COMPONENT_INVENTORY §15, §29).
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { ProgressBar, Select } from '../../src/renderer/ui';

describe('ProgressBar', () => {
  it('a known value is announced as a percentage, clamped to 0–100', () => {
    render(
      <>
        <ProgressBar label="Export progress" value={0.426} />
        <ProgressBar label="Over" value={1.7} />
        <ProgressBar label="Under" value={-1} valueText="Waiting" />
      </>,
    );
    const bar = screen.getByRole('progressbar', { name: 'Export progress' });
    expect([bar.getAttribute('aria-valuemin'), bar.getAttribute('aria-valuemax'), bar.getAttribute('aria-valuenow')]).toEqual(['0', '100', '43']);
    expect(bar.getAttribute('aria-valuetext')).toBe('43%');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('43%');
    expect(screen.getByRole('progressbar', { name: 'Over' }).getAttribute('aria-valuenow')).toBe('100');
    const under = screen.getByRole('progressbar', { name: 'Under' });
    expect(under.getAttribute('aria-valuenow')).toBe('0');
    expect(under.getAttribute('aria-valuetext')).toBe('Waiting');
  });

  it('an unknown value is indeterminate: no aria-valuenow, busy, and a sweeping teal bar', () => {
    render(<ProgressBar label="Loading" />);
    const bar = screen.getByRole('progressbar', { name: 'Loading' });
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar.getAttribute('aria-busy')).toBe('true');
    expect(bar.dataset.state).toBe('indeterminate');
    expect(bar.firstElementChild?.className).toMatch(/\bms-indeterminate\b/);
    expect(bar.firstElementChild?.className).toMatch(/\bbg-teal\b/);
  });

  it('uses token classes only (reduced motion: test/unit/progressMotion.test.ts)', () => {
    render(<ProgressBar label="A" value={0.5} size={4} />);
    const bar = screen.getByRole('progressbar', { name: 'A' });
    expect(bar.className).toMatch(/\bh-4\b/);
    expect(bar.className).toMatch(/\bbg-app\b/);
    expect(bar.firstElementChild?.className).toMatch(/\bbg-accent-ui\b/);
  });
});

const FPS = [
  { value: 24, label: '24 fps' },
  { value: 30, label: '30 fps' },
  { value: 60, label: '60 fps', disabled: true },
] as const;

function Fps({ onPick, reason }: { onPick?: (v: number) => void; reason?: string }) {
  const [v, setV] = useState<number>(24);
  return (
    <label>
      Frame rate
      <Select
        value={v}
        options={FPS}
        onChange={(n) => {
          setV(n);
          onPick?.(n);
        }}
        {...(reason ? { disabledReason: reason } : {})}
      />
    </label>
  );
}

describe('Select', () => {
  it('is a native combobox, labelled, 28 px; the DOM value is the value, and onChange keeps its type', () => {
    const pick = vi.fn();
    render(<Fps onPick={pick} />);
    const sel = screen.getByRole('combobox', { name: 'Frame rate' }) as HTMLSelectElement;
    expect(sel.tagName).toBe('SELECT');
    expect(sel.className).toMatch(/\bh-28\b/);
    expect(screen.getByRole('option', { name: '24 fps' })).toHaveProperty('selected', true);
    expect(sel.value).toBe('24');
    fireEvent.change(sel, { target: { value: '30' } });
    expect(pick).toHaveBeenCalledWith(30);
    expect(typeof pick.mock.calls[0]![0]).toBe('number');
    expect(screen.getByRole('option', { name: '30 fps' })).toHaveProperty('selected', true);
  });

  it('a disabled option cannot be chosen', () => {
    const pick = vi.fn();
    render(<Fps onPick={pick} />);
    expect(screen.getByRole('option', { name: '60 fps' })).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '60' } });
    expect(pick).not.toHaveBeenCalled();
  });

  it('with a disabled reason: stays focusable, is aria-disabled, explains why, and cannot change', () => {
    const pick = vi.fn();
    render(<Fps onPick={pick} reason="Set by the template." />);
    const sel = screen.getByRole('combobox', { name: 'Frame rate' });
    expect(sel.getAttribute('aria-disabled')).toBe('true');
    expect(sel.hasAttribute('disabled')).toBe(false);
    expect(document.getElementById(sel.getAttribute('aria-describedby')!)?.textContent).toBe('Set by the template.');
    sel.focus();
    expect(document.activeElement).toBe(sel);
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    sel.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    sel.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    fireEvent.change(sel, { target: { value: '30' } });
    expect(pick).not.toHaveBeenCalled();
  });

  it('a value not in the options shows no option as chosen instead of the first one', () => {
    render(<Select aria-label="Font" value="Gone" options={[{ value: 'Inter', label: 'Inter' }]} onChange={() => {}} />);
    expect((screen.getByRole('combobox', { name: 'Font' }) as HTMLSelectElement).value).toBe('');
  });
});
