/**
 * The cartridge does decimal arithmetic on bytes holding two digits, one per
 * nibble: 0x42 means forty-two. Results keep only their lowest two digits, so
 * 99 + 1 is 00 and 00 - 1 is 99.
 */

/** Reads a byte as a two-digit decimal number, 0 to 99. */
export function fromBcd(byte: number): number {
  return ((byte >> 4) * 10 + (byte & 0x0f)) % 100;
}

/** Writes a number as a two-digit byte, wrapping into 0 to 99. */
export function toBcd(value: number): number {
  const wrapped = ((value % 100) + 100) % 100;
  return (Math.floor(wrapped / 10) << 4) | (wrapped % 10);
}

export function bcdAdd(a: number, b: number): number {
  return toBcd(fromBcd(a) + fromBcd(b));
}

export function bcdSubtract(a: number, b: number): number {
  return toBcd(fromBcd(a) - fromBcd(b));
}
