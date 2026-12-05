# Security policy

## Scope

ComputerInside is a static page. It makes no network requests after load, stores nothing beyond the chosen language in `localStorage` (`computer-inside:lang`), and runs no user code. The main risks it handles are rendering of user-typed text and the integrity of the published build.

## Measures in place

- All user text is written with `textContent`; no HTML is built from user input.
- `_headers` (also `netlify.toml`) sets a Content-Security-Policy that allows scripts and styles from the same origin only and forbids objects and framing.
- Dependencies are build-time only (TypeScript, esbuild, Playwright, ESLint). `npm audit --omit=dev` runs in CI.

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository, or contact the maintainers through the Evo Dev Solutions organisation page. We aim to acknowledge reports within five working days.
