// Two-pass assembler for EVO-8. Pass one assigns addresses to labels; pass two encodes instructions.
// Syntax: `label:`, `; comment`, `MOV A, B`, `LD A, [0x1000]`, `JMP loop`, and directives `.org`, `.byte`, `.word`.

import { opByName, regIndex, sizeOf, type Format } from './isa';

export class AsmError extends Error {
  constructor(
    readonly line: number,
    message: string,
  ) {
    super(`line ${line}: ${message}`);
  }
}

export interface Segment {
  readonly addr: number;
  readonly data: number[];
}

export interface Program {
  readonly segments: readonly Segment[];
  readonly symbols: Readonly<Record<string, number>>;
  /** instruction address -> source line (1-based) */
  readonly lines: ReadonlyMap<number, number>;
  readonly entry: number;
}

interface Item {
  readonly line: number;
  readonly addr: number;
  readonly kind: 'op' | 'byte' | 'word';
  readonly op?: string;
  readonly args: string[];
  readonly values?: number[];
}

function parseNumber(text: string, line: number, symbols?: Record<string, number>): number {
  const t = text.trim();
  const ch = /^'(.)'$/.exec(t);
  if (ch?.[1]) return ch[1].charCodeAt(0);
  if (/^-?0x[0-9a-f]+$/i.test(t)) return parseInt(t, 16);
  if (/^0b[01]+$/i.test(t)) return parseInt(t.slice(2), 2);
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(t)) {
    if (!symbols) return 0;
    const v = symbols[t];
    if (v === undefined) throw new AsmError(line, `unknown label "${t}"`);
    return v;
  }
  throw new AsmError(line, `bad number "${t}"`);
}

function parseAddressOperand(text: string, line: number, symbols?: Record<string, number>): number {
  const m = /^\[(.*)\]$/.exec(text.trim());
  if (!m) throw new AsmError(line, `expected [address], got "${text}"`);
  const v = parseNumber(m[1] ?? '', line, symbols);
  if (v < 0 || v > 0xffff) throw new AsmError(line, `address out of range: ${v}`);
  return v;
}

function splitArgs(rest: string): string[] {
  return rest.trim() === '' ? [] : rest.split(',').map((s) => s.trim());
}

function encodeOp(item: Item, symbols: Record<string, number>): number[] {
  const op = opByName(item.op ?? '');
  if (!op) throw new AsmError(item.line, `unknown instruction "${item.op}"`);
  const need = (n: number): void => {
    if (item.args.length !== n) throw new AsmError(item.line, `${op.name} expects ${n} operand(s)`);
  };
  const reg = (text: string | undefined): number => {
    const r = regIndex(text ?? '');
    if (r < 0) throw new AsmError(item.line, `expected a register (A, B, C or D), got "${text ?? ''}"`);
    return r;
  };
  const imm8 = (text: string | undefined): number => {
    const v = parseNumber(text ?? '', item.line, symbols);
    if (v < -128 || v > 255) throw new AsmError(item.line, `value out of 8-bit range: ${v}`);
    return v & 0xff;
  };
  const addr16 = (text: string | undefined): number => {
    const v = parseNumber(text ?? '', item.line, symbols);
    if (v < 0 || v > 0xffff) throw new AsmError(item.line, `address out of range: ${v}`);
    return v;
  };
  const f: Format = op.fmt;
  switch (f) {
    case '-':
      need(0);
      return [op.code];
    case 'r':
      need(1);
      return [op.code, reg(item.args[0])];
    case 'rr':
      need(2);
      return [op.code, (reg(item.args[0]) << 4) | reg(item.args[1])];
    case 'ri':
      need(2);
      return [op.code, reg(item.args[0]), imm8(item.args[1])];
    case 'a': {
      need(1);
      const a = addr16(item.args[0]);
      return [op.code, a & 0xff, a >> 8];
    }
    case 'ra': {
      need(2);
      const r = reg(item.args[0]);
      const a = parseAddressOperand(item.args[1] ?? '', item.line, symbols);
      return [op.code, r, a & 0xff, a >> 8];
    }
  }
}

export function assemble(source: string): Program {
  const items: Item[] = [];
  const symbols: Record<string, number> = {};
  const origins: number[] = [];
  let addr = 0;

  // Pass 1: addresses and labels.
  source.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    let text = raw.replace(/;.*$/, '').trim();
    for (;;) {
      const lab = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(text);
      if (!lab) break;
      const name = lab[1] ?? '';
      if (name in symbols) throw new AsmError(line, `label "${name}" defined twice`);
      symbols[name] = addr;
      text = lab[2] ?? '';
    }
    if (text === '') return;
    const sp = /^(\S+)\s*(.*)$/.exec(text);
    const head = (sp?.[1] ?? '').toLowerCase();
    const rest = sp?.[2] ?? '';
    if (head === '.org') {
      const v = parseNumber(rest, line);
      if (v < 0 || v > 0xffff) throw new AsmError(line, '.org out of range');
      addr = v;
      origins.push(v);
      return;
    }
    if (head === '.byte') {
      const values = splitArgs(rest).map((a) => parseNumber(a, line));
      values.forEach((v) => {
        if (v < -128 || v > 255) throw new AsmError(line, `.byte out of range: ${v}`);
      });
      items.push({ line, addr, kind: 'byte', args: [], values: values.map((v) => v & 0xff) });
      addr += values.length;
      return;
    }
    if (head === '.word') {
      const values = splitArgs(rest).map((a) => parseNumber(a, line));
      const bytes: number[] = [];
      values.forEach((v) => bytes.push(v & 0xff, (v >> 8) & 0xff));
      items.push({ line, addr, kind: 'word', args: [], values: bytes });
      addr += bytes.length;
      return;
    }
    const op = opByName(head);
    if (!op) throw new AsmError(line, `unknown instruction "${sp?.[1] ?? ''}"`);
    items.push({ line, addr, kind: 'op', op: head, args: splitArgs(rest) });
    addr += sizeOf(op.fmt);
    if (addr > 0x10000) throw new AsmError(line, 'program runs past the end of memory');
  });

  // Pass 2: encode, grouping consecutive bytes into segments.
  const segments: Segment[] = [];
  const lines = new Map<number, number>();
  let current: Segment | null = null;
  const emit = (at: number, bytes: number[]): void => {
    if (!current || current.addr + current.data.length !== at) {
      current = { addr: at, data: [] };
      segments.push(current);
    }
    current.data.push(...bytes);
  };
  for (const item of items) {
    if (item.kind === 'op') {
      lines.set(item.addr, item.line);
      emit(item.addr, encodeOp(item, symbols));
    } else {
      emit(item.addr, item.values ?? []);
    }
  }
  const entry = symbols['start'] ?? origins[0] ?? 0;
  return { segments, symbols, lines, entry };
}
