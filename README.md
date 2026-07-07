# AI Image Detector

Drag and drop an image to detect AI-generated content and inspect its
[C2PA](https://c2pa.org/) Content Credentials — **entirely in your browser**.
Files are never uploaded; all analysis happens locally via WebAssembly.

## How it works

The app reads an image's embedded [C2PA](https://c2pa.org/) manifest using the
[`@contentauth/c2pa-web`](https://github.com/contentauth/c2pa-js) SDK, then
inspects it to decide whether the asset was AI-generated. The verdict is based
on:

- **IPTC Digital Source Types** — leaf values such as `trainedAlgorithmicMedia`
  that indicate content produced or substantially modified by a generative-AI
  model (vs. capture types like `digitalCapture`).
- **C2PA actions** — the recorded editing/creation actions in the manifest.
- **Claim-generator info** — the software agent that produced the asset, matched
  against known generative-AI tools (Firefly, DALL·E, Midjourney, Stable
  Diffusion, Imagen, Sora, Flux, and more).

Possible verdicts are `ai`, `not-ai`, `unknown`, and `no-credentials` (the file
carries no Content Credentials, so its origin cannot be verified).

## Getting started

Requirements: [Node.js](https://nodejs.org/) 18+ and npm.

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

Then open the printed local URL in your browser.

## Scripts

| Script              | Description                                     |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Start the Vite development server.              |
| `npm run build`     | Type-check and build for production to `dist/`. |
| `npm run preview`   | Preview the production build locally.           |
| `npm run typecheck` | Run the TypeScript type checker.                |

## Project structure

```
index.html         # App shell and markup
src/
  main.ts          # Entry point: drag & drop and file handling
  c2pa.ts          # Loads the C2PA WASM SDK and reads manifests
  analysis.ts      # Decides the AI/not-AI verdict from a manifest
  ui.ts            # Renders results and Content Credentials
  style.css        # Styles
vite.config.ts     # Vite config (excludes c2pa-web WASM from pre-bundling)
vercel.json        # Vercel deployment config
```

## Tech stack

- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/)
- [`@contentauth/c2pa-web`](https://github.com/contentauth/c2pa-js)

## Deployment

The project is configured for [Vercel](https://vercel.com/) (see
[`vercel.json`](vercel.json)): it builds with `npm run build` and serves the
`dist/` output as a single-page app.

## Privacy

All processing runs client-side in the browser. Images you analyze are never
sent to a server.

---

C2PA is a trademark of the
[Coalition for Content Provenance and Authenticity](https://c2pa.org/).
