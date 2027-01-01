# Contributing

Issues and pull requests are welcome. PR titles follow [Conventional Commits](https://www.conventionalcommits.org) and become the commit message.

```sh
mise install
bun install
bun run dev                 # rebuild main.js on change
bun run test                # unit tests
bun run test:e2e            # the plugin in a real Obsidian, which takes over the screen
bun run test:e2e:container  # the same, in a Linux container
bun run screenshot          # retake media/screenshot.png for the README
hk check --all              # everything CI checks, except the end-to-end tests
```

Set `E2E_MOBILE=1` to run the mobile specs in Obsidian's mobile emulation. Arguments go to wdio, for example `bun run test:e2e:container --spec test/specs/search.e2e.ts`. To run several at once, give each its own `E2E_CACHE` directory.

Undocumented parts of Obsidian are declared in `src/obsidian-internals.d.ts` and used only by `bare-leaf.ts`, `search-pane.ts` and `preview-pane.ts`.

## Releasing

Merging a `feat`, `fix`, `perf` or breaking change into `main` releases it, through `.github/workflows/ci.yml`.
