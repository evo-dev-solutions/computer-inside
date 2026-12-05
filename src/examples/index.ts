// Example programs shown in the editor. Each prints something you can check by eye.

export interface Example {
  readonly id: string;
  readonly titleEn: string;
  readonly titleFr: string;
  readonly source: string;
}

export const EXAMPLES: readonly Example[] = [
  {
    id: 'hello',
    titleEn: 'Hello',
    titleFr: 'Bonjour',
    source: `; Print "Hello" one character at a time.
start:
    LDI A, 'H'
    OUT A
    LDI A, 'e'
    OUT A
    LDI A, 'l'
    OUT A
    LDI A, 'l'
    OUT A
    LDI A, 'o'
    OUT A
    HALT
`,
  },
  {
    id: 'fib',
    titleEn: 'Fibonacci',
    titleFr: 'Fibonacci',
    source: `; Print the first eight Fibonacci numbers as character codes (1 1 2 3 5 8 13 21).
; A holds the current value, B the next one, C the counter.
start:
    LDI A, 1
    LDI B, 1
    LDI C, 8
loop:
    OUT A
    MOV D, A
    ADD D, B        ; D = A + B
    MOV A, B
    MOV B, D
    DEC C
    JNZ loop
    HALT
`,
  },
  {
    id: 'stack',
    titleEn: 'Stack and subroutine',
    titleFr: 'Pile et sous-programme',
    source: `; Call a subroutine that prints "!" three times, using the stack for the counter.
start:
    LDI A, 3
    PUSH A
again:
    CALL bang
    POP A
    DEC A
    JZ done
    PUSH A
    JMP again
done:
    HALT

bang:
    LDI B, '!'
    MOV C, B
    OUT C
    RET
`,
  },
  {
    id: 'memory',
    titleEn: 'Memory',
    titleFr: 'Mémoire',
    source: `; Store a byte in RAM, read it back and print it.
start:
    LDI A, 'M'
    ST A, [0x0300]
    LDI A, 0
    LD B, [0x0300]
    MOV A, B
    OUT A
    HALT
`,
  },
];
