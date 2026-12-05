// Graded tasks. A solution is any program; it passes when its output equals the expected text within the step budget.

import { assemble, type Program } from './assembler';
import { Cpu } from './cpu';
import { Debugger } from './debugger';

export interface Challenge {
  readonly id: string;
  readonly titleEn: string;
  readonly titleFr: string;
  readonly descEn: string;
  readonly descFr: string;
  readonly expected: string;
  readonly maxSteps: number;
}

export const CHALLENGES: readonly Challenge[] = [
  {
    id: 'hi',
    titleEn: 'Say hi',
    titleFr: 'Dire bonjour',
    descEn: 'Print the two characters H and I with OUT, then halt.',
    descFr: 'Affichez les deux caractères H et I avec OUT, puis arrêtez-vous.',
    expected: 'HI',
    maxSteps: 50,
  },
  {
    id: 'count',
    titleEn: 'Count to five',
    titleFr: 'Compter jusqu’à cinq',
    descEn: 'Print the digits 1 to 5 in order, separated by nothing, then halt. Use a loop.',
    descFr: 'Affichez les chiffres de 1 à 5 dans l’ordre, sans séparateur, puis arrêtez-vous. Utilisez une boucle.',
    expected: '12345',
    maxSteps: 500,
  },
  {
    id: 'sum',
    titleEn: 'Add two numbers',
    titleFr: 'Additionner deux nombres',
    descEn:
      'Add 7 and 5 with ADD, print the result as a character code, then halt. The result must be the character with code 12.',
    descFr:
      'Additionnez 7 et 5 avec ADD, affichez le résultat comme code de caractère, puis arrêtez-vous. Le résultat doit être le caractère de code 12.',
    expected: String.fromCharCode(12),
    maxSteps: 50,
  },
];

export interface Verdict {
  readonly ok: boolean;
  readonly output: string;
  readonly steps: number;
  readonly reason: string;
}

/** Loads a program into a fresh CPU and runs it under the challenge's budget. */
export function runProgram(program: Program, maxSteps: number): { cpu: Cpu; steps: number; reason: string } {
  const cpu = new Cpu();
  const dbg = new Debugger(cpu);
  dbg.reset(program.entry);
  for (const seg of program.segments) cpu.mem.load(seg.addr, seg.data);
  const result = dbg.run(maxSteps);
  return { cpu, steps: result.steps, reason: result.reason };
}

export function check(challenge: Challenge, source: string): Verdict {
  let program: Program;
  try {
    program = assemble(source);
  } catch (e) {
    return { ok: false, output: '', steps: 0, reason: e instanceof Error ? e.message : String(e) };
  }
  const { cpu, steps, reason } = runProgram(program, challenge.maxSteps);
  const ok = reason === 'halt' && cpu.output === challenge.expected;
  return { ok, output: cpu.output, steps, reason };
}
