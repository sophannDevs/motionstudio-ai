import type { KeyboardEvent } from 'react';

/**
 * The arrow keys, Home and End move between the buttons of a list, which is one Tab stop. With `choose` they also press
 * the button they reach, as in the tabs; without it the user presses it (the Asset Library, where Space ticks a card).
 */
export function moveInList(e: KeyboardEvent<HTMLElement>, choose = true): void {
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  const all = [...e.currentTarget.querySelectorAll('button')];
  // Another control on a card, such as its tick box, counts as the card.
  const at = all.findIndex((b) => b === e.target || b.closest('li')?.contains(e.target as Node));
  const top = (b: HTMLElement) => b.getBoundingClientRect().top;
  // Buttons that start at the same height are one row.
  const row = all.filter((b) => top(b) === top(all[0]!)).length;
  const next = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + row, ArrowUp: at - row, Home: 0, End: all.length - 1 }[e.key];
  if (at < 0 || next === undefined) return;
  e.preventDefault();
  all[next]?.focus();
  if (choose) all[next]?.click();
}
