// EVO-8: an educational 8-bit CPU. Four 8-bit registers (A, B, C, D), a 16-bit program counter and stack pointer,
// and three flags (Z zero, N negative, C carry or borrow). Instructions are one to four bytes.

export const REG_NAMES = ['A', 'B', 'C', 'D'] as const;

/**
 * Operand formats:
 *  -   no operands                      (1 byte)
 *  r   one register                     (2 bytes: opcode, reg)
 *  rr  two registers, nibble-packed     (2 bytes: opcode, dst<<4 | src)
 *  ri  register and 8-bit immediate     (3 bytes: opcode, reg, imm)
 *  a   16-bit address                   (3 bytes: opcode, addr low, addr high)
 *  ra  register and 16-bit address      (4 bytes: opcode, reg, addr low, addr high)
 */
export type Format = '-' | 'r' | 'rr' | 'ri' | 'a' | 'ra';

export interface OpInfo {
  readonly name: string;
  readonly code: number;
  readonly fmt: Format;
}

export const OPS: readonly OpInfo[] = [
  { name: 'NOP', code: 0x00, fmt: '-' },
  { name: 'HALT', code: 0x01, fmt: '-' },
  { name: 'MOV', code: 0x02, fmt: 'rr' },
  { name: 'LDI', code: 0x03, fmt: 'ri' },
  { name: 'LD', code: 0x04, fmt: 'ra' },
  { name: 'ST', code: 0x05, fmt: 'ra' },
  { name: 'ADD', code: 0x06, fmt: 'rr' },
  { name: 'SUB', code: 0x07, fmt: 'rr' },
  { name: 'AND', code: 0x08, fmt: 'rr' },
  { name: 'OR', code: 0x09, fmt: 'rr' },
  { name: 'XOR', code: 0x0a, fmt: 'rr' },
  { name: 'CMP', code: 0x0b, fmt: 'rr' },
  { name: 'INC', code: 0x0c, fmt: 'r' },
  { name: 'DEC', code: 0x0d, fmt: 'r' },
  { name: 'SHL', code: 0x0e, fmt: 'r' },
  { name: 'SHR', code: 0x0f, fmt: 'r' },
  { name: 'JMP', code: 0x10, fmt: 'a' },
  { name: 'JZ', code: 0x11, fmt: 'a' },
  { name: 'JNZ', code: 0x12, fmt: 'a' },
  { name: 'JC', code: 0x13, fmt: 'a' },
  { name: 'JNC', code: 0x14, fmt: 'a' },
  { name: 'CALL', code: 0x15, fmt: 'a' },
  { name: 'RET', code: 0x16, fmt: '-' },
  { name: 'PUSH', code: 0x17, fmt: 'r' },
  { name: 'POP', code: 0x18, fmt: 'r' },
  { name: 'OUT', code: 0x19, fmt: 'r' },
  { name: 'IN', code: 0x1a, fmt: 'r' },
];

const BY_NAME = new Map(OPS.map((o) => [o.name, o]));
const BY_CODE = new Map(OPS.map((o) => [o.code, o]));

export function opByName(name: string): OpInfo | undefined {
  return BY_NAME.get(name.toUpperCase());
}

export function opByCode(code: number): OpInfo | undefined {
  return BY_CODE.get(code);
}

/** Total length in bytes of an instruction with the given format. */
export function sizeOf(fmt: Format): number {
  switch (fmt) {
    case '-':
      return 1;
    case 'r':
    case 'rr':
      return 2;
    case 'ri':
    case 'a':
      return 3;
    case 'ra':
      return 4;
  }
}

/** Index of a register name (case-insensitive), or -1 if the name is not a register. */
export function regIndex(name: string): number {
  return REG_NAMES.indexOf(name.toUpperCase() as (typeof REG_NAMES)[number]);
}

/** Human-readable form of one instruction, given its opcode and operand bytes. */
export function disassemble(code: number, operands: readonly number[]): string {
  const op = opByCode(code);
  if (!op) return `.byte 0x${code.toString(16).padStart(2, '0')}`;
  const reg = (i: number): string => REG_NAMES[i] ?? '?';
  const hex = (v: number, w: number): string => `0x${v.toString(16).padStart(w, '0')}`;
  switch (op.fmt) {
    case '-':
      return op.name;
    case 'r':
      return `${op.name} ${reg(operands[0] ?? 0)}`;
    case 'rr':
      return `${op.name} ${reg((operands[0] ?? 0) >> 4)}, ${reg((operands[0] ?? 0) & 0x0f)}`;
    case 'ri':
      return `${op.name} ${reg(operands[0] ?? 0)}, ${hex(operands[1] ?? 0, 2)}`;
    case 'a':
      return `${op.name} ${hex(((operands[1] ?? 0) << 8) | (operands[0] ?? 0), 4)}`;
    case 'ra':
      return `${op.name} ${reg(operands[0] ?? 0)}, [${hex(((operands[2] ?? 0) << 8) | (operands[1] ?? 0), 4)}]`;
  }
}
