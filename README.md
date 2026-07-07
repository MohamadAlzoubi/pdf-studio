# PDF Studio — Extract, Edit & Export

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38BDF8?logo=tailwindcss&logoColor=white)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-pdf--studio-black?logo=vercel&logoColor=white)](https://pdf-studio-brown.vercel.app/)
[![Support on Patreon](https://img.shields.io/badge/Patreon-Support%20this%20project-f96854?logo=patreon&logoColor=white)](https://www.patreon.com/cw/MuhammedDemir)

A local-first React app to **upload a PDF, export its content as JSON, restructure it with AI, and edit text directly on the page while preserving fonts.** Everything runs in the browser — your file never leaves the device (the only network call is the optional AI request to the endpoint you configure).

### ▶️ [Try the live demo → pdf-studio-brown.vercel.app](https://pdf-studio-brown.vercel.app/)

> 💜 **PDF Studio is free and open source (MIT).** If it's useful to you, please consider [**supporting its development on Patreon**](https://www.patreon.com/cw/MuhammedDemir) — it's genuinely appreciated and helps keep the project maintained. Not required, ever.

<br/>

## Features

| | |
|---|---|
| 📄 **Extract to JSON** | Parses text runs, positions (PDF points), font metadata, and document metadata into clean, **Zod-validated** JSON. Copy or download it. |
| ✨ **AI structuring** | Bring your own key (Anthropic, Google Gemini, or any OpenAI-compatible endpoint). Sends the extracted text to the model and returns clean structured JSON — great for scanned/messy PDFs or bespoke shapes (invoices, forms, tables). |
| ✏️ **Edit in place** | Click any text on the rendered page and rewrite it, or **toggle bold** (floating **B** button / ⌘·Ctrl+B). Untouched content keeps its **exact original fonts** (the original bytes are never re-encoded); only edited runs are redrawn. Optionally embed a TTF/OTF for exact/Unicode fonts. |

## Tech stack

- **React 18 + TypeScript + Vite**
- **Tailwind CSS** for styling
- **Zustand** for state management + **Zod** for schema validation (the JSON shape and AI config are defined once in Zod and inferred everywhere)
- **pdf.js** (`pdfjs-dist`) for parsing & rendering
- **pdf-lib** + **@pdf-lib/fontkit** for editing & export
- **lucide-react** for icons

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # typecheck (tsc --noEmit) + production build
npm run preview    # preview the production build
npm run typecheck  # types only
```

Open the app, drop in a PDF (or click **“try it with a sample PDF”**), then switch between the **JSON**, **Editor**, and **AI** tabs.

## Project structure

```
src/
├── schemas/           # Zod schemas — single source of truth for all data shapes
│   ├── pdfDocument.ts #   extracted-JSON + AI-response schemas (types inferred)
│   └── aiConfig.ts    #   AI provider/config schema + provider defaults
├── store/             # Zustand stores
│   ├── pdfStore.ts    #   document, pages, edits, view/zoom state
│   └── aiStore.ts     #   AI config (persisted; key only if you opt in) + result
├── lib/
│   ├── pdf/           # the PDF engine
│   │   ├── loader.ts  #   pdf.js setup + document loading
│   │   ├── extract.ts #   page text → validated JSON
│   │   ├── render.ts  #   page → canvas + overlay geometry
│   │   ├── fonts.ts   #   font heuristics + standard-font mapping
│   │   └── export.ts  #   apply edits with pdf-lib
│   ├── ai/client.ts   # provider-flexible AI call (Anthropic / Gemini / OpenAI-compatible)
│   └── utils.ts       # cn(), downloads, formatting
├── hooks/useRenderedPage.ts   # cancellable page rendering
└── components/
    ├── ui/            # Button, Card, Field, Badge, ProgressBar …
    ├── upload/        # dropzone + landing screen
    ├── json/          # JSON viewer + stats
    ├── editor/        # canvas, editable text overlay, export panel
    ├── ai/            # AI config form + result
    └── layout/        # workspace shell + tabs
```

## How the editor preserves fonts

The original PDF bytes are loaded into `pdf-lib` **untouched**, so every glyph you don't edit keeps its exact vector outline and embedded font. For each run you *do* edit, the app masks the original text with a filled rectangle and draws your new text on top — using an embedded custom font if you provide one, otherwise the closest built-in standard font (Helvetica / Times / Courier, with bold/italic variants inferred from the font name).

**Auto-match colors (on by default):** edits on coloured backgrounds — teal headers, coloured bands — would look wrong with a flat white mask. As the editor renders each page, it samples the real background and text colour under every run (dominant colour = background, the most-contrasting frequent colour = text) straight from the rendered canvas. Those colours are used both for the live on-screen edit overlay and for the mask + text in the exported PDF, so edits blend in. You can turn it off and pick colours manually. (Sampling reuses the on-screen render — export never re-renders pages off-screen.)

## AI configuration

- **Provider** — Anthropic (`claude-sonnet-5` by default), Google Gemini (`gemini-2.5-flash`), or any OpenAI-compatible endpoint.
- **API key** — kept in memory only, unless you tick *“Remember my API key on this device”* (then it's stored in `localStorage`).
- **Custom endpoint** — point at a proxy/gateway (useful to avoid browser CORS limits, or for Azure/self-hosted models).
- Anthropic calls include the `anthropic-dangerous-direct-browser-access` header required for direct browser use.

## Known limitations / trade-offs

- **Masked text remains in the text layer.** Edited runs are visually replaced but the original characters are still present underneath (so text extraction/copy of the *exported* PDF may still surface the old text). True redaction requires content-stream rewriting, which is out of scope.
- **Bold** is applied per run (the whole clicked text, not individual words) and maps to the standard bold weight of the closest built-in font family. On runs that use an *embedded* font this is a close approximation rather than that font's exact bold cut.
- **Non-Latin scripts** need an embedded custom font (built-in standard fonts are WinAnsi only). The exporter warns and falls back to `?` otherwise.
- **Auto-match colours** are sampled from pages once they've been rendered in the editor. Since you have to see a run to click it, edited runs are always sampled; the manual colour pickers are the fallback if you turn it off.
- Best results on **unrotated pages** with a standard MediaBox origin (the common case).
- Scanned/image-only PDFs yield little parser text — that's exactly where the **AI tab** helps.

## Privacy

Parsing, rendering, editing and export are 100% client-side. The only outbound request is the AI call, and only to the endpoint you configure.

## 💜 Support

PDF Studio is **free and open source** — no paywalls, no accounts, no tracking. If it saves you time or you'd like to see it keep improving, you can support the work here:

- **[Become a supporter on Patreon →](https://www.patreon.com/cw/MuhammedDemir)**

Support is completely optional and always appreciated. Starring the repo and sharing it helps just as much. 🙏

## Contributing

Contributions are welcome! Feel free to open an issue to discuss a change, or send a pull request. For larger features, opening an issue first helps avoid duplicated effort.

```bash
git clone https://github.com/MohamadAlzoubi/pdf-studio.git
cd pdf-studio
npm install
npm run dev
```

Please make sure `npm run build` (typecheck + build) passes before submitting.

## License

[MIT](LICENSE) © Mohamad Alzoubi
