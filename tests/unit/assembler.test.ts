import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assemble, AsmError } from '../../src/assembler';
import { OPS, disassemble, sizeOf } from '../../src/isa';

const bytesOf = (src: string): number[] => assemble(src).segments.flatMap((s) => s.data);

test('every opcode assembles to its code and the size its format declares', () => {
  for (const op of OPS) {
    const operands: Record<string, string> = {
      '-': '',
      r: 'A',
      rr: 'A, B',
      ri: 'A, 5',
      a: '0x1234',
      ra: 'A, [0x0100]',
    };
    const src = `${op.name} ${operands[op.fmt] ?? ''}`.trim();
    const bytes = bytesOf(src);
    assert.equal(bytes[0], op.code, src);
    assert.equal(bytes.length, sizeOf(op.fmt), src);
  }
});

test('disassembly round trips for each operand form', () => {
  const cases: Array<[string, string]> = [
    ['MOV A, B', 'MOV A, B'],
    ['LDI C, 0x2a', 'LDI C, 0x2a'],
    ['LD D, [0x0300]', 'LD D, [0x0300]'],
    ['JMP 0x0100', 'JMP 0x0100'],
    ['PUSH B', 'PUSH B'],
    ['HALT', 'HALT'],
  ];
  for (const [src, shown] of cases) {
    const bytes = bytesOf(src);
    assert.equal(disassemble(bytes[0] ?? 0, bytes.slice(1)), shown);
  }
});

test('labels resolve forwards and backwards, and the entry is the start label', () => {
  const p = assemble(`
    JMP end
loop:
    DEC A
    JNZ loop
end:
    HALT
start:
    NOP
`);
  assert.equal(p.symbols['loop'], 3);
  assert.equal(p.symbols['end'], 3 + 2 + 3);
  assert.equal(p.entry, p.symbols['start']);
});

test('.org, .byte and .word place data at the right addresses', () => {
  const p = assemble(`
.org 0x0200
    HALT
.org 0x0300
msg: .byte 'h', 'i', 0
.word 0x1234
`);
  const seg = (a: number) => p.segments.find((s) => s.addr === a);
  assert.deepEqual(seg(0x0200)?.data, [0x01]);
  assert.deepEqual(seg(0x0300)?.data, [0x68, 0x69, 0x00, 0x34, 0x12]);
  assert.equal(p.symbols['msg'], 0x0300);
});

test('comments, blank lines, case and character literals are accepted', () => {
  const b = bytesOf(`
    ; full line comment
    ldi a, 'Z'   ; trailing comment
    Out a
  `);
  assert.deepEqual(b, [0x03, 0x00, 0x5a, 0x19, 0x00]);
});

test('errors carry the source line number', () => {
  const cases: Array<[string, RegExp]> = [
    ['NOP\nFOO A', /line 2: unknown instruction "FOO"/],
    ['MOV A', /line 1: MOV expects 2 operand/],
    ['MOV A, Q', /line 1: expected a register/],
    ['LDI A, 300', /line 1: value out of 8-bit range/],
    ['JMP nowhere', /line 1: unknown label "nowhere"/],
    ['x:\nx:', /line 2: label "x" defined twice/],
    ['LD A, 0x10', /line 1: expected \[address\]/],
  ];
  for (const [src, re] of cases) {
    assert.throws(
      () => assemble(src),
      (e: unknown) => e instanceof AsmError && re.test(e.message),
      src,
    );
  }
});
