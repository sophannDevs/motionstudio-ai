// Vite returns the emitted file's URL for "?url" imports.
declare module "*?url" { const url: string; export default url; }
