# Wikipedia — Open Knowledge & Search Studio

An open-source, modern web and encyclopedic search platform uniting live **Wikipedia REST & MediaWiki APIs** with **Google Search-grounded synthesis** via the `@google/genai` SDK.

## Features

- **Unified Omnipotent Search (`/api/search/omnipotent`)**: Real-time streaming answers grounded with live Google Search sources and URL context across four modes (`All`, `Deep Research`, `Code & Math`, `Live Web`), paired with multi-turn follow-up questions and parallel Wikipedia Knowledge Panels.
- **Full Wikipedia Reader (`ArticleReader`)**:
  - Cleanly parsed encyclopedic prose with sticky Table of Contents scrollspy, extracted Infobox panels, interactive citation footnotes, and `Cite` modal (APA, MLA, Chicago, BibTeX).
  - **Concept Constellation (`KnowledgeGraph`)**: Interactive SVG graph mapping related topics and cited links with live node inspection.
  - **Media Plates (`Gallery`)**: Extracted article diagrams and photography with zoom lightbox.
  - **Side-by-Side Peek Drawer**: `Shift+Click` any internal link or click the Peek icon to read referenced entries without losing scroll position.
  - **Research Briefing (`Briefing`)**: Grounded takeaways, simplified explanations, and custom Q&A on any article.
  - **Markdown Export & Deep Linking**: Share direct `?article=...` or `?q=...` links and download any entry as a Markdown file.
- **Daily Edition Front Page**: Live Today's Featured Article, Picture of the Day, In the News, and Most Read readership sparkbars.
- **Knowledge Atlas & Historical Almanac**: Curated disciplines, random discovery trio, and interactive *On This Day* chronology.
- **Multilingual & Multi-Theme**: Supports 10 Wikipedia language editions and 4 themes (`Studio`, `Paper`, `Sepia`, `Ink`).

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and add your Gemini API key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_api_key_here"
```

### 3. Run Development Server

```bash
npm run dev
```

The Express + Vite development server starts on `http://localhost:3000`.

### 4. Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

## Architecture

- `server.ts` — Express server providing SSE streaming search (`/api/search/omnipotent`), article briefing insights (`/api/search/article-insight`), and open-source zip export (`/api/export/source`).
- `src/services/wikiApi.ts` — Live Wikimedia REST v1 and MediaWiki Action API client with in-memory caching.
- `src/utils/wikiParser.ts` — DOM parser extracting Infoboxes, citations, media plates, and outgoing link graphs from Wikipedia HTML.
- `src/services/omnipotentSearch.ts` — Client SSE streaming consumer for grounded search and article insights.
- `src/components/` — Modular React 19 + Tailwind CSS v4 UI components.

## Licenses

- Application source code is licensed under the **MIT License** (`LICENSE`).
- Encyclopedia text and media fetched from Wikipedia are provided under **Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)**.
