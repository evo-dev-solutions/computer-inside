// The EVO-8 processor: fetch, decode, execute. Every step returns a trace and an undo record.

import { disassemble, opByCode, REG_NAMES, sizeOf } from './isa';
import { Memory, type Write } from './memory';

export interface Flags {
  z: boolean;
  n: boolean;
  c: boolean;
}

export interface Undo {
  readonly pc: number;
  readonly sp: number;
  readonly regs: readonly number[];
  readonly flags: Flags;
  readonly halted: boolean;
  readonly error: string | null;
  readonly outLength: number;
  readonly consumedKey: number | null;
  readonly writes: readonly Write[];
}

export interface Trace {
  readonly pc: number;
  readonly text: string;
  readonly phases: readonly string[];
  /** which hardware unit the step touched, for the exploded view */
  readonly units: readonly ('cpu' | 'ram' | 'display' | 'keyboard')[];
}

export const STACK_TOP = 0xff00;

export class Cpu {
  readonly mem = new Memory();
  readonly regs = new Uint8Array(4);
  pc = 0;
  sp = STACK_TOP;
  flags: Flags = { z: false, n: false, c: false };
  halted = false;
  error: string | null = null;
  output = '';
  keyboard: number[] = [];
  cycles = 0;

  reset(entry = 0): void {
    this.mem.bytes.fill(0);
    this.regs.fill(0);
    this.pc = entry;
    this.sp = STACK_TOP;
    this.flags = { z: false, n: false, c: false };
    this.halted = false;
    this.error = null;
    this.output = '';
    this.cycles = 0;
  }

  private setFlags(result: number, carry: boolean | null): void {
    this.flags.z = (result & 0xff) === 0;
    this.flags.n = (result & 0x80) !== 0;
    if (carry !== null) this.flags.c = carry;
  }

  /** Executes one instruction. Returns null if the CPU is already halted. */
  step(): { trace: Trace; undo: Undo } | null {
    if (this.halted) return null;
    const undo: Undo = {
      pc: this.pc,
      sp: this.sp,
      regs: Array.from(this.regs),
      flags: { ...this.flags },
      halted: this.halted,
      error: this.error,
      outLength: this.output.length,
      consumedKey: null,
      writes: [],
    };
    const writes: Write[] = [];
    let consumedKey: number | null = null;
    const units = new Set<'cpu' | 'ram' | 'display' | 'keyboard'>(['cpu']);
    const phases: string[] = [];
    const start = this.pc;
    const fetch = (): number => {
      const v = this.mem.read(this.pc);
      this.pc = (this.pc + 1) & 0xffff;
      units.add('ram');
      return v;
    };
    const store = (addr: number, v: number): void => {
      writes.push(this.mem.write(addr, v));
      units.add('ram');
    };
    const push = (v: number): void => {
      store(this.sp, v);
      this.sp = (this.sp - 1) & 0xffff;
    };
    const pop = (): number => {
      this.sp = (this.sp + 1) & 0xffff;
      units.add('ram');
      return this.mem.read(this.sp);
    };

    const code = fetch();
    phases.push(`fetch 0x${start.toString(16).padStart(4, '0')}: ${code.toString(16).padStart(2, '0')}`);
    const info = opByCode(code);
    if (!info) {
      this.halted = true;
      this.error = `illegal opcode 0x${code.toString(16).padStart(2, '0')} at 0x${start.toString(16)}`;
      phases.push('decode: illegal opcode');
      return this.finish(undo, writes, consumedKey, start, this.error, phases, units);
    }
    const ops: number[] = [];
    for (let i = 1; i < sizeOf(info.fmt); i++) ops.push(fetch());
    const text = disassemble(code, ops);
    phases.push(`decode: ${text}`);

    const r0 = (ops[0] ?? 0) & 0x0f;
    const rd = info.fmt === 'rr' ? (ops[0] ?? 0) >> 4 : r0;
    const rs = info.fmt === 'rr' ? (ops[0] ?? 0) & 0x0f : 0;
    const addr =
      info.fmt === 'a' ? ((ops[1] ?? 0) << 8) | (ops[0] ?? 0) : info.fmt === 'ra' ? ((ops[2] ?? 0) << 8) | (ops[1] ?? 0) : 0;
    const R = this.regs;
    const reg = (i: number): number => R[i] ?? 0;
    const setReg = (i: number, v: number): void => {
      R[i] = v & 0xff;
    };
    const jump = (cond: boolean): void => {
      if (cond) this.pc = addr;
    };

    switch (info.name) {
      case 'NOP':
        break;
      case 'HALT':
        this.halted = true;
        break;
      case 'MOV':
        setReg(rd, reg(rs));
        break;
      case 'LDI':
        setReg(r0, ops[1] ?? 0);
        break;
      case 'LD':
        units.add('ram');
        setReg(r0, this.mem.read(addr));
        break;
      case 'ST':
        store(addr, reg(r0));
        break;
      case 'ADD': {
        const sum = reg(rd) + reg(rs);
        setReg(rd, sum);
        this.setFlags(sum, sum > 0xff);
        break;
      }
      case 'SUB': {
        const diff = reg(rd) - reg(rs);
        setReg(rd, diff);
        this.setFlags(diff, diff < 0);
        break;
      }
      case 'AND':
        setReg(rd, reg(rd) & reg(rs));
        this.setFlags(reg(rd), false);
        break;
      case 'OR':
        setReg(rd, reg(rd) | reg(rs));
        this.setFlags(reg(rd), false);
        break;
      case 'XOR':
        setReg(rd, reg(rd) ^ reg(rs));
        this.setFlags(reg(rd), false);
        break;
      case 'CMP': {
        const diff = reg(rd) - reg(rs);
        this.setFlags(diff, diff < 0);
        break;
      }
      case 'INC': {
        const v = reg(r0) + 1;
        setReg(r0, v);
        this.setFlags(v, this.flags.c);
        break;
      }
      case 'DEC': {
        const v = reg(r0) - 1;
        setReg(r0, v);
        this.setFlags(v, this.flags.c);
        break;
      }
      case 'SHL': {
        const v = reg(r0);
        setReg(r0, v << 1);
        this.setFlags(reg(r0), (v & 0x80) !== 0);
        break;
      }
      case 'SHR': {
        const v = reg(r0);
        setReg(r0, v >> 1);
        this.setFlags(reg(r0), (v & 1) !== 0);
        break;
      }
      case 'JMP':
        jump(true);
        break;
      case 'JZ':
        jump(this.flags.z);
        break;
      case 'JNZ':
        jump(!this.flags.z);
        break;
      case 'JC':
        jump(this.flags.c);
        break;
      case 'JNC':
        jump(!this.flags.c);
        break;
      case 'CALL':
        push((this.pc >> 8) & 0xff);
        push(this.pc & 0xff);
        this.pc = addr;
        break;
      case 'RET': {
        const lo = pop();
        const hi = pop();
        this.pc = (hi << 8) | lo;
        break;
      }
      case 'PUSH':
        push(reg(r0));
        break;
      case 'POP':
        setReg(r0, pop());
        break;
      case 'OUT':
        units.add('display');
        this.output += String.fromCharCode(reg(r0));
        break;
      case 'IN': {
        units.add('keyboard');
        const key = this.keyboard.shift();
        if (key !== undefined) consumedKey = key;
        setReg(r0, key ?? 0);
        break;
      }
    }
    this.cycles += 1;
    return this.finish(undo, writes, consumedKey, start, text, phases, units);
  }

  private finish(
    undo: Undo,
    writes: Write[],
    consumedKey: number | null,
    pc: number,
    text: string,
    phases: string[],
    units: Set<'cpu' | 'ram' | 'display' | 'keyboard'>,
  ): { trace: Trace; undo: Undo } {
    const full: Undo = { ...undo, consumedKey, writes };
    return {
      undo: full,
      trace: { pc, text, phases: [...phases, this.halted ? 'halted' : 'next'], units: [...units] },
    };
  }

  /** Reverses one step using its undo record. */
  rewind(u: Undo): void {
    for (let i = u.writes.length - 1; i >= 0; i--) {
      const w = u.writes[i];
      if (w) this.mem.bytes[w.addr] = w.old;
    }
    this.pc = u.pc;
    this.sp = u.sp;
    u.regs.forEach((v, i) => {
      this.regs[i] = v;
    });
    this.flags = { ...u.flags };
    this.halted = u.halted;
    this.error = u.error;
    this.output = this.output.slice(0, u.outLength);
    if (u.consumedKey !== null) this.keyboard.unshift(u.consumedKey);
    this.cycles = Math.max(0, this.cycles - 1);
  }

  registerView(): Record<string, number> {
    const out: Record<string, number> = {};
    REG_NAMES.forEach((n, i) => {
      out[n] = this.regs[i] ?? 0;
    });
    return out;
  }
}
