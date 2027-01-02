# AGENTS.md

A template that builds one lesson into one HTML file. The page opens from disk, without a server or a network. Online videos need a network, and large files can be in a folder `assets` beside the page.

- `build.ts` and `build/` build the page, `src/` is the page, `examples/` holds lessons to copy from.
- Write lessons by [docs/writing-lessons.md](docs/writing-lessons.md), and update it when a part that lessons use changes.
- Write everything in TypeScript and English, apart from the text of a lesson.
- This repository is public. Put nothing private in it.

## Checks

Before a PR, run:

- `pnpm check` for format, lint and types
- `pnpm build` for the example lesson
- `pnpm test` for the pages in Chromium, which `pnpm exec playwright install --only-shell chromium` installs. CI does not run it.
