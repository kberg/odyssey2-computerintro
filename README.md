# Computer Intro!

An emulator for the computer inside the Odyssey 2 *Computer Intro!* cartridge.
It replaces a Java version from 2009, which is on the `java` branch.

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

### In the browser

```
oci run samples/message.oci --web
```

This opens a page that is already playing the program, with the cartridge's own
graphics and a buzzer. Browsers keep the buzzer silent until you click or type.

Typing goes to the program. The page restarts whenever you save the file, so you
can edit it in one window and watch it in the other.

It is also a debugger. Click a step number to pause there. F8 pauses and runs, and
F10 runs one step.

### In a script

Piping in the keys runs at full speed and prints the final screen:

```
echo 78 | oci run samples/addition-b.oci
```

## Development

```
npm test
npm run typecheck
```

The emulator is in `src/core`, which does no I/O. The command line is in `src/cli`,
along with the server for the page, which is in `src/web`. The server removes the
types from the TypeScript as it sends it.

## Programs

Programs are text files, in the cartridge's assembly language, hex, or a mix.
The ones in `samples` are from the manual. This is Creepy Crawler:

```
      LDV.0.3A    ; A man
      LDV.1.0C    ; A blank
      LDV.B.00    ; Register B is the screen position

loop: OUT.0
      OUT.1
      SIG
      RND
      UNP.B       ; Move somewhere random
      GTO.loop
```

`loop:` is a label. It names the step after it, and can be used wherever an
instruction takes a two-digit value. The cartridge doesn't have labels: there, the
last line is `GTO.06`, which works here too.

Labels are letters, digits and `_`, and their case matters. A label can't be two
hex digits, like `ad`.

The same program in hex is `603A 610C 6B00 C0 C1 05 08 BB 1206`.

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
* In the browser, each buzz ends with a tenth of a second of silence.
* It runs 1000 steps per second. The console's speed is unknown.
* A byte that isn't an instruction stops the program.
