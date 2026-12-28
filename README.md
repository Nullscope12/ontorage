# Ontorage

Local-first Notion-style planning workspace, playable X.com/social Media Vault, **Free Write** dot-grid draw.io canvas, and **Ont Ai** assistant — built as both a **Windows desktop app (with GitHub Releases OTA auto-updates)** and a **Firebase Hosting web app**.

## Features

- **Notion-style Block Editor**: Headings, to-dos, lists, toggles, callouts, quotes, code (language + copy), dividers, editable **Tables** (add/remove rows & cols, Tab nav, TSV paste, clickable cell links), 2↔3 **Columns**, **Table of Contents**, **Images**, **Web Bookmarks**, **Sub-pages**, breadcrumbs, undo, Markdown & **Export as PDF**, and 7 fonts.
- **Explicit `/link` Inline Playable Embeds**: Editor behaves like pure Notion by default. Run `/link` (or `/link <url>`) to embed playable **X.com**, YouTube, TikTok, Instagram Reels, Reddit, Bluesky, Threads, Vimeo, Loom, Twitch, or direct MP4/audio/images inline with clickable `@mentions`, `#hashtags`, and URLs.
- **Free Write Dot-Grid Canvas**: Toggle **Free Write** beside any page title to draw with 13 vector shapes (`Rectangle`, `Capsule`, `Circle`, `Diamond`, `Triangle`, `Data`, `Hexagon`, `Database`, `Cloud`, `Star`, `Pentagon`, `Speech Bubble`, `Frame`), 36 vector icons, sticky notes, free text, clipboard image paste, freehand pen, smart 4-port draw.io connectors, and **draggable bendable arrows** (`B`). Turning Free Write off keeps every element right where you placed it while returning to normal Notion editing.
- **Planner Database**: Synced Board (drag-and-drop Kanban), Table, Calendar, and List views linked to pages and playable clips.
- **Media Vault & Theatre Mode**: Gallery, Feed, Board, and Table views with clickable timestamp notes.
- **Ont Ai**: Draggable floating `ONT` bubble (toggleable in Settings) and side panel with live auto-fetched free models across Gemini, OpenRouter, and NVIDIA NIM, auto-select with cooldown/fallback, and one-click Insert into Page.

## Development

```bash
npm install
npm run dev           # Local Express API (:3001) + Vite (:5173)
npm run desktop:dev   # Build & launch Electron desktop app
```

## Windows Desktop Build & OTA Auto-Updates

```bash
npm run desktop:build # Produces release/Ontorage Setup <version>.exe + Portable .exe + latest.yml
```

To ship an OTA update to installed Windows users:
1. Bump `"version"` in `package.json` (e.g. `1.0.1`).
2. Commit & push a matching tag: `git tag v1.0.1 && git push --tags`.
3. GitHub Actions (`.github/workflows/release.yml`) builds the Windows installer + `latest.yml` and publishes a GitHub Release automatically. Installed apps auto-check GitHub Releases and prompt **Restart & Install** in Settings.

## Security & Privacy

API keys, SQLite database (`data/ontorage.db`), and local uploads (`data/uploads/`) are strictly ignored by `.gitignore`. In the packaged Windows app, data lives in `%APPDATA%\Ontorage\data` so OTA updates preserve everything.
