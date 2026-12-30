import { RULES, type GateIndex } from '../config';
import type { FigurineKind } from '../sim/physics';
import { TOY_NAMES, toyPicture } from './toys';
import type { HighScore, InitialsEntry } from '../rules/arcade';
import type { RunPhase } from '../rules/run';
import './hud.css';

export interface HudState {
  phase: RunPhase;
  /** Seconds to Last Call. */
  clock: number;
  /** Seconds left in sudden death. */
  grace: number;
  stock: number;
  initials: InitialsEntry | null;
  showingTable: boolean;
  canStart: boolean;
  scores: HighScore[];
  finalScore: number;
  now: number;
  /** Fever remains legible after its opening title card has cleared. */
  fever: boolean;
  multiplier: number;
  gate: GateIndex;
  hotGate: GateIndex;
  hotSeconds: number;
  canAim: boolean;
}

const GATE_NAMES = ['LEFT', 'CENTER', 'RIGHT'] as const;

/** Aiming at the HOT gate earns the existing tag; don't suggest a shot during an overlay or sweep. */
export function hotCue(gate: GateIndex, hotGate: GateIndex, seconds: number, canAim: boolean) {
  if (!canAim) return null;
  return {
    target: `HOT ${GATE_NAMES[hotGate]} x${RULES.hotMultiplier}`,
    seconds: Math.ceil(Math.max(0, seconds)),
    aligned: gate === hotGate,
  };
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The center banner keeps a QUAKE's reward legible without hiding sudden death. */
export function bannerFor(phase: RunPhase, fever: boolean, multiplier: number, grace: number): string {
  const suddenDeath = phase === 'suddenDeath' ? `OUT OF COINS ${Math.ceil(grace)}` : '';
  if (fever) return suddenDeath ? `QUAKE x${multiplier}! · ${suddenDeath}` : `QUAKE x${multiplier}!`;
  if (phase === 'lastCall') return 'LAST CALL!';
  if (suddenDeath) return suddenDeath;
  return phase === 'sweep' ? 'FINAL PUSH!' : '';
}

/**
 * The run's DOM layer: the clock and stock chips at the top, the LAST CALL / SUDDEN DEATH banners, the "PRESS TO PLAY"
 * prompt, one-button initials, and the high-score table. Chunky outlined cartoon text in the game's palette.
 */
export class Hud {
  private readonly el: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly stock: HTMLDivElement;
  private readonly hot: HTMLDivElement;
  private readonly hotTarget: HTMLDivElement;
  private readonly hotTiming: HTMLDivElement;
  private hotPainted = '';
  private readonly banner: HTMLDivElement;
  private readonly prompt: HTMLDivElement;
  private readonly entry: HTMLDivElement;
  private readonly table: HTMLDivElement;
  private readonly toastEl: HTMLDivElement;
  private readonly toys: HTMLDivElement;
  private readonly prizeBanner: HTMLDivElement;
  private collected: FigurineKind[] = [];
  private prizeQueue: FigurineKind[] = [];
  private prizeUntil = 0;
  private toastUntil = 0;
  private toastClock = 0;
  private painted = '';
  private readonly letters: HTMLSpanElement[] = [];
  private entryTitle: HTMLDivElement | null = null;
  private entryKey = '';
  private entryHold = '';
  private tablePainted = '';

  constructor(parent: HTMLElement) {
    const div = (cls: string, p: HTMLElement = this.el) => {
      const d = document.createElement('div');
      d.className = cls;
      p.appendChild(d);
      return d;
    };
    this.el = document.createElement('div');
    this.el.className = 'hud';
    parent.appendChild(this.el);
    const chips = div('hud-chips');
    this.clock = div('hud-chip hud-clock', chips);
    this.stock = div('hud-chip hud-stock', chips);
    this.hot = div('hud-chip hud-hot');
    this.hotTarget = div('hot-target', this.hot);
    this.hotTiming = div('hot-timing', this.hot);
    this.banner = div('hud-banner');
    this.prompt = div('hud-prompt');
    this.entry = div('hud-entry');
    this.table = div('hud-table');
    this.toastEl = div('hud-toast');
    this.toys = div('hud-toys');
    this.prizeBanner = div('hud-prize');
    this.resetToys();
  }

  resetToys(): void {
    this.collected = [];
    this.prizeQueue = [];
    this.prizeUntil = 0;
    this.prizeBanner.classList.remove('on');
    this.toys.textContent = 'TOYS 0';
    this.tablePainted = '';
  }

  collectToy(kind: FigurineKind): void {
    this.collected.push(kind);
    this.prizeQueue.push(kind);
    this.toys.textContent = `TOYS ${this.collected.length}`;
    for (const toy of [...new Set(this.collected)]) this.toys.append(toyPicture(toy));
    this.tablePainted = '';
  }

  /** A short message that pops in under the chips. */
  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastUntil = this.toastClock + 1.6;
  }

  update(s: HudState): void {
    this.toastClock = performance.now() / 1000;
    if (this.toastClock >= this.prizeUntil) {
      this.prizeBanner.classList.remove('on');
      const next = this.prizeQueue.shift();
      if (next) {
        const text = document.createElement('div');
        const stamp = document.createElement('strong');
        stamp.textContent = 'PRIZE!';
        const name = document.createElement('span');
        name.textContent = TOY_NAMES[next];
        text.append(stamp, name);
        this.prizeBanner.replaceChildren(toyPicture(next), text);
        void this.prizeBanner.offsetWidth;
        this.prizeBanner.classList.add('on');
        this.prizeUntil = this.toastClock + 1.5;
      }
    }
    this.toastEl.classList.toggle('on', this.toastClock < this.toastUntil);
    const active = s.phase === 'playing' || s.phase === 'suddenDeath' || s.phase === 'lastCall' || s.phase === 'sweep';
    const banner = bannerFor(s.phase, s.fever, s.multiplier, s.grace);
    const prompt = s.phase === 'ready' ? 'PRESS TO PLAY' : s.showingTable && s.canStart ? 'PRESS TO PLAY AGAIN' : '';
    const key = `${active}|${Math.ceil(s.clock)}|${s.stock}|${banner}|${prompt}`;
    if (key !== this.painted) {
      this.painted = key;
      this.el.classList.toggle('active', active);
      this.clock.textContent = s.phase === 'lastCall' || s.phase === 'sweep' ? 'LAST CALL' : fmt(s.clock);
      this.clock.classList.toggle('warn', active && s.clock > 0 && s.clock <= 30);
      this.stock.textContent = `${s.stock}`;
      this.stock.classList.toggle('warn', active && s.stock <= 10);
      this.banner.textContent = banner;
      this.banner.classList.toggle('on', banner !== '');
      this.banner.classList.toggle('danger', s.phase === 'suddenDeath');
      this.prompt.textContent = prompt;
      this.prompt.classList.toggle('on', prompt !== '');
    }
    const cue = hotCue(s.gate, s.hotGate, s.hotSeconds, s.canAim);
    const hotKey = cue ? `${cue.target}|${cue.seconds}|${cue.aligned}` : '';
    if (hotKey !== this.hotPainted) {
      this.hotPainted = hotKey;
      this.hot.classList.toggle('on', cue !== null);
      this.hot.classList.toggle('aligned', cue?.aligned ?? false);
      this.hotTarget.textContent = cue?.target ?? '';
      this.hotTiming.textContent = cue ? `${cue.aligned ? 'DROP NOW!' : 'AIM'} · ${cue.seconds}s` : '';
    }
    this.paintEntry(s);
    this.paintTable(s);
  }

  /** Initials: nodes built once; per frame only changed letters and the hold-progress fill are touched. */
  private paintEntry(s: HudState): void {
    const e = s.initials;
    this.entry.classList.toggle('on', e !== null);
    if (!e) {
      this.entryKey = '';
      return;
    }
    if (!this.letters.length) {
      const title = document.createElement('div');
      title.className = 'hud-entry-title';
      const row = document.createElement('div');
      row.className = 'hud-letters';
      for (let i = 0; i < 3; i++) {
        const l = document.createElement('span');
        row.append(l);
        this.letters.push(l);
      }
      const help = document.createElement('div');
      help.className = 'hud-entry-help';
      help.textContent = 'TAP: NEXT LETTER  •  HOLD: LOCK IT';
      this.entryTitle = title;
      this.entry.append(title, row, help);
    }
    const key = `${e.text}|${e.index}|${s.finalScore}`;
    if (key !== this.entryKey) {
      this.entryKey = key;
      this.entryTitle!.replaceChildren('NEW HIGH SCORE', document.createElement('br'), s.finalScore.toLocaleString('en-US'));
      this.letters.forEach((l, i) => {
        l.textContent = e.text[i]!;
        l.className = i < e.index ? 'locked' : i === e.index ? 'current' : '';
        // Every letter (and a new entry) starts with an empty hold fill.
        l.style.setProperty('--hold', '0');
      });
      this.entryHold = '0.00';
    }
    const progress = e.progress(s.now).toFixed(2);
    const current = this.letters[e.index];
    if (current && progress !== this.entryHold) {
      this.entryHold = progress;
      current.style.setProperty('--hold', progress);
    }
  }

  private paintTable(s: HudState): void {
    this.table.classList.toggle('on', s.showingTable);
    if (!s.showingTable) return;
    const key = JSON.stringify([s.scores, s.finalScore]);
    if (key === this.tablePainted) return;
    this.tablePainted = key;
    this.table.replaceChildren();
    const title = document.createElement('div');
    title.className = 'hud-table-title';
    title.textContent = 'HIGH SCORES';
    const yours = document.createElement('div');
    yours.className = 'hud-table-yours';
    yours.textContent = `YOUR SCORE ${s.finalScore.toLocaleString('en-US')}`;
    const list = document.createElement('ol');
    let marked = false;
    for (const row of s.scores.slice(0, 8)) {
      const li = document.createElement('li');
      const mine = !marked && row.score === s.finalScore;
      if (mine) marked = true;
      li.className = mine ? 'mine' : '';
      const name = document.createElement('span');
      name.textContent = row.initials;
      const score = document.createElement('span');
      score.textContent = row.score.toLocaleString('en-US');
      li.append(name, score);
      list.append(li);
    }
    const toys = document.createElement('div');
    toys.className = 'hud-toy-list';
    toys.textContent = this.collected.length ? 'YOUR TOYS' : 'NO TOYS THIS RUN';
    for (const kind of [...new Set(this.collected)]) {
      const row = document.createElement('div');
      row.append(toyPicture(kind), `${TOY_NAMES[kind]} ×${this.collected.filter(t => t === kind).length}`);
      toys.append(row);
    }
    this.table.append(title, yours, list, toys);
  }
}
