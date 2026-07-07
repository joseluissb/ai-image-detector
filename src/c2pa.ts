import { createC2pa, type C2paSdk } from '@contentauth/c2pa-web';
import wasmSrc from '@contentauth/c2pa-web/resources/c2pa.wasm?url';
import type { ManifestStore } from '@contentauth/c2pa-types';

let sdkPromise: Promise<C2paSdk> | null = null;

/**
 * Lazily creates and caches a single C2PA SDK instance. Initialising the WASM
 * runtime and worker is expensive, so we do it once and reuse it for every file.
 */
function getSdk(): Promise<C2paSdk> {
  if (!sdkPromise) {
    sdkPromise = createC2pa({ wasmSrc });
  }
  return sdkPromise;
}

/**
 * Reads the C2PA manifest store from a file entirely in the browser.
 * Returns `null` when the asset carries no Content Credentials.
 */
export async function readManifest(file: File): Promise<ManifestStore | null> {
  const sdk = await getSdk();
  const reader = await sdk.reader.fromBlob(file.type, file);

  // `fromBlob` resolves to null when the asset has no C2PA metadata.
  if (!reader) {
    return null;
  }

  try {
    return await reader.manifestStore();
  } finally {
    // Free the underlying WASM memory to avoid leaks across many reads.
    await reader.free();
  }
}
