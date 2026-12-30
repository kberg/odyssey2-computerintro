# Computer Intro!

An emulator for the computer inside the Odyssey 2 *Computer Intro!* cartridge.
It replaces a Java version from 2009, which is in the git history up to 1e0c01c.

## Playing

```
npm install
npm link
oci run samples/message.oci
```

`npm link` puts `oci` on your path. Without it, use `src/cli/main.ts` instead.
It needs Node 24 or later, which runs TypeScript directly. There is no build.

Type to press keys, and Ctrl-C to quit. `*` is the times key, Enter is ENTER, and
Backspace is CLEAR. `--speed` sets the number of steps per second.

Piping in the keys runs at full speed and prints the final screen:

```
echo 78 | oci run samples/addition-b.oci
```

## Development

```
npm test
npm run typecheck
```

The emulator is in `src/core`, which does no I/O. The command line is in `src/cli`.

## Programs

Programs are text files of hex bytes, with `;` for comments. The ones in
`samples` are from the cartridge's manual.

## Behavior

The [manual](https://www.odyssey2.info/library) describes the instructions.
These are the parts it leaves out.

Verified on a console:

* `MOV` increments register C. The Message program depends on it.
* The console needs a `NOP` after three outputs in a row. The emulator doesn't.

Assumed:

* Subtracting below 00 wraps to 99. Multiplying by 0 or 1 depends on it.
* `PAK` uses only the low digit of each register.
* `PAK.F`, `UNP.F` pair register F with register 0.
* Output past the right edge wraps around. On a console it looks odd.
* It runs 1000 steps per second. The console's speed is unknown.
* A byte that isn't an instruction stops the program.
