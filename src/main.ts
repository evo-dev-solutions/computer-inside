// Interface: assembler editor, machine view, registers, memory, output, debugger controls and challenges.

import { applyStatic, detectLang, lang, onLang, setLang, t } from './i18n';
import { assemble, AsmError, type Program } from './assembler';
import { Cpu, STACK_TOP, type Trace } from './cpu';
import { Debugger, type StopReason } from './debugger';
import { CHALLENGES, check, type Challenge } from './challenges';
import { EXAMPLES } from './examples';
import { REG_NAMES } from './isa';

interface State {
  cpu: Cpu;
  dbg: Debugger;
  program: Program | null;
  lastTrace: Trace | null;
  stop: StopReason | null;
  dirty: boolean;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node as T;
};

const hex = (v: number, w: number): string => v.toString(16).padStart(w, '0');

const cpu = new Cpu();
const state: State = {
  cpu,
  dbg: new Debugger(cpu),
  program: null,
  lastTrace: null,
  stop: null,
  dirty: true,
};

function setError(msg: string): void {
  $('error').textContent = msg;
}

function currentChallenge(): Challenge {
  const c = CHALLENGES[Number($<HTMLSelectElement>('challenge').value)] ?? CHALLENGES[0];
  if (!c) throw new Error('no challenges defined');
  return c;
}

function assembleNow(): boolean {
  try {
    const p = assemble($<HTMLTextAreaElement>('source').value);
    state.program = p;
    state.dbg.reset(p.entry);
    for (const seg of p.segments) cpu.mem.load(seg.addr, seg.data);
    state.lastTrace = null;
    state.stop = null;
    state.dirty = false;
    setError('');
    $('status').textContent = t('assembled', { addr: hex(p.entry, 4) });
    return true;
  } catch (e) {
    state.program = null;
    setError(e instanceof AsmError ? e.message : String(e));
    return false;
  }
}

function ensureProgram(): boolean {
  if (state.program && !state.dirty) return true;
  return assembleNow();
}

function doStep(): void {
  if (!ensureProgram()) return;
  const r = state.dbg.stepOnce();
  if (!r) {
    state.stop = cpu.error ? 'error' : 'halt';
    return render();
  }
  state.lastTrace = r.trace;
  state.stop = cpu.halted ? (cpu.error ? 'error' : 'halt') : null;
  render();
}

function doBack(): void {
  if (!state.dbg.stepBack()) return;
  state.lastTrace = null;
  state.stop = null;
  render();
}

function doRun(): void {
  if (!ensureProgram()) return;
  const r = state.dbg.run(100000);
  state.stop = r.reason;
  state.lastTrace = null;
  render();
}

function doReset(): void {
  state.dirty = true;
  if (assembleNow()) render();
}

function toggleBreakpoint(): void {
  if (!state.program) {
    assembleNow();
  }
  if (!state.program) return;
  const line = Number($<HTMLInputElement>('bp-line').value);
  let addr: number | null = null;
  for (const [a, l] of state.program.lines) if (l === line && (addr === null || a < addr)) addr = a;
  if (addr === null) {
    $('bp-state').textContent = '—';
    return;
  }
  state.dbg.toggleBreakpoint(addr);
  $('bp-state').textContent = [...state.dbg.breakpoints].map((a) => '0x' + hex(a, 4)).join(', ');
  render();
}

function renderMachine(): void {
  const units = new Set(state.lastTrace?.units ?? []);
  for (const [id, key] of [
    ['u-cpu', 'cpu'],
    ['u-ram', 'ram'],
    ['u-display', 'display'],
    ['u-keyboard', 'keyboard'],
  ] as const) {
    $(id).classList.toggle('on', units.has(key));
  }
  $('cpu-state').textContent = cpu.halted ? t('halted') : state.stop ? t('running') : '';
}

function renderRegs(): void {
  const box = $('regs');
  box.replaceChildren();
  const add = (name: string, value: string, on = false): void => {
    const d = document.createElement('div');
    d.className = 'reg' + (on ? ' flag-on' : '');
    const b = document.createElement('b');
    b.textContent = name;
    d.append(b, document.createTextNode(value));
    box.append(d);
  };
  REG_NAMES.forEach((n, i) => add(n, `0x${hex(cpu.regs[i] ?? 0, 2)}  (${cpu.regs[i] ?? 0})`));
  add(t('regPc'), `0x${hex(cpu.pc, 4)}`);
  add(t('regSp'), `0x${hex(cpu.sp, 4)}`);
  add('Z', cpu.flags.z ? '1' : '0', cpu.flags.z);
  add('N', cpu.flags.n ? '1' : '0', cpu.flags.n);
  add('C', cpu.flags.c ? '1' : '0', cpu.flags.c);
}

function renderTrace(): void {
  const box = $('trace');
  box.replaceChildren();
  const tr = state.lastTrace;
  if (!tr) {
    if (state.stop) {
      const p = document.createElement('p');
      p.textContent =
        state.stop === 'halt'
          ? t('stopHalt')
          : state.stop === 'breakpoint'
            ? t('stopBreakpoint', { addr: hex(cpu.pc, 4) })
            : state.stop === 'budget'
              ? t('stopBudget')
              : t('stopError') + (cpu.error ?? '');
      box.append(p);
    }
    return;
  }
  const head = document.createElement('p');
  head.textContent = `0x${hex(tr.pc, 4)}  ${tr.text}`;
  const list = document.createElement('ol');
  for (const phase of tr.phases) {
    const li = document.createElement('li');
    li.textContent = phase;
    list.append(li);
  }
  box.append(head, list);
}

function renderMemory(): void {
  const rows: string[] = [];
  for (let base = 0; base < 0x100; base += 16) {
    const bytes: string[] = [];
    for (let i = 0; i < 16; i++) bytes.push(hex(cpu.mem.read(base + i), 2));
    rows.push(`${hex(base, 4)}  ${bytes.join(' ')}`);
  }
  const stackRow: string[] = [];
  for (let i = 0; i < 16; i++) stackRow.push(hex(cpu.mem.read(STACK_TOP + i), 2));
  rows.push(`${hex(STACK_TOP, 4)}  ${stackRow.join(' ')}   ; stack`);
  const pre = $('memory');
  pre.textContent = rows.join('\n');
}

function renderOutput(): void {
  $('output').textContent = cpu.output;
}

function renderChallenge(): void {
  const c = currentChallenge();
  $('challenge-desc').textContent = lang() === 'fr' ? c.descFr : c.descEn;
}

function render(): void {
  renderMachine();
  renderRegs();
  renderTrace();
  renderMemory();
  renderOutput();
  $('bp-state').textContent = [...state.dbg.breakpoints].map((a) => '0x' + hex(a, 4)).join(', ');
}

function fillSelects(): void {
  const ex = $<HTMLSelectElement>('example');
  const prevEx = ex.value;
  ex.replaceChildren(...EXAMPLES.map((e, i) => new Option(lang() === 'fr' ? e.titleFr : e.titleEn, String(i))));
  ex.value = prevEx || '0';
  const ch = $<HTMLSelectElement>('challenge');
  const prevCh = ch.value;
  ch.replaceChildren(...CHALLENGES.map((c, i) => new Option(lang() === 'fr' ? c.titleFr : c.titleEn, String(i))));
  ch.value = prevCh || '0';
}

function bind(): void {
  $('assemble').addEventListener('click', () => {
    if (assembleNow()) render();
  });
  $('step').addEventListener('click', doStep);
  $('back').addEventListener('click', doBack);
  $('run').addEventListener('click', doRun);
  $('reset').addEventListener('click', doReset);
  $('load-example').addEventListener('click', () => {
    const ex = EXAMPLES[Number($<HTMLSelectElement>('example').value)] ?? EXAMPLES[0];
    if (!ex) return;
    $<HTMLTextAreaElement>('source').value = ex.source;
    state.dirty = true;
    if (assembleNow()) render();
  });
  $('source').addEventListener('input', () => {
    state.dirty = true;
  });
  $('bp-toggle').addEventListener('click', toggleBreakpoint);
  $('key-send').addEventListener('click', () => {
    const v = $<HTMLInputElement>('key').value;
    if (v.length > 0) cpu.keyboard.push(v.charCodeAt(0) & 0xff);
    $<HTMLInputElement>('key').value = '';
  });
  $('challenge').addEventListener('change', renderChallenge);
  $('check').addEventListener('click', () => {
    const c = currentChallenge();
    const v = check(c, $<HTMLTextAreaElement>('source').value);
    const out = $('challenge-result');
    out.className = 'status ' + (v.ok ? 'ok' : 'bad');
    out.textContent = v.ok
      ? t('passed', { n: v.steps })
      : t('failed') + JSON.stringify(v.output) + (v.reason !== 'halt' ? ` (${v.reason})` : '');
  });
  $('lang').addEventListener('click', () => setLang(lang() === 'en' ? 'fr' : 'en'));
  onLang(() => {
    applyStatic();
    fillSelects();
    renderChallenge();
    render();
  });
}

function boot(): void {
  setLang(detectLang());
  applyStatic();
  $<HTMLTextAreaElement>('source').value = EXAMPLES[0]?.source ?? '';
  fillSelects();
  renderChallenge();
  bind();
  assembleNow();
  render();
  const dlg = $<HTMLDialogElement>('onboard');
  if (!localStorage.getItem('computer-inside:onboarded') && typeof dlg.showModal === 'function') {
    dlg.showModal();
    dlg.addEventListener('close', () => {
      try {
        localStorage.setItem('computer-inside:onboarded', '1');
      } catch {
        // storage blocked: the dialog simply shows again
      }
    });
  }
  document.body.dataset['ready'] = 'true';
}

boot();
