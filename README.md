# ComputerInside

[![CI](https://github.com/evo-dev-solutions/computer-inside/actions/workflows/ci.yml/badge.svg)](https://github.com/evo-dev-solutions/computer-inside/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)
[![Zero runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen.svg)](package.json)

**ComputerInside lets you look inside a processor**: write assembly for an invented 8-bit CPU, step it one instruction at a time, watch the fetch, decode and execute phases, rewind to any earlier state, and solve challenges. Everything runs in your browser, with no dependencies.

> EVO-8 is a teaching machine, not a real chip. It has four 8-bit registers, a 16-bit program counter and stack pointer, three flags and 64 KB of RAM.

Live demo: <https://evo-dev-solutions.netlify.app/computer-inside/> (English by default, French via the **FR** button or `?lang=fr`).

![ComputerInside in English](docs/screenshots/desktop.png)

![ComputerInside in French](docs/screenshots/desktop-fr.png)

## What you can do

- **Assemble** a program with labels, comments, `.org`, `.byte` and `.word`. Errors show the line number.
- **Step** through fetch, decode and execute, and see the registers, flags, memory and output after each instruction.
- **Step back** to undo any instruction, exactly: registers, flags, memory, output and keyboard input are restored.
- **Set breakpoints** by line and run until one is reached.
- **Check challenges** such as printing a greeting or counting to five. A checker runs your code within a step budget.

## Quick start

```bash
npm install
npm run dev        # watch build into dist/
npm run build      # production build
npm test           # unit tests (node:test)
npm run test:e2e   # browser tests (Playwright; set CHROME_PATH to use a local Chrome)
npm run check      # typecheck, lint, unit tests, build, e2e
```

## Design

| Part            | File                         | Notes                                                                   |
| --------------- | ---------------------------- | ----------------------------------------------------------------------- |
| Instruction set | `src/isa.ts`                 | 27 opcodes and six operand formats; disassembler                        |
| Assembler       | `src/assembler.ts`           | two passes, labels, directives, line-numbered errors                    |
| Processor       | `src/cpu.ts`                 | fetch, decode, execute; every step returns a trace and an undo record   |
| Memory          | `src/memory.ts`              | 64 KB with a write log                                                  |
| Debugger        | `src/debugger.ts`            | step, step back (5000 steps of history), breakpoints, run with a budget |
| Challenges      | `src/challenges.ts`          | goals with expected output and a step budget                            |
| Interface       | `src/main.ts`, `src/i18n.ts` | all text is set with `textContent`                                      |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the instruction encoding and the test plan.

## Limits

- The machine has no interrupts, no timer and no 3D model. The machine view is a schematic, not a rendering of a real motherboard.
- Rewind keeps the last 5000 steps.
- Programs can read the keyboard only from what you type into the keyboard field.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm run check` first. Security reports: see [SECURITY.md](SECURITY.md).

## Licence

MIT. See [LICENSE](LICENSE).

Open source by Evo Dev Solutions: Engineering the extraordinary.
