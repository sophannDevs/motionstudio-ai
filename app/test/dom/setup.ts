import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom may not implement modal dialogs; a minimal stand-in keeps the open attribute in step.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
}
afterEach(() => cleanup());
