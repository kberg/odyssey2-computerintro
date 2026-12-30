import type {ProgramInfo} from '../cli/serve.ts';
import {assembleWithLines} from '../core/assembler.ts';
import {Computer, REGISTER_COUNT, SCREEN_WIDTH} from '../core/computer.ts';
import {keyCode, SYMBOL_COUNT, symbolText} from '../core/symbols.ts';
import {Buzzer} from './buzzer.ts';
import {glyph, GLYPH_HEIGHT, GLYPH_WIDTH} from './font.ts';
import {Player, type Status} from './player.ts';

/** Pixels around the edge of the screen. */
const MARGIN = 6;
/** The longest time to catch up on, after the page was in the background. */
const MAX_FRAME_MS = 100;
const SPEEDS = [2, 10, 100, 1000, 10_000];

const KEYS: Readonly<Record<string, number>> = {
  Enter: 0x2f,
  Backspace: 0x2e, // CLEAR
};

const STATUS_TEXT: Readonly<Record<Status, string>> = {
  running: 'Running',
  waiting: 'Press a key',
  paused: 'Paused',
  halted: 'Halted',
  illegal: 'Stopped: not an instruction',
};

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const canvas = element<HTMLCanvasElement>('screen');
const runButton = element<HTMLButtonElement>('run');
const speedMenu = element<HTMLSelectElement>('speed');
const errorText = element('error');
const statusText = element('status');
const sourceList = element('source');

const buzzer = new Buzzer();

let player: Player | undefined;
/** The source line of each step. */
let lines: number[] = [];
/** Kept by line, so that they last when the file is saved. */
const breakpoints = new Set<number>();

// ---- Loading

async function load(): Promise<void> {
  const response = await fetch('/program');
  if (!response.ok) {
    showError(await response.text());
    return;
  }
  const info = await response.json() as ProgramInfo;
  document.title = info.name;
  element('name').textContent = info.name;

  // Keeps the speed chosen on the page when the file is saved.
  const speed = Number(speedMenu.value) || info.speed;
  player = undefined;
  lines = [];
  showError('');
  try {
    const assembly = assembleWithLines(info.source);
    const computer = new Computer();
    computer.load(assembly.bytes);
    lines = assembly.lines;
    player = new Player(computer, speed);
  } catch (e) {
    showError((e as Error).message);
  }
  showSource(info.source);
  showSpeeds(speed);
  updateBreakpoints();
}

function showError(message: string): void {
  errorText.textContent = message;
  errorText.hidden = message === '';
}

function showSpeeds(current: number): void {
  const speeds = [...new Set([...SPEEDS, current])].sort((a, b) => a - b);
  speedMenu.replaceChildren(...speeds.map((speed) =>
    new Option(`${speed.toLocaleString()} steps/s`, String(speed), false, speed === current)));
}

function showSource(source: string): void {
  sourceList.replaceChildren(...source.trimEnd().split('\n').map((text, index) => {
    const line = index + 1;
    const item = document.createElement('li');

    const step = lines.indexOf(line);
    if (step >= 0) {
      const button = document.createElement('button');
      button.textContent = String(step).padStart(2, '0');
      button.title = 'Pause here';
      button.setAttribute('aria-label', `Pause at step ${button.textContent}`);
      button.onclick = () => {
        if (!breakpoints.delete(line)) {
          breakpoints.add(line);
        }
        updateBreakpoints();
      };
      item.append(button);
    } else {
      const gap = document.createElement('button');
      gap.disabled = true;
      gap.ariaHidden = 'true';
      item.append(gap);
    }

    const [code = ''] = text.split(';', 1);
    const codeText = document.createElement('code');
    const comment = document.createElement('span');
    comment.className = 'comment';
    comment.textContent = text.slice(code.length);
    codeText.append(code, comment);
    item.append(codeText);
    return item;
  }));
}

function updateBreakpoints(): void {
  const steps = [...breakpoints].map((line) => lines.indexOf(line)).filter((step) => step >= 0);
  if (player !== undefined) {
    player.breakpoints = new Set(steps);
  }
  Array.from(sourceList.children).forEach((item, index) => {
    item.firstElementChild!.ariaPressed = String(breakpoints.has(index + 1));
  });
}

// ---- Drawing

function drawScreen(screen: ArrayLike<number>): void {
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#e6e3da';
  for (let position = 0; position < SCREEN_WIDTH; position++) {
    glyph(screen[position] ?? 0x0c).forEach((row, y) => {
      for (let x = 0; x < GLYPH_WIDTH; x++) {
        if (row & (0x80 >> x)) {
          context.fillRect(MARGIN + position * GLYPH_WIDTH + x, MARGIN + y, 1, 1);
        }
      }
    });
  }
}

const hex = (value: number): string => value.toString(16).toUpperCase().padStart(2, '0');

/** Builds the table of registers, and returns a function to refresh it. */
function buildState(): (computer: Computer) => void {
  const table = element<HTMLTableElement>('state');
  const addRow = (name: string): [HTMLElement, HTMLElement] => {
    const row = table.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = name;
    const symbol = document.createElement('td');
    symbol.className = 'symbol';
    const value = document.createElement('td');
    row.append(heading, symbol, value);
    return [value, symbol];
  };
  const [step] = addRow('Next step');
  const [returnStep] = addRow('Return step');
  const accumulator = addRow('Accumulator');
  const registers = Array.from({length: REGISTER_COUNT}, (_, r) =>
    addRow(`Register ${r.toString(16).toUpperCase()}`));

  const show = ([value, symbol]: [HTMLElement, HTMLElement], byte: number): void => {
    value.textContent = hex(byte);
    symbol.textContent = byte < SYMBOL_COUNT ? symbolText(byte) : '';
  };
  return (computer) => {
    step.textContent = String(computer.programCounter).padStart(2, '0');
    returnStep.textContent = String(computer.returnAddress).padStart(2, '0');
    show(accumulator, computer.accumulator);
    registers.forEach((cells, r) => show(cells, computer.registers[r]!));
  };
}

let currentItem: Element | undefined;

/** Marks the line about to run, unless it is changing too fast to follow. */
function showCurrentLine(status: Status | undefined): void {
  const follow = player !== undefined && (status !== 'running' || player.speed <= 10);
  const line = follow ? lines[player!.computer.programCounter] : undefined;
  const item = line === undefined ? undefined : sourceList.children[line - 1];
  if (item !== currentItem) {
    currentItem?.classList.remove('current');
    item?.classList.add('current');
    item?.scrollIntoView({block: 'nearest'});
    currentItem = item;
  }
}

const showState = buildState();
let lastFrame = performance.now();

function frame(now: number): void {
  player?.advance(Math.min(now - lastFrame, MAX_FRAME_MS));
  lastFrame = now;

  const status = player?.status;
  drawScreen(player?.computer.screen ?? []);
  if (player !== undefined) {
    showState(player.computer);
  }
  showCurrentLine(status);
  statusText.textContent = status === undefined ? '' : STATUS_TEXT[status];
  runButton.textContent = status === 'paused' ? 'Run' : 'Pause';
  buzzer.on = player?.buzzing ?? false;
  requestAnimationFrame(frame);
}

// ---- Controls

function togglePause(): void {
  if (player?.status === 'paused') {
    player.resume();
  } else {
    player?.pause();
  }
}

runButton.onclick = togglePause;
element('step').onclick = () => player?.step();
element('restart').onclick = () => player?.restart();
speedMenu.onchange = () => {
  if (player !== undefined) {
    player.speed = Number(speedMenu.value);
  }
};

// Typing always goes to the program, so controls give up the focus when a mouse
// uses them. They keep it for someone using Tab, whose Enter and space press them.
document.addEventListener('click', (e) => {
  buzzer.unlock();
  if (e.detail > 0 && e.target instanceof HTMLButtonElement) {
    e.target.blur();
  }
});
speedMenu.addEventListener('change', () => speedMenu.blur());

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }
  if (e.key === 'F8' || e.key === 'F10') {
    e.preventDefault();
    if (e.key === 'F8') {
      togglePause();
    } else {
      player?.step();
    }
    return;
  }
  const onControl = e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement;
  if (onControl && (e.key === 'Enter' || e.key === ' ' || e.target === speedMenu)) {
    return;
  }
  const code = KEYS[e.key] ?? (e.key.length === 1 ? keyCode(e.key) : undefined);
  if (code !== undefined) {
    e.preventDefault(); // Space scrolls, and / searches in some browsers.
    buzzer.unlock();
    player?.pressKey(code);
  }
});

canvas.width = SCREEN_WIDTH * GLYPH_WIDTH + 2 * MARGIN;
canvas.height = GLYPH_HEIGHT + 2 * MARGIN;
new EventSource('/saves').onmessage = () => void load();
await load();
requestAnimationFrame(frame);
