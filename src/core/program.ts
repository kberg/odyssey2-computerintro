/**
 * Reads a program written as hex bytes.
 *
 * Bytes may be run together or separated by spaces, commas or newlines.
 * A semicolon starts a comment that runs to the end of the line.
 */
export function parseHex(source: string): Uint8Array {
  const bytes: number[] = [];
  source.split('\n').forEach((line, index) => {
    const code = line.replace(/;.*/, '');
    for (const word of code.split(/[\s,]+/).filter((w) => w !== '')) {
      if (!/^([0-9a-f]{2})+$/i.test(word)) {
        throw new Error(`Line ${index + 1}: "${word}" is not a sequence of two-digit hex bytes`);
      }
      for (let i = 0; i < word.length; i += 2) {
        bytes.push(parseInt(word.slice(i, i + 2), 16));
      }
    }
  });
  return Uint8Array.from(bytes);
}
