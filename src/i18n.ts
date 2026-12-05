// English is the default. French is available with ?lang=fr, from the switch, or from the saved choice.

export type Lang = 'en' | 'fr';

const DICTS: Record<Lang, Record<string, string>> = {
  en: {
    title: 'ComputerInside',
    tagline: 'A real (tiny) processor, from the inside: fetch, decode, execute.',
    notice: 'Educational CPU. EVO-8 is invented for teaching: 8-bit, four registers, 64 KB of RAM. It is not any real chip.',
    langSwitch: 'FR',
    langLabel: 'Language',
    skip: 'Skip to content',
    stepCpu: 'Machine',
    stepCpuHelp: 'The parts of the computer. The highlighted unit is the one the last instruction used.',
    unitCpu: 'CPU',
    unitRam: 'RAM',
    unitDisplay: 'Display',
    unitKeyboard: 'Keyboard',
    stepEditor: 'Assembly',
    stepEditorHelp: 'Write EVO-8 assembly. Labels end with a colon; ; starts a comment.',
    examples: 'Example',
    loadExample: 'Load',
    line: 'Line',
    assemble: 'Assemble',
    step: 'Step',
    stepBack: 'Step back',
    run: 'Run',
    reset: 'Reset',
    breakpoint: 'Breakpoint at this line',
    stepRegs: 'Registers and flags',
    regPc: 'PC',
    regSp: 'SP',
    flags: 'Flags',
    stepMem: 'Memory',
    stepMemHelp: 'Hexadecimal dump of the first 256 bytes, then the stack page.',
    stepOut: 'Output',
    stepTrace: 'Last instruction',
    noProgram: 'Assemble a program to start.',
    halted: 'Halted',
    running: 'Stopped',
    stopBreakpoint: 'Stopped at a breakpoint, before 0x{addr}.',
    assembled: 'Assembled. Entry point 0x{addr}.',
    stopBudget: 'Stopped: step limit reached (the program may loop forever).',
    stopHalt: 'Program finished.',
    stopError: 'Error: ',
    challenges: 'Challenges',
    challengesHelp: 'Write a program that meets the goal, then check it.',
    check: 'Check my program',
    passed: 'Passed in {n} steps.',
    failed: 'Not yet. Output: ',
    keyboardLabel: 'Keyboard input (characters for IN)',
    keyboardSend: 'Send',
    onboardTitle: 'Welcome to ComputerInside',
    onboardBody:
      'Assemble an example, press Step, and watch the instruction travel through the fetch, decode and execute phases. Step back to undo any instruction.',
    onboardClose: 'Got it',
  },
  fr: {
    title: 'ComputerInside',
    tagline: 'Un vrai (petit) processeur, de l’intérieur : chercher, décoder, exécuter.',
    notice:
      'CPU pédagogique. EVO-8 est inventé pour l’enseignement : 8 bits, quatre registres, 64 Ko de RAM. Ce n’est pas une puce réelle.',
    langSwitch: 'EN',
    langLabel: 'Langue',
    skip: 'Aller au contenu',
    stepCpu: 'Machine',
    stepCpuHelp: 'Les parties de l’ordinateur. L’unité en surbrillance est celle qu’a utilisée la dernière instruction.',
    unitCpu: 'CPU',
    unitRam: 'RAM',
    unitDisplay: 'Écran',
    unitKeyboard: 'Clavier',
    stepEditor: 'Assembleur',
    stepEditorHelp: 'Écrivez de l’assembleur EVO-8. Les étiquettes finissent par deux-points ; ; commence un commentaire.',
    examples: 'Exemple',
    loadExample: 'Charger',
    line: 'Ligne',
    assemble: 'Assembler',
    step: 'Pas à pas',
    stepBack: 'Pas en arrière',
    run: 'Exécuter',
    reset: 'Réinitialiser',
    breakpoint: 'Point d’arrêt sur cette ligne',
    stepRegs: 'Registres et drapeaux',
    regPc: 'PC',
    regSp: 'SP',
    flags: 'Drapeaux',
    stepMem: 'Mémoire',
    stepMemHelp: 'Vidage hexadécimal des 256 premiers octets, puis la page de pile.',
    stepOut: 'Sortie',
    stepTrace: 'Dernière instruction',
    noProgram: 'Assemblez un programme pour commencer.',
    halted: 'Arrêté',
    running: 'Arrêt',
    stopBreakpoint: 'Arrêt sur un point d’arrêt, avant 0x{addr}.',
    assembled: 'Assemblé. Point d’entrée 0x{addr}.',
    stopBudget: 'Arrêt : limite de pas atteinte (le programme boucle peut-être).',
    stopHalt: 'Programme terminé.',
    stopError: 'Erreur : ',
    challenges: 'Défis',
    challengesHelp: 'Écrivez un programme qui atteint le but, puis vérifiez-le.',
    check: 'Vérifier mon programme',
    passed: 'Réussi en {n} pas.',
    failed: 'Pas encore. Sortie : ',
    keyboardLabel: 'Saisie clavier (caractères pour IN)',
    keyboardSend: 'Envoyer',
    onboardTitle: 'Bienvenue dans ComputerInside',
    onboardBody:
      'Assemblez un exemple, appuyez sur Pas à pas et suivez l’instruction dans les phases chercher, décoder et exécuter. Revenez en arrière pour annuler une instruction.',
    onboardClose: 'Compris',
  },
};

const KEY = 'computer-inside:lang';
let current: Lang = 'en';
const listeners: Array<() => void> = [];

export function detectLang(search = location.search, stored = safeGet()): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (q === 'fr' || q === 'en') return q;
  if (stored === 'fr' || stored === 'en') return stored;
  return 'en';
}

function safeGet(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setLang(l: Lang): void {
  current = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // storage may be blocked; the choice then lasts for this page only
  }
  document.documentElement.lang = l;
  listeners.forEach((fn) => fn());
}

export function lang(): Lang {
  return current;
}

export function onLang(fn: () => void): void {
  listeners.push(fn);
}

export function t(key: string, vars: Record<string, string | number> = {}): string {
  let s = DICTS[current][key] ?? DICTS.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Translates every element with data-i18n (text) and data-i18n-attr="attr:key;attr:key" (attributes). */
export function applyStatic(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset['i18n'] ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((el) => {
    for (const pair of (el.dataset['i18nAttr'] ?? '').split(';')) {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr, t(key));
    }
  });
}

/** Dictionary keys are identical in both languages; the unit tests check it. */
export const KEYS = Object.keys(DICTS.en);
export const DICT_FOR_TESTS = DICTS;
