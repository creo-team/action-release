# Contributing

## Setup

```bash
npm install
```

## Commands

- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint (@creo-team/eslint-config)
- `npm run fix` — ESLint with auto-fix
- `npm test` — Vitest
- `npm run build` — Compile to `dist/`

## Verification before submit

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Release

Trunk-based. Bump `version` in `package.json`, push `main`. The `release` job in [ci.yml](.github/workflows/ci.yml) uses this action to create tags and releases. It runs on every push to `main` (or a manual dispatch) once the `ci` job has passed, and picks the version from commit messages (`version-source: auto`).

## Project docs

See [AGENTS.md](./AGENTS.md) and [CLAUDE.md](./CLAUDE.md) for agent instructions.
