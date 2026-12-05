# Contributing to ComputerInside

Thanks for helping. Please keep the project small, readable and dependency-free at runtime.

## Before you open a pull request

1. Run `npm ci` then `npm run check`. It runs typecheck, lint, unit tests, build and browser tests.
2. Run `npm run format` so Prettier is satisfied (its version is pinned to 3.8.1).
3. Keep text in both languages: every key in `src/i18n.ts` must exist in `en` and `fr` (a unit test checks this).
4. Say clearly in the UI when something is a simulation rather than real model output.

## Style

- TypeScript strict mode, no `any`, no `eval`.
- Pure functions for the maths (`tensor.ts`, `model.ts`, `sampling.ts`) with a unit test for each behaviour.
- New visual elements need a keyboard path, an accessible name and a reduced-motion check.
