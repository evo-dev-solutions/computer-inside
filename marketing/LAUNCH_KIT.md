# Launch kit (drafts, never auto-posted)

Each block is a draft for a human to review and post by hand.

## One-line description

ComputerInside: write assembly for an invented 8-bit CPU, step it, rewind it and solve challenges, all in the browser.

## Short post (English)

I built ComputerInside, an open-source page where you write assembly for a small invented 8-bit processor, step through each instruction, and rewind to any earlier state. Live: https://evo-dev-solutions.netlify.app/computer-inside/ Code: https://github.com/evo-dev-solutions/computer-inside

## Short post (French)

J'ai publié ComputerInside, une page open source où l'on écrit de l'assembleur pour un petit processeur 8 bits inventé, qu'on exécute pas à pas et qu'on peut remonter dans le temps. En ligne : https://evo-dev-solutions.netlify.app/computer-inside/ Code : https://github.com/evo-dev-solutions/computer-inside

## Talking points

- Zero runtime dependencies; the assembler, CPU and debugger are plain TypeScript with unit tests.
- Rewind restores registers, flags, memory, output and keyboard input exactly.
- Honest about the scope: a teaching machine, not a real chip.
