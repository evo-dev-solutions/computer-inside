// 64 KB of RAM with a write log, so the debugger can undo every change a step made.

export const MEM_SIZE = 0x10000;

export interface Write {
  readonly addr: number;
  readonly old: number;
}

export class Memory {
  readonly bytes = new Uint8Array(MEM_SIZE);

  read(addr: number): number {
    return this.bytes[addr & 0xffff] ?? 0;
  }

  /** Writes a byte and returns the change so it can be undone. */
  write(addr: number, value: number): Write {
    const a = addr & 0xffff;
    const old = this.bytes[a] ?? 0;
    this.bytes[a] = value & 0xff;
    return { addr: a, old };
  }

  load(addr: number, data: readonly number[]): void {
    data.forEach((v, i) => {
      this.bytes[(addr + i) & 0xffff] = v & 0xff;
    });
  }
}
