/**
 * The cartridge's character set. A symbol's index is its code, and the same
 * codes are produced by the keyboard. The glyphs from 0x2F up are the nearest
 * text equivalents of the cartridge's graphics.
 */
const SYMBOLS: readonly string[] = [
  // 00
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ':', '$', ' ', '?', 'L', 'P',
  // 10
  '+', 'W', 'E', 'R', 'T', 'U', 'I', 'O', 'Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K',
  // 20
  'A', 'Z', 'X', 'C', 'V', 'B', 'M', '.', '-', '×', '÷', '=', 'Y', 'N', '/', '█',
  // 30: ten, ball, four men, arrow, tree, stairs up, stairs down, man facing
  // front, backslash, submarine, airplane, ship
  '⑩', '●', '☺', '☺', '☻', '☻', '→', '♠', '◢', '◣', '☺', '\\', '⊥', '✈', '⛴',
];

export const SYMBOL_COUNT = SYMBOLS.length;

export const BLANK = 0x0c;

/** Keys on a modern keyboard that stand in for ones only the Odyssey 2 has. */
const KEY_ALIASES: Readonly<Record<string, number>> = {
  '*': 0x29, // times
};

/** The highest code the keyboard produces (ENTER). */
const LAST_KEY = 0x2f;

/** Returns text for a symbol, or '�' if the code is past the character set. */
export function symbolText(code: number): string {
  return SYMBOLS[code] ?? '�';
}

/** Returns the key code for a typed character, or undefined if no key matches. */
export function keyCode(char: string): number | undefined {
  const upper = char.toUpperCase();
  const alias = KEY_ALIASES[upper];
  if (alias !== undefined) {
    return alias;
  }
  const code = SYMBOLS.indexOf(upper);
  return code >= 0 && code <= LAST_KEY ? code : undefined;
}
