import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assemble } from '../../src/assembler';
import { CHALLENGES, check, runProgram } from '../../src/challenges';
import { EXAMPLES } from '../../src/examples';

const SOLUTIONS: Record<string, string> = {
  hi: `start:
    LDI A, 'H'
    OUT A
    LDI A, 'I'
    OUT A
    HALT`,
  count: `start:
    LDI A, '1'
    LDI C, 5
loop:
    OUT A
    INC A
    DEC C
    JNZ loop
    HALT`,
  sum: `start:
    LDI A, 7
    LDI B, 5
    ADD A, B
    OUT A
    HALT`,
};

test('every challenge has a working reference solution', () => {
  for (const c of CHALLENGES) {
    const v = check(c, SOLUTIONS[c.id] ?? '');
    assert.equal(v.ok, true, `${c.id}: ${v.reason} output=${JSON.stringify(v.output)}`);
  }
});

test('a wrong answer is rejected with the output it produced', () => {
  const c = CHALLENGES.find((x) => x.id === 'hi');
  assert.ok(c);
  const v = check(c, `start: LDI A, 'H'\n OUT A\n HALT`);
  assert.equal(v.ok, false);
  assert.equal(v.output, 'H');
});

test('a program that never halts fails on the step budget', () => {
  const c = CHALLENGES.find((x) => x.id === 'hi');
  assert.ok(c);
  const v = check(c, `start: JMP start`);
  assert.equal(v.ok, false);
  assert.equal(v.reason, 'budget');
});

test('a syntax error is reported, not thrown', () => {
  const c = CHALLENGES[0];
  assert.ok(c);
  const v = check(c, 'BOGUS');
  assert.equal(v.ok, false);
  assert.match(v.reason, /line 1/);
});

test('every example assembles and produces its documented output', () => {
  const expected: Record<string, string> = {
    hello: 'Hello',
    fib: String.fromCharCode(1, 1, 2, 3, 5, 8, 13, 21),
    stack: '!!!',
    memory: 'M',
  };
  for (const ex of EXAMPLES) {
    const { cpu, reason } = runProgram(assemble(ex.source), 10000);
    assert.equal(reason, 'halt', ex.id);
    assert.equal(cpu.output, expected[ex.id], ex.id);
  }
});
