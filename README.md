# teach-template

Builds an interactive lesson, written in React and TypeScript, into one HTML file that works offline. Online videos need a network, and large files can be in a folder `assets` beside it.

## Start

Needs Node 26 and pnpm.

```
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
```

This builds the example. Open `dist/database-index.html` in Chrome.

To write a lesson of your own, read [docs/writing-lessons.md](docs/writing-lessons.md).

## License

[MIT](LICENSE). The controls in `src/ui/` started as components of [shadcn/ui](https://ui.shadcn.com), whose license is in [LICENSE-shadcn](LICENSE-shadcn).
