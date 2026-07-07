import './style.css';
import { readManifest } from './c2pa';
import { analyze } from './analysis';
import { renderError, renderLoading, renderResult } from './ui';

const dropzone = document.querySelector<HTMLElement>('#dropzone');
const fileInput = document.querySelector<HTMLInputElement>('#file-input');
const results = document.querySelector<HTMLElement>('#results');

if (!dropzone || !fileInput || !results) {
  throw new Error('Required DOM elements are missing.');
}

const ACCEPTED_TYPES = /^image\//;
let currentPreviewUrl: string | null = null;

function revokePreview(): void {
  if (currentPreviewUrl) {
    URL.revokeObjectURL(currentPreviewUrl);
    currentPreviewUrl = null;
  }
}

async function handleFile(file: File): Promise<void> {
  if (!ACCEPTED_TYPES.test(file.type)) {
    renderError(results!, 'Please choose an image file (JPEG, PNG, WebP, AVIF, TIFF or GIF).');
    return;
  }

  revokePreview();
  currentPreviewUrl = URL.createObjectURL(file);
  renderLoading(results!, file.name);

  try {
    const manifestStore = await readManifest(file);
    const analysis = analyze(manifestStore);
    renderResult(results!, {
      file,
      previewUrl: currentPreviewUrl,
      analysis,
      store: manifestStore,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    renderError(results!, `Could not analyze this file: ${message}`);
  }
}

// --- Drag & drop wiring -------------------------------------------------

function setDragActive(active: boolean): void {
  dropzone!.classList.toggle('dropzone--active', active);
}

['dragenter', 'dragover'].forEach((type) => {
  dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    setDragActive(true);
  });
});

['dragleave', 'dragend'].forEach((type) => {
  dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    setDragActive(false);
  });
});

dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  setDragActive(false);
  const file = event.dataTransfer?.files?.[0];
  if (file) void handleFile(file);
});

// --- Click / keyboard to browse ----------------------------------------

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) void handleFile(file);
  fileInput.value = '';
});

// Avoid the browser opening a dropped file when it misses the dropzone.
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());
window.addEventListener('beforeunload', revokePreview);

// Reveal the app now that style.css has been applied (avoids FOUC).
requestAnimationFrame(() => {
  document.documentElement.classList.add('styles-ready');
});
