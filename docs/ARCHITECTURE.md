# Architecture

## Machine model

- Registers: A, B, C, D (8 bits each). Program counter and stack pointer (16 bits). Flags: Z (zero), N (bit 7 set), C (carry or borrow).
- Memory: 64 KB, one byte per address. The stack starts at `0xFF00` and grows down.
- Ports: `OUT r` writes a character to the output; `IN r` takes the next key from the keyboard queue (0 when empty).

## Instruction encoding

Every instruction starts with an opcode byte. Operands follow in one of six formats:

| Format | Bytes | Example                                             |
| ------ | ----- | --------------------------------------------------- |
| `-`    | 1     | `HALT`                                              |
| `r`    | 2     | `INC A` → opcode, reg                               |
| `rr`   | 2     | `ADD A, B` → opcode, `dst<<4 \| src`                |
| `ri`   | 3     | `LDI A, 42` → opcode, reg, imm8                     |
| `a`    | 3     | `JMP 0x0100` → opcode, addr low, addr high          |
| `ra`   | 4     | `LD A, [0x0300]` → opcode, reg, addr low, addr high |

## Step pipeline

```
fetch    read opcode at PC, advance PC
decode   read operand bytes, build the disassembly
execute  change registers, flags, memory, output or PC
```

Each `Cpu.step()` returns a `Trace` (phases and units used, for the machine view) and an `Undo` record (old PC, SP, registers, flags, output length, consumed key and every memory write). `Debugger.stepBack()` applies the record in reverse.

## Assembler

Pass one assigns addresses to instructions, data and labels. Pass two encodes instructions and groups bytes into segments. The entry point is the `start` label, or the first address when there is none.

## Tests

| Layer            | What it checks                                                                                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit: assembler  | every opcode assembles to its code and size; disassembly round trip; label resolution; `.org`, `.byte`, `.word`; errors with line numbers                                  |
| Unit: cpu        | arithmetic and flags, shifts, logic, memory, stack order, CALL/RET, keyboard and output, illegal opcode, step budget, golden programs (multiplication, maximum of a table) |
| Unit: debugger   | breakpoints stop before the instruction; step back restores everything exactly; keyboard read rewinds                                                                      |
| Unit: challenges | reference solutions pass, wrong and endless programs fail, syntax errors are reported; examples produce their documented output                                            |
| Unit: i18n       | equal dictionary keys, every translation non-empty                                                                                                                         |
| E2E              | boot without errors, run Hello, step and step back, syntax error display, breakpoint, challenge pass, French switch                                                        |

## Risks

- Scope: the instruction set is deliberately small. Adding instructions means updating `isa.ts`, the disassembler and the tests together.
- Rewind memory grows with history; it is capped at 5000 steps.
