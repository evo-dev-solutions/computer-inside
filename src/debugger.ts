// Run control over the CPU: step, run to a breakpoint, step back.

import type { Cpu, Undo } from './cpu';

export type StopReason = 'halt' | 'breakpoint' | 'budget' | 'error' | 'none';

export class Debugger {
  readonly breakpoints = new Set<number>();
  private history: Undo[] = [];
  static readonly MAX_HISTORY = 5000;

  constructor(readonly cpu: Cpu) {}

  reset(entry: number): void {
    this.cpu.reset(entry);
    this.history = [];
  }

  toggleBreakpoint(addr: number): boolean {
    if (this.breakpoints.has(addr)) {
      this.breakpoints.delete(addr);
      return false;
    }
    this.breakpoints.add(addr);
    return true;
  }

  /** Executes exactly one instruction. */
  stepOnce(): ReturnType<Cpu['step']> {
    const r = this.cpu.step();
    if (r) {
      this.history.push(r.undo);
      if (this.history.length > Debugger.MAX_HISTORY) this.history.shift();
    }
    return r;
  }

  /** Undoes the last instruction. Returns false when there is nothing to undo. */
  stepBack(): boolean {
    const u = this.history.pop();
    if (!u) return false;
    this.cpu.rewind(u);
    return true;
  }

  canRewind(): boolean {
    return this.history.length > 0;
  }

  /** Runs until halt, error, a breakpoint (checked before executing) or the step budget. */
  run(budget = 100000): { reason: StopReason; steps: number } {
    let steps = 0;
    let first = true;
    while (steps < budget) {
      if (!first && this.breakpoints.has(this.cpu.pc)) return { reason: 'breakpoint', steps };
      first = false;
      const r = this.stepOnce();
      if (!r) return { reason: this.cpu.error ? 'error' : 'halt', steps };
      steps++;
      if (this.cpu.halted) return { reason: this.cpu.error ? 'error' : 'halt', steps };
    }
    return { reason: 'budget', steps };
  }
}
