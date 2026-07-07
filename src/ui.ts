import type { AnalysisResult, Verdict } from './analysis';
import type {
  Manifest,
  ManifestStore,
  ValidationStatus,
} from '@contentauth/c2pa-types';

const VERDICT_META: Record<
  Verdict,
  { label: string; badge: string; description: string }
> = {
  ai: {
    label: 'AI-generated',
    badge: 'badge--ai',
    description: 'The Content Credentials indicate this image was made or edited with generative AI.',
  },
  'not-ai': {
    label: 'Not AI-generated',
    badge: 'badge--ok',
    description: 'The Content Credentials point to a real-world capture with no AI generation.',
  },
  unknown: {
    label: 'Inconclusive',
    badge: 'badge--warn',
    description: 'Content Credentials are present but do not clearly state whether AI was used.',
  },
  'no-credentials': {
    label: 'No Content Credentials',
    badge: 'badge--muted',
    description: 'This image carries no C2PA data, so its origin cannot be verified.',
  },
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function keyValueRow(key: string, value: string): HTMLDivElement {
  const row = el('div', 'kv');
  row.append(el('span', 'kv__key', key), el('span', 'kv__value', value));
  return row;
}

function formatTime(time?: string | null): string | undefined {
  if (!time) return undefined;
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? time : date.toLocaleString();
}

function renderValidationStatus(statuses: ValidationStatus[]): HTMLElement {
  const wrap = el('div', 'validation');
  for (const status of statuses) {
    const item = el('div', 'validation__item');
    item.append(
      el('code', 'validation__code', status.code ?? 'unknown'),
      el('span', 'validation__text', status.explanation ?? status.url ?? ''),
    );
    wrap.append(item);
  }
  return wrap;
}

function renderManifest(manifest: Manifest, isActive: boolean): HTMLElement {
  const card = el('details', 'manifest');
  if (isActive) card.open = true;

  const summary = el('summary', 'manifest__summary');
  summary.append(
    el('span', 'manifest__title', manifest.title ?? manifest.label ?? 'Manifest'),
  );
  if (isActive) summary.append(el('span', 'chip chip--active', 'active'));
  card.append(summary);

  const body = el('div', 'manifest__body');

  const generator =
    manifest.claim_generator_info?.map((g) => [g.name, g.version].filter(Boolean).join(' ')).join(', ') ||
    manifest.claim_generator;
  if (generator) body.append(keyValueRow('Produced with', generator));
  if (manifest.format) body.append(keyValueRow('Format', manifest.format));

  const sig = manifest.signature_info;
  if (sig?.issuer || sig?.common_name) {
    body.append(keyValueRow('Signed by', sig.issuer ?? sig.common_name ?? ''));
  }
  const signedTime = formatTime(sig?.time);
  if (signedTime) body.append(keyValueRow('Signed at', signedTime));

  // Assertions.
  const assertions = manifest.assertions ?? [];
  if (assertions.length > 0) {
    body.append(el('h4', 'manifest__heading', `Assertions (${assertions.length})`));
    const list = el('ul', 'assertions');
    for (const assertion of assertions) {
      const li = el('li', 'assertions__item');
      li.append(el('code', 'assertions__label', assertion.label ?? 'assertion'));
      list.append(li);
    }
    body.append(list);
  }

  // Ingredients.
  const ingredients = manifest.ingredients ?? [];
  if (ingredients.length > 0) {
    body.append(el('h4', 'manifest__heading', `Ingredients (${ingredients.length})`));
    const list = el('ul', 'assertions');
    for (const ingredient of ingredients) {
      const li = el('li', 'assertions__item');
      const rel = ingredient.relationship ? ` · ${ingredient.relationship}` : '';
      li.append(
        el('span', undefined, `${ingredient.title ?? 'Untitled'}${rel}`),
      );
      list.append(li);
    }
    body.append(list);
  }

  card.append(body);
  return card;
}

export interface RenderInput {
  file: File;
  previewUrl: string;
  analysis: AnalysisResult;
  store: ManifestStore | null;
}

export function renderResult(container: HTMLElement, input: RenderInput): void {
  const { file, previewUrl, analysis, store } = input;
  const meta = VERDICT_META[analysis.verdict];

  container.replaceChildren();
  const panel = el('article', 'result');

  // Header: preview + verdict.
  const header = el('header', 'result__header');

  const figure = el('figure', 'result__preview');
  const img = el('img');
  img.src = previewUrl;
  img.alt = file.name;
  figure.append(img);
  figure.append(el('figcaption', 'result__filename', file.name));
  header.append(figure);

  const verdict = el('div', 'result__verdict');
  verdict.append(el('span', `badge ${meta.badge}`, meta.label));
  verdict.append(el('p', 'result__verdict-desc', meta.description));
  if (analysis.aiTool) {
    verdict.append(keyValueRow('Detected tool', analysis.aiTool));
  }
  if (analysis.digitalSourceTypes.length > 0) {
    verdict.append(keyValueRow('Digital source type', analysis.digitalSourceTypes.join(', ')));
  }
  header.append(verdict);
  panel.append(header);

  // Reasons.
  if (analysis.reasons.length > 0) {
    const reasons = el('ul', 'reasons');
    for (const reason of analysis.reasons) {
      reasons.append(el('li', 'reasons__item', reason));
    }
    panel.append(reasons);
  }

  // Manifests.
  if (store?.manifests && Object.keys(store.manifests).length > 0) {
    const section = el('section', 'result__manifests');
    section.append(el('h3', 'result__section-title', 'Content Credentials'));

    const validation = store.validation_status;
    if (validation && validation.length > 0) {
      section.append(el('h4', 'manifest__heading', 'Validation issues'));
      section.append(renderValidationStatus(validation));
    } else if (store.validation_state) {
      section.append(keyValueRow('Validation', store.validation_state));
    }

    for (const [label, manifest] of Object.entries(store.manifests)) {
      section.append(renderManifest(manifest, label === store.active_manifest));
    }
    panel.append(section);
  } else {
    const hint = el('section', 'result__hint');
    hint.append(el('h3', 'result__section-title', 'What does this mean?'));
    hint.append(
      el(
        'p',
        undefined,
        'A missing credential is not proof of anything on its own — most images online have no Content Credentials. It simply means there is no verifiable record of how this image was created or edited.',
      ),
    );
    panel.append(hint);
  }

  container.append(panel);
}

export function renderLoading(container: HTMLElement, fileName: string): void {
  container.replaceChildren();
  const loading = el('div', 'status status--loading');
  loading.append(el('span', 'spinner'));
  loading.append(el('span', undefined, `Analyzing “${fileName}”…`));
  container.append(loading);
}

export function renderError(container: HTMLElement, message: string): void {
  container.replaceChildren();
  const error = el('div', 'status status--error');
  error.append(el('span', undefined, message));
  container.append(error);
}
