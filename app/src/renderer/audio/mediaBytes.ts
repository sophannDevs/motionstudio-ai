// The one place in the renderer that reads bytes with fetch: an asset of the open project through the app's own
// ms-media: protocol, so Web Audio can decode it. The URL is built here and is never taken from a caller. CSP
// allows connect-src only to 'self' and ms-media:, and the main process's request filter refuses other origins;
// test/unit/network.test.ts allows fetch in this file only, and only for an ms-media: URL.
export async function readAssetBytes(session: string, assetId: string): Promise<ArrayBuffer> {
  const r = await fetch(`ms-media://${encodeURIComponent(session)}/asset/${encodeURIComponent(assetId)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.arrayBuffer();
}
