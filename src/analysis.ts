import type {
  Action,
  ClaimGeneratorInfo,
  Manifest,
  ManifestAssertion,
  ManifestStore,
} from '@contentauth/c2pa-types';

/** The software agent that performed an action (`string` or structured info). */
type SoftwareAgent = string | ClaimGeneratorInfo;

/**
 * IPTC "Digital Source Type" leaf values that indicate the content was produced
 * or substantially modified by a generative-AI model.
 * @see https://cv.iptc.org/newscodes/digitalsourcetype/
 */
const AI_SOURCE_TYPES = new Set([
  'trainedAlgorithmicMedia',
  'compositeWithTrainedAlgorithmicMedia',
  'algorithmicMedia',
  'compositeSynthetic',
  'trainedAlgorithmicData',
]);

/** Source types that indicate a real-world capture (camera / scan). */
const CAPTURE_SOURCE_TYPES = new Set([
  'digitalCapture',
  'computationalCapture',
  'negativeFilm',
  'positiveFilm',
  'print',
]);

/** Known generative-AI tools, matched case-insensitively against agent names. */
const AI_TOOL_PATTERNS = [
  'firefly',
  'dall-e',
  'dalle',
  'midjourney',
  'stable diffusion',
  'stability',
  'imagen',
  'gemini',
  'openai',
  'gpt-4o',
  'gpt image',
  'sora',
  'leonardo',
  'runway',
  'adobe generative',
  'generative fill',
  'bing image creator',
  'grok',
  'flux',
];

export type Verdict = 'ai' | 'not-ai' | 'unknown' | 'no-credentials';

export interface AnalysisResult {
  verdict: Verdict;
  /** Human-readable reasons that back the verdict. */
  reasons: string[];
  /** The generative tool detected, when identifiable. */
  aiTool?: string;
  /** Short digital source type leaf names found in the manifest. */
  digitalSourceTypes: string[];
}

function shortSourceType(uri: string): string {
  const slash = uri.lastIndexOf('/');
  return slash >= 0 ? uri.slice(slash + 1) : uri;
}

function softwareAgentName(agent: SoftwareAgent | null | undefined): string | undefined {
  if (!agent) return undefined;
  return typeof agent === 'string' ? agent : agent.name;
}

function matchAiTool(name: string | undefined): string | undefined {
  if (!name) return undefined;
  const lower = name.toLowerCase();
  return AI_TOOL_PATTERNS.some((p) => lower.includes(p)) ? name : undefined;
}

function getActions(assertion: ManifestAssertion): Action[] {
  const data = assertion.data;
  if (!data || typeof data !== 'object') return [];
  const actions = (data as { actions?: unknown }).actions;
  return Array.isArray(actions) ? (actions as Action[]) : [];
}

function isActionAssertion(label: string): boolean {
  return label === 'c2pa.actions' || label === 'c2pa.actions.v2';
}

/**
 * Inspects a manifest store and decides whether the asset was AI-generated,
 * based on IPTC digital source types, C2PA actions and claim-generator info.
 */
export function analyze(store: ManifestStore | null): AnalysisResult {
  if (!store || !store.manifests || Object.keys(store.manifests).length === 0) {
    return {
      verdict: 'no-credentials',
      reasons: [
        'This file has no C2PA Content Credentials, so its origin cannot be verified.',
      ],
      digitalSourceTypes: [],
    };
  }

  const manifests: Manifest[] = Object.values(store.manifests);
  const digitalSourceTypes = new Set<string>();
  const reasons: string[] = [];
  let aiTool: string | undefined;
  let sawCapture = false;

  for (const manifest of manifests) {
    // 1) Claim generator hints (e.g. "Adobe Firefly").
    const generatorNames = [
      manifest.claim_generator ?? undefined,
      ...(manifest.claim_generator_info?.map((g) => g.name) ?? []),
    ].filter((n): n is string => typeof n === 'string');

    for (const name of generatorNames) {
      const matched = matchAiTool(name);
      if (matched && !aiTool) {
        aiTool = matched;
        reasons.push(`Created with a known generative-AI tool: “${matched}”.`);
      }
    }

    // 2) Actions and their digital source types.
    for (const assertion of manifest.assertions ?? []) {
      if (!isActionAssertion(assertion.label)) continue;

      for (const action of getActions(assertion)) {
        if (action.digitalSourceType) {
          const short = shortSourceType(action.digitalSourceType);
          digitalSourceTypes.add(short);
          if (AI_SOURCE_TYPES.has(short)) {
            reasons.push(
              `An action declares digital source type “${short}”, which denotes AI-generated content.`,
            );
          } else if (CAPTURE_SOURCE_TYPES.has(short)) {
            sawCapture = true;
          }
        }

        const matched = matchAiTool(softwareAgentName(action.softwareAgent));
        if (matched && !aiTool) {
          aiTool = matched;
          reasons.push(`An action was performed by a generative-AI agent: “${matched}”.`);
        }
      }
    }
  }

  const hasAiSourceType = [...digitalSourceTypes].some((t) => AI_SOURCE_TYPES.has(t));

  if (hasAiSourceType || aiTool) {
    return {
      verdict: 'ai',
      reasons,
      aiTool,
      digitalSourceTypes: [...digitalSourceTypes],
    };
  }

  if (sawCapture) {
    reasons.push('The credentials describe a real-world capture (e.g. a camera), with no signs of AI generation.');
    return {
      verdict: 'not-ai',
      reasons,
      digitalSourceTypes: [...digitalSourceTypes],
    };
  }

  reasons.push(
    'Content Credentials are present, but they contain no explicit signal about AI generation.',
  );
  return {
    verdict: 'unknown',
    reasons,
    digitalSourceTypes: [...digitalSourceTypes],
  };
}
