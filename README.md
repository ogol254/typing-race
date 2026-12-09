# Typing Race

A lightweight typing practice app for timed tests, WPM and accuracy, and personal progress with optional Google sign-in.

## Project documents

Start with [the product requirements](docs/product/PRD.md) and [agent instructions](AGENTS.md). The full product, UX, architecture, data model, and delivery plan are indexed in [docs/README.md](docs/README.md).

## Planned MVP

- 15, 30, and 60 second typing tests
- Gross/net WPM, accuracy, elapsed time, and character counts
- Guest practice with a retry flow
- Optional Google sign-in and private saved history
- Progress summaries and light/dark/system themes

## Local development

Use Node.js 22.12 or newer (Node.js 20.19 is also supported) and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The Test view offers timed guest practice with bundled passages, live feedback, and an in-memory result. The Progress view shows an empty history state. It runs locally without environment variables or a backend.

Use the **Theme** menu to choose System, Light, or Dark. System follows the device appearance, including changes while the app is open. Explicit choices are stored in the browser and applied before React renders on reload. When browser storage is blocked, the choice applies for the current session.

## Checks and production build

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

The production build writes to `dist/`. For the planned Netlify handoff, the build command is `npm run build` and the publish directory is `dist`.
