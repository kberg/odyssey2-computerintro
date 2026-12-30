/**
 * The cartridge's character graphics, by symbol code. Each is seven rows of
 * eight pixels, one byte per row, with the leftmost pixel in the high bit.
 */
const BITMAPS: readonly string[] = [
  '7cc6c6c6c6c67c', // 00 0
  '1838181818183c', // 01 1
  '3c660c1830607e', // 02 2
  '7cc6063c06c67c', // 03 3
  'ccccccfe0c0c0c', // 04 4
  'fec0c07c06c67c', // 05 5
  '7cc6c0fcc6c67c', // 06 6
  'fe060c183060c0', // 07 7
  '7cc6c67cc6c67c', // 08 8
  '7cc6c67e06c67c', // 09 9
  '00181800181800', // 0A :
  '187e587e1a7e18', // 0B $
  '00000000000000', // 0C space
  '7cc60c18180018', // 0D ?
  'c0c0c0c0c0c0fe', // 0E L
  'f8c6c6f8c0c0c0', // 0F P
  '0018187e181800', // 10 +
  'c6c6c6d6feeec6', // 11 W
  'fec0c0fcc0c0fe', // 12 E
  'fcc6c6f8d8ccc6', // 13 R
  '7e181818181818', // 14 T
  'c6c6c6c6c6c67c', // 15 U
  '3c18181818183c', // 16 I
  '7cc6c6c6c6c67c', // 17 O
  '7cc6c6c6decc76', // 18 Q
  '7cc6c07c06c67c', // 19 S
  'fcc6c6c6c6c6fc', // 1A D
  'fec0c0fcc0c0c0', // 1B F
  '7cc6c0c0cec67e', // 1C G
  'c6c6c6fec6c6c6', // 1D H
  '0606060606c67c', // 1E J
  'c6ccd8f0d8ccc6', // 1F K
  '386cc6c6fec6c6', // 20 A
  '7e060c1830607e', // 21 Z
  'c6c67c387cc6c6', // 22 X
  '7cc6c0c0c0c67c', // 23 C
  'c6c6c6c6c66c38', // 24 V
  'fcc6c6fcc6c6fc', // 25 B
  'c6eefed6c6c6c6', // 26 M
  '00000000001818', // 27 .
  '0000007c000000', // 28 -
  '00663c183c6600', // 29 times operator
  '0018007e001800', // 2A division operator
  '00007e007e0000', // 2B equals
  '6666663c181818', // 2C Y
  'c6e6f6fedecec6', // 2D N
  '03060c183060c0', // 2E /
  'fefefefefefefe', // 2F block
  'cedbdbdbdbdbce', // 30 ten
  '00003c7e7e7e3c', // 31 ball
  '1c1c181e18181c', // 32 dude facing right
  '1c1c181e183426', // 33 dude walking right
  '1c1c0c3c0c1632', // 34 dude walking left
  '1c1c0c3c0c0c1c', // 35 dude facing left
  '00180cfe0c1800', // 36 arrow
  '183c7effff1818', // 37 tree
  '03070f1f3f7fff', // 38 stairs up
  'c0e0f0f8fcfeff', // 39 stairs down
  '383812feb8286c', // 3A dude facing front
  'c06030180c0603', // 3B \
  '0000181010ff7c', // 3C submarine
  '000363ffff1808', // 3D airplane
  '0000001038fe7c', // 3E ship
];

export const GLYPH_WIDTH = 8;
export const GLYPH_HEIGHT = 7;

function parse(bitmap: string): number[] {
  return bitmap.match(/../g)!.map((row) => parseInt(row, 16));
}

/**
 * Returns the rows of a symbol. Codes past the end of the character set show
 * damaged versions of real characters, as they do on the console, although not
 * the same ones.
 */
export function glyph(code: number): number[] {
  const rows = parse(BITMAPS[code % BITMAPS.length]!);
  return code < BITMAPS.length ? rows : [...rows.slice(1), 0];
}
