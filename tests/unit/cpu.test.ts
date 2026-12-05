import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assemble } from '../../src/assembler';
import { Cpu, STACK_TOP } from '../../src/cpu';
import { Debugger } from '../../src/debugger';

function boot(src: string, keys: number[] = []): { cpu: Cpu; dbg: Debugger } {
  const p = assemble(src);
  const cpu = new Cpu();
  const dbg = new Debugger(cpu);
  dbg.reset(p.entry);
  for (const s of p.segments) cpu.mem.load(s.addr, s.data);
  cpu.keyboard = [...keys];
  return { cpu, dbg };
}

function runAll(src: string, keys: number[] = []): Cpu {
  const { cpu, dbg } = boot(src, keys);
  const r = dbg.run(10000);
  assert.equal(r.reason, 'halt', `stopped: ${r.reason} ${cpu.error ?? ''}`);
  return cpu;
}

test('LDI, MOV and ADD with carry', () => {
  const cpu = runAll(`
    LDI A, 200
    LDI B, 100
    ADD A, B
    HALT`);
  assert.equal(cpu.regs[0], 44); // 300 mod 256
  assert.equal(cpu.flags.c, true);
  assert.equal(cpu.flags.z, false);
});

test('SUB sets borrow and negative flags', () => {
  const cpu = runAll(`
    LDI A, 3
    LDI B, 5
    SUB A, B
    HALT`);
  assert.equal(cpu.regs[0], 254);
  assert.equal(cpu.flags.c, true);
  assert.equal(cpu.flags.n, true);
});

test('zero flag and conditional jumps', () => {
  const cpu = runAll(`
    LDI A, 1
    DEC A
    JZ yes
    LDI B, 9
    HALT
yes:
    LDI B, 7
    HALT`);
  assert.equal(cpu.regs[1], 7);
});

test('CMP changes flags but not registers', () => {
  const cpu = runAll(`
    LDI A, 4
    LDI B, 4
    CMP A, B
    HALT`);
  assert.equal(cpu.regs[0], 4);
  assert.equal(cpu.flags.z, true);
});

test('logic operations clear carry; SHL and SHR move bit 7 and bit 0 into carry', () => {
  const cpu = runAll(`
    LDI A, 0x81
    SHL A
    HALT`);
  assert.equal(cpu.regs[0], 0x02);
  assert.equal(cpu.flags.c, true);
  const c2 = runAll(`
    LDI A, 0x03
    SHR A
    HALT`);
  assert.equal(c2.regs[0], 0x01);
  assert.equal(c2.flags.c, true);
  const c3 = runAll(`
    LDI A, 0xf0
    LDI B, 0x0f
    OR A, B
    AND A, B
    XOR A, B
    HALT`);
  assert.equal(c3.regs[0], 0x0f ^ 0x0f);
  assert.equal(c3.flags.c, false);
});

test('LD and ST go through memory', () => {
  const cpu = runAll(`
    LDI A, 42
    ST A, [0x0300]
    LD B, [0x0300]
    HALT`);
  assert.equal(cpu.mem.read(0x0300), 42);
  assert.equal(cpu.regs[1], 42);
});

test('PUSH and POP are last-in first-out and use the stack page', () => {
  const cpu = runAll(`
    LDI A, 1
    LDI B, 2
    PUSH A
    PUSH B
    POP C
    POP D
    HALT`);
  assert.equal(cpu.regs[2], 2);
  assert.equal(cpu.regs[3], 1);
  assert.equal(cpu.sp, STACK_TOP);
});

test('CALL and RET return to the instruction after the call', () => {
  const cpu = runAll(`
    LDI A, 1
    CALL inc
    CALL inc
    HALT
inc:
    INC A
    RET`);
  assert.equal(cpu.regs[0], 3);
  assert.equal(cpu.sp, STACK_TOP);
});

test('OUT writes characters and IN reads keyboard input (zero when empty)', () => {
  const cpu = runAll(
    `
    IN A
    OUT A
    IN B
    OUT B
    HALT`,
    [0x41],
  );
  assert.equal(cpu.output, 'A\u0000');
});

test('an illegal opcode halts with an error', () => {
  const cpu = new Cpu();
  cpu.reset(0);
  cpu.mem.load(0, [0xff]);
  const r = new Debugger(cpu).run(10);
  assert.equal(r.reason, 'error');
  assert.match(cpu.error ?? '', /illegal opcode 0xff/);
});

test('the step budget stops an endless loop', () => {
  const { dbg } = boot(`loop: JMP loop`);
  assert.equal(dbg.run(100).reason, 'budget');
});

test('golden program: multiplication by repeated addition', () => {
  const cpu = runAll(`
    LDI A, 0      ; product
    LDI B, 6      ; multiplicand
    LDI C, 7      ; multiplier
loop:
    ADD A, B
    DEC C
    JNZ loop
    HALT`);
  assert.equal(cpu.regs[0], 42);
});

test('golden program: maximum of a table in RAM', () => {
  const cpu = runAll(`
start:
    LD A, [0x0300]
    LD B, [0x0301]
    CMP A, B
    JNC k1          ; A >= B: A stays
    MOV A, B
k1:
    LD B, [0x0302]
    CMP A, B
    JNC k2
    MOV A, B
k2:
    LD B, [0x0303]
    CMP A, B
    JNC done
    MOV A, B
done:
    HALT
.org 0x0300
.byte 5, 9, 2, 7`);
  assert.equal(cpu.regs[0], 9);
});

test('debugger: breakpoints stop before the instruction runs', () => {
  const { cpu, dbg } = boot(`
start:
    LDI A, 1
    LDI A, 2
    LDI A, 3
    HALT`);
  dbg.breakpoints.add(3);
  const r = dbg.run();
  assert.equal(r.reason, 'breakpoint');
  assert.equal(cpu.regs[0], 1);
  assert.equal(cpu.pc, 3);
});

test('debugger: stepping back restores registers, flags, memory, output and PC exactly', () => {
  const { cpu, dbg } = boot(`
start:
    LDI A, 9
    ST A, [0x0400]
    OUT A
    INC A
    HALT`);
  const before = {
    regs: Array.from(cpu.regs),
    pc: cpu.pc,
    sp: cpu.sp,
    out: cpu.output,
    flags: { ...cpu.flags },
    mem: cpu.mem.read(0x0400),
  };
  for (let i = 0; i < 5; i++) dbg.stepOnce();
  assert.equal(cpu.halted, true);
  for (let i = 0; i < 5; i++) assert.equal(dbg.stepBack(), true);
  assert.equal(dbg.stepBack(), false);
  assert.deepEqual(Array.from(cpu.regs), before.regs);
  assert.equal(cpu.pc, before.pc);
  assert.equal(cpu.sp, before.sp);
  assert.equal(cpu.output, before.out);
  assert.deepEqual({ ...cpu.flags }, before.flags);
  assert.equal(cpu.mem.read(0x0400), before.mem);
  assert.equal(cpu.halted, false);
});

test('debugger: rewinding a keyboard read puts the key back', () => {
  const { cpu, dbg } = boot(
    `start: IN A
    HALT`,
    [7],
  );
  dbg.stepOnce();
  assert.equal(cpu.regs[0], 7);
  dbg.stepBack();
  assert.deepEqual(cpu.keyboard, [7]);
});
