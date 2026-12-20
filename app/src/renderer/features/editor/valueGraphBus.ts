// A small channel from the toolbar and the global `+` and `−` keys to the value graph (DEV-188). The graph owns its
// view; these commands ask it to zoom or fit. With no graph showing, nobody listens and a command does nothing.
export type GraphCommand = { type: 'zoom'; factor: number } | { type: 'fit' } | { type: 'fitKey' };

const listeners = new Set<(c: GraphCommand) => void>();

export const graphBus = {
  send: (c: GraphCommand): void => listeners.forEach((l) => l(c)),
  listen: (l: (c: GraphCommand) => void): (() => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
