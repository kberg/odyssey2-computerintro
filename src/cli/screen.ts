import type {Computer} from '../core/computer.ts';
import {symbolText} from '../core/symbols.ts';

export function screenText(computer: Computer): string {
  return Array.from(computer.screen, symbolText).join('');
}
