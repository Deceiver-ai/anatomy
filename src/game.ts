import * as THREE from 'three';
import { QUESTIONS, TOPICS, type Question, type TopicId } from './data';
import { SortMode } from './sort';
import { Builder, grabBlock } from './builder';
import { TestBank } from './tests';
import { examCount, examHtml, examIllustrationClick, onExamToggle } from './exam';
import { RunnerMode, type RunnerSound } from './runner';
import {
  DUEL_TITLE,
  DUEL_WAVES,
  cleanName,
  duelPanelHtml,
  duelUrl,
  loadName,
  mulberry32,
  newDuel,
  playedScore,
  readDuelFromUrl,
  recordDuel,
  saveName,
  shareDuel,
  standingsHtml,
  type Duel,
  type DuelMode,
} from './duel';

export interface GameHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  mount: HTMLElement;
  isPlaying: () => boolean;
}

type Phase = 'menu' | 'intro' | 'wave' | 'review' | 'over' | 'sort' | 'runner';
const MENU_VIEWS = ['ninja', 'gates', 'sort', 'duel', 'exam', 'build', 'tests'] as const;
type MenuView = 'home' | typeof MENU_VIEWS[number];

interface Card {
  term: string;
  ru: string;
  la: string;
  correct: boolean;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  vx: number;
  vy: number;
  spin: number;
  alive: boolean;
  w: number;
  h: number;
}

interface Shard {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  vx: number;
  vy: number;
  spin: number;
  life: number;
}

interface QStat {
  seen: number;
  perfect: number;
  miss: number;
}

interface SaveData {
  best: number;
  topics: TopicId[];
  training: boolean;
  q: Record<string, QStat>;
  terms: Record<string, number>;
}

interface WaveLog {
  question: Question;
  sliced: Set<string>;
  wrong: Set<string>;
  missed: Set<string>;
}

const SAVE_KEY = 'anatomy_itog10_v1';
const MAX_HEARTS = 5;
const CARD_W = 3.7;
const CARD_TEX_W = 768;
const CARD_TEX_H = 300;
const CARD_H = (CARD_W * CARD_TEX_H) / CARD_TEX_W;
const TOUCH =
  (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
  new URLSearchParams(location.search).has('touch');

function buzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* vibration may be unavailable */
  }
}

function loadSave(): SaveData {
  const fallback: SaveData = { best: 0, topics: TOPICS.map((t) => t.id), training: false, q: {}, terms: {} };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      best: typeof parsed.best === 'number' ? parsed.best : 0,
      topics: Array.isArray(parsed.topics) && parsed.topics.length > 0 ? parsed.topics : fallback.topics,
      training: !!parsed.training,
      q: parsed.q ?? {},
      terms: parsed.terms ?? {},
    };
  } catch {
    return fallback;
  }
}

function splitTerm(term: string): { ru: string; la: string } {
  const [ru, la] = term.split('|');
  return { ru: ru ?? term, la: la ?? '' };
}

function shuffle<T>(items: T[], rnd: () => number = Math.random): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

function topicOf(id: TopicId) {
  return TOPICS.find((t) => t.id === id) ?? TOPICS[0];
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const probe = line ? `${line} ${word}` : word;
    if (ctx.measureText(probe).width <= maxWidth || !line) {
      line = probe;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontFor: (size: number) => string,
  maxSize: number,
  minSize: number,
  maxWidth: number,
  maxLines: number,
): { size: number; lines: string[] } {
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = fontFor(size);
    const lines = wrapLines(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) {
      return { size, lines };
    }
  }
  ctx.font = fontFor(minSize);
  return { size: minSize, lines: wrapLines(ctx, text, maxWidth).slice(0, maxLines) };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeCardTexture(ru: string, la: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_TEX_W;
  canvas.height = CARD_TEX_H;
  const ctx = canvas.getContext('2d')!;
  const pad = 14;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  roundRect(ctx, pad, pad, CARD_TEX_W - pad * 2, CARD_TEX_H - pad * 2, 40);
  const grad = ctx.createLinearGradient(0, 0, 0, CARD_TEX_H);
  grad.addColorStop(0, 'rgba(34, 44, 78, 0.97)');
  grad.addColorStop(1, 'rgba(14, 18, 38, 0.97)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();

  const maxW = CARD_TEX_W - 90;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ruFit = fitText(ctx, ru, (s) => `700 ${s}px "Segoe UI", system-ui, sans-serif`, 58, 32, maxW, 2);
  const laFit = la
    ? fitText(ctx, la, (s) => `italic 500 ${s}px Georgia, "Times New Roman", serif`, 40, 24, maxW, 2)
    : { size: 0, lines: [] as string[] };
  const ruLineH = ruFit.size * 1.12;
  const laLineH = laFit.size * 1.15;
  const gap = la ? 14 : 0;
  const total = ruFit.lines.length * ruLineH + gap + laFit.lines.length * laLineH;
  let y = CARD_TEX_H / 2 - total / 2 + ruLineH / 2;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${ruFit.size}px "Segoe UI", system-ui, sans-serif`;
  for (const line of ruFit.lines) {
    ctx.fillText(line, CARD_TEX_W / 2, y);
    y += ruLineH;
  }
  y += gap - ruLineH / 2 + laLineH / 2;
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `italic 500 ${laFit.size}px Georgia, "Times New Roman", serif`;
  for (const line of laFit.lines) {
    ctx.fillText(line, CARD_TEX_W / 2, y);
    y += laLineH;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

class Sfx {
  private ctx: AudioContext | null = null;

  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  slice(combo: number): void {
    const base = 520 * Math.pow(1.06, Math.min(combo, 16));
    this.tone(base, 0.12, 'triangle', 0.16);
    this.tone(base * 1.5, 0.16, 'sine', 0.1, undefined, 0.05);
  }

  wrong(): void {
    this.tone(180, 0.28, 'sawtooth', 0.12, 70);
    buzz(60);
  }

  miss(): void {
    this.tone(300, 0.22, 'sine', 0.08, 160);
    buzz(30);
  }

  wave(perfect: boolean): void {
    const notes = perfect ? [523, 659, 784, 1046] : [440, 392];
    notes.forEach((n, i) => this.tone(n, 0.18, 'triangle', 0.1, undefined, i * 0.08));
  }

  swish(): void {
    this.tone(900, 0.07, 'sine', 0.025, 300);
  }

  private noise(dur: number, vol: number, freq: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  runner(kind: RunnerSound, n = 0): void {
    if (kind === 'pass') {
      const base = 520 * Math.pow(1.04, Math.min(n, 20));
      [1, 1.25, 1.5].forEach((m, i) => this.tone(base * m, 0.14, 'triangle', 0.12, undefined, i * 0.05));
    } else if (kind === 'choose') this.tone(660, 0.05, 'square', 0.04);
    else if (kind === 'bonk') {
      this.noise(0.25, 0.5, 600);
      this.tone(140, 0.35, 'sine', 0.3, 50);
      buzz([90, 50, 140]);
    } else if (kind === 'whoosh') this.noise(0.9, 0.18, 900);
    else if (kind === 'grab') {
      this.noise(0.15, 0.35, 1500);
      this.tone(220, 0.25, 'sawtooth', 0.08, 110);
    } else if (kind === 'drop') this.tone(900, 0.6, 'sine', 0.1, 200);
    else if (kind === 'slam') {
      this.noise(0.6, 0.7, 400);
      this.tone(70, 0.6, 'square', 0.18, 35);
    }
  }
}

const STYLE = `
.an-ui{position:absolute;inset:0;pointer-events:none;font-family:"Segoe UI",system-ui,sans-serif;color:#eef3ff;overflow:hidden;z-index:5}
.an-ui *{box-sizing:border-box}
.an-trail{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.an-flash{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(255,40,70,0) 40%,rgba(255,40,70,.55));opacity:0;transition:opacity .35s;pointer-events:none}
.an-hud{position:absolute;left:0;right:0;top:0;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:calc(10px + env(safe-area-inset-top)) calc(64px + env(safe-area-inset-right)) 10px calc(14px + env(safe-area-inset-left));pointer-events:none}
.an-stat{font-weight:800;font-size:15px;line-height:1.35;text-shadow:0 2px 6px #000a;min-width:92px}
.an-stat.right{text-align:right}
.an-hearts{font-size:18px;letter-spacing:1px}
.an-duel{margin:12px 0 4px;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,#ff5d7322,#4bcffa18);border:1px solid #ff9f4366}
.an-duel h3{margin:0 0 6px}
.an-verdict{font-size:22px;font-weight:900;margin:6px 0;color:#ffd166}
.an-verdict.win{color:#5dff9b}
.an-verdict.lose{color:#ff6b81}
.an-standings{margin:6px 0 0;padding-left:4px;list-style:none;font-size:15px;line-height:1.6}
.an-standings li.me{color:#ffd166}
.an-name{margin-left:6px;width:9em;padding:6px 8px;border-radius:8px;border:1px solid #ffffff33;background:#0c1022;color:#fff;font:700 14px "Segoe UI",system-ui,sans-serif;user-select:text;-webkit-user-select:text}
.an-combo{color:#ffd166}
.an-prompt{flex:1;max-width:640px;text-align:center;background:rgba(10,14,30,.72);border:2px solid var(--c,#4bcffa);border-radius:14px;padding:6px 12px;box-shadow:0 0 18px color-mix(in srgb,var(--c,#4bcffa) 40%,transparent);opacity:0;transition:opacity .25s}
.an-prompt.show{opacity:1}
.an-prompt small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c,#4bcffa);font-weight:800}
.an-prompt b{display:block;font-size:17px;line-height:1.2}
.an-prompt i{display:block;font-style:normal;font-size:12px;color:#b9c4e6;margin-top:2px}
.an-banner{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(.9);text-align:center;width:min(92%,720px);opacity:0;transition:opacity .25s,transform .25s;pointer-events:none}
.an-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
.an-banner small{font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--c,#4bcffa)}
.an-banner h2{margin:6px 0;font-size:clamp(22px,4.2vw,38px);line-height:1.15;text-shadow:0 4px 18px #000}
.an-banner p{margin:0;color:#c9d3f2;font-size:15px}
.an-pop{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:22px;text-shadow:0 2px 8px #000;pointer-events:none;animation:anpop 1s ease-out forwards;white-space:nowrap}
@keyframes anpop{0%{opacity:0;transform:translate(-50%,-30%) scale(.7)}15%{opacity:1;transform:translate(-50%,-50%) scale(1.15)}100%{opacity:0;transform:translate(-50%,-140%) scale(1)}}
.an-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94%,760px);max-height:calc(100% - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;background:rgba(12,16,34,.94);border:1px solid #ffffff22;border-radius:18px;padding:18px 20px;box-shadow:0 20px 60px #000c;pointer-events:auto;display:none;z-index:3}
.an-panel.show{display:block;animation:anin .22s ease-out}
@keyframes anin{from{opacity:0;transform:translate(-50%,-46%)}to{opacity:1;transform:translate(-50%,-50%)}}
.an-panel h1{margin:0 0 2px;font-size:clamp(24px,4vw,34px)}
.an-panel h3{margin:0 0 8px;font-size:18px}
.an-sub{color:#aab6da;margin:0 0 12px;font-size:14px;line-height:1.4}
.an-topics{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px;margin:10px 0}
.an-chip{position:relative;display:block;text-align:left;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 14%,#0c1022);color:#fff;border-radius:10px;padding:6px 9px 9px;font:600 13px "Segoe UI",system-ui,sans-serif;cursor:pointer;overflow:hidden}
.an-chip.off{opacity:.35;filter:grayscale(.8)}
.an-chip .bar{position:absolute;left:0;bottom:0;height:3px;background:var(--c)}
.an-chip .pct{float:right;color:#cfd8f5;font-weight:700}
.an-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.an-btn{border:0;border-radius:12px;padding:10px 18px;font:800 15px "Segoe UI",system-ui,sans-serif;cursor:pointer;background:#2a3358;color:#fff}
.an-btn.main{background:linear-gradient(135deg,#ff5d73,#ff9f43);font-size:18px;padding:12px 26px;box-shadow:0 6px 20px #ff5d7355}
.an-btn.small{padding:6px 12px;font-size:13px}
.an-btn.on{background:#2ed573;color:#06210f}
.an-list{list-style:none;margin:8px 0;padding:0;display:grid;gap:4px}
.an-list li{padding:5px 9px;border-radius:8px;background:#ffffff0a;font-size:14px;line-height:1.3}
.an-list li em{color:#9fd8ff;font-family:Georgia,serif;font-size:13px}
.an-list li.ok{border-left:4px solid #2ed573}
.an-list li.miss{border-left:4px solid #ffc93c;background:#ffc93c14}
.an-list li.bad{border-left:4px solid #ff4757;background:#ff475714;text-decoration:line-through;text-decoration-color:#ff4757aa}
.an-note{margin-top:10px;padding:10px 12px;border-radius:10px;background:#4bcffa14;border:1px solid #4bcffa44;font-size:14px;line-height:1.45;color:#dbe7ff}
.an-hint{color:#8d99c0;font-size:12px;margin-top:10px}
.an-big{font-size:42px;font-weight:900;margin:4px 0}
.an-ui.sorting .an-hud,.an-ui.sorting .an-trail{display:none}
.an-menubtn{position:absolute;top:calc(8px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));z-index:2;width:46px;height:46px;border-radius:14px;border:1.5px solid #ffffff33;background:rgba(12,16,34,.78);color:#fff;font:800 22px "Segoe UI",system-ui,sans-serif;display:none;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;touch-action:manipulation}
.an-playrow{position:sticky;bottom:-18px;z-index:1;margin:10px -20px -18px;padding:10px 20px 14px;background:linear-gradient(180deg,rgba(12,16,34,.6),rgba(12,16,34,.98) 30%);border-top:1px solid #ffffff14}
.an-ui.ingame .an-menubtn{display:flex}
.an-btn,.an-chip{touch-action:manipulation}
.an-btn:disabled{opacity:.45}
.an-touch .kb,.an-ui:not(.an-touch) .tch{display:none}
.an-touch .an-btn{min-height:46px}
.an-touch .an-btn.small{padding:10px 14px;font-size:14px}
.an-touch .an-chip{padding:10px 10px 12px;font-size:14px}
.an-touch .an-btn:active,.an-touch .an-chip:active,.an-menubtn:active{transform:scale(.96);filter:brightness(1.2)}
.an-panel.home{width:min(94%,680px);padding:20px 22px 22px}
.an-homehead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.an-homehead h1{margin:0}
.an-modes{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.an-mode{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:clamp(140px,26vh,210px);padding:16px 10px;border-radius:22px;border:2px solid color-mix(in srgb,var(--c) 70%,transparent);background:radial-gradient(circle at 50% 28%,color-mix(in srgb,var(--c) 34%,#0c1022),#0c1022 78%);color:#fff;font-family:inherit;cursor:pointer;touch-action:manipulation;transition:transform .12s,box-shadow .12s}
.an-mode:hover{transform:translateY(-3px);box-shadow:0 10px 30px color-mix(in srgb,var(--c) 38%,transparent)}
.an-mode:active{transform:scale(.97)}
.an-mode .ic{font-size:clamp(48px,10vh,76px);line-height:1;filter:drop-shadow(0 4px 12px #000a)}
.an-mode b{font-size:clamp(19px,2.8vw,24px);font-weight:900}
.an-mode small{color:#c3cdee;font-size:13px;font-weight:600}
.an-mode .badge{position:absolute;top:10px;right:12px;min-width:26px;height:26px;border-radius:13px;background:#ff4757;color:#fff;font-weight:900;font-size:15px;line-height:26px;animation:anbadge 1s ease-in-out infinite alternate}
@keyframes anbadge{to{transform:scale(1.18)}}
.an-head{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.an-head h1{margin:0}
.an-ui .an-btn.an-back{font-size:20px;padding:6px 14px;line-height:1}
.an-label{font-weight:800;color:#dbe4ff;font-size:14px;margin-right:2px}
@media (orientation:landscape) and (max-height:520px){
.an-modes{grid-template-columns:repeat(4,1fr);gap:10px}
.an-mode{min-height:130px}
.an-homehead{margin-bottom:10px}
}
@media (max-width:640px){
.an-hud{flex-wrap:wrap;gap:6px 10px}
.an-prompt{order:3;flex-basis:100%;max-width:none}
.an-stat{min-width:0;font-size:14px}
.an-panel{width:calc(100% - 16px);padding:14px 14px;border-radius:14px}
.an-topics{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
.an-big{font-size:34px}
.an-playrow{bottom:-14px;margin:10px -14px -14px;padding:10px 14px 12px}
}
`;

export class Game {
  private host: GameHost;
  private save: SaveData;
  private phase: Phase = 'menu';
  private worldRoot = new THREE.Group();
  private cards: Card[] = [];
  private shards: Shard[] = [];
  private deck: string[] = [];
  private question: Question | null = null;
  private log: WaveLog | null = null;
  private recent: string[] = [];
  private score = 0;
  private hearts = MAX_HEARTS;
  private combo = 0;
  private bestCombo = 0;
  private wave = 0;
  private phaseTimer = 0;
  private spawnTimer = 0;
  private shake = 0;
  private viewW = 16;
  private viewH = 12;
  private hudWorld = 2;
  private runTerms: Record<string, number> = {};
  private runCorrect = 0;
  private runErrors = 0;
  private slicing = false;
  private lastPtr: { x: number; y: number } | null = null;
  private strokeHits = 0;
  private trail: { x: number; y: number; t: number }[] = [];
  private time = 0;
  private sfx = new Sfx();
  private camBase = new THREE.Vector3(0, 0, 14);

  private particles!: THREE.Points;
  private pPos!: Float32Array;
  private pCol!: Float32Array;
  private pVel!: Float32Array;
  private pLife!: Float32Array;
  private pBase!: Float32Array;
  private pNext = 0;
  private motes!: THREE.Points;
  private bgMat!: THREE.ShaderMaterial;

  private ui!: HTMLDivElement;
  private trailCanvas!: HTMLCanvasElement;
  private trailCtx!: CanvasRenderingContext2D;
  private flashEl!: HTMLDivElement;
  private hudLeft!: HTMLDivElement;
  private hudRight!: HTMLDivElement;
  private promptEl!: HTMLDivElement;
  private bannerEl!: HTMLDivElement;
  private menuEl!: HTMLDivElement;
  private reviewEl!: HTMLDivElement;
  private overEl!: HTMLDivElement;
  private listeners: Array<[EventTarget, string, EventListener]> = [];
  private sort!: SortMode;
  private runner!: RunnerMode;
  private duel: Duel | null = readDuelFromUrl();
  private duelActive = false;
  private view: MenuView = this.duel ? 'duel' : 'home';
  private examIndex: number | null = null;
  private builder = new Builder(shuffle);
  private tests = new TestBank(shuffle);
  private rng: () => number = Math.random;
  private playerName = loadName();

  constructor(host: GameHost) {
    this.host = host;
    this.save = loadSave();
    this.worldRoot.name = 'AnatomyNinja';
    host.scene.add(this.worldRoot);
    host.scene.background = new THREE.Color('#090d1c');
    this.buildBackground();
    this.buildParticles();
    this.buildUi();
    this.sort = new SortMode({
      root: this.ui,
      mount: host.mount,
      sound: (kind, streak) => {
        if (kind === 'ok') this.sfx.slice(streak);
        else if (kind === 'bad') this.sfx.wrong();
        else this.sfx.wave(streak > 0);
      },
      burst: (x, y, color) => {
        const rect = this.host.mount.getBoundingClientRect();
        const wx = (x / Math.max(1, rect.width) - 0.5) * this.viewW;
        const wy = (0.5 - y / Math.max(1, rect.height)) * this.viewH;
        this.burst(wx, wy, color, 26, 3.2);
      },
      flash: () => this.flash(),
    });
    this.runner = new RunnerMode({
      root: this.ui,
      mount: host.mount,
      scene: host.scene,
      camera: host.camera,
      pickQuestion: () => {
        const q = this.pickQuestion((item) => item.distractors.length > 0 && item.correct.length > 0);
        this.question = q;
        this.recent.push(q.id);
        return q;
      },
      record: (q, ok, missed) => this.recordGate(q, ok, missed),
      sound: (kind, n) => this.sfx.runner(kind, n),
      random: () => this.rng(),
      onRestart: () => this.resetRng(),
      onDead: (score) => this.finishDuel(score),
      hudTag: () => (this.duelActive ? '⚔ Дуэль' : ''),
    });
    this.bindInput();
    this.resize();
    this.showMenu();
  }

  private buildBackground(): void {
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        varying vec2 vUv; uniform float uTime;
        float blob(vec2 p, vec2 c, float r){ return smoothstep(r, 0.0, length(p-c)); }
        void main(){
          vec2 p = vUv;
          vec3 col = mix(vec3(0.035,0.05,0.11), vec3(0.08,0.05,0.16), p.y);
          float t = uTime*0.05;
          col += vec3(0.55,0.12,0.25)*0.22*blob(p, vec2(0.25+0.08*sin(t*3.1),0.3+0.06*cos(t*2.3)), 0.45);
          col += vec3(0.10,0.45,0.65)*0.20*blob(p, vec2(0.78+0.07*cos(t*2.7),0.65+0.07*sin(t*1.9)), 0.5);
          col += vec3(0.30,0.60,0.25)*0.10*blob(p, vec2(0.55+0.1*sin(t*1.7),0.1), 0.4);
          float vessel = 0.0;
          for(int i=0;i<4;i++){
            float fi = float(i);
            float y = 0.18 + fi*0.22 + 0.04*sin(p.x*7.0 + t*6.0 + fi*1.7);
            vessel += smoothstep(0.006, 0.0, abs(p.y - y)) * 0.12;
          }
          col += vec3(0.9,0.3,0.4)*vessel;
          float vig = smoothstep(1.05, 0.35, length(p-0.5));
          gl_FragColor = vec4(col*vig, 1.0);
        }`,
    });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bgMat);
    bg.name = 'Backdrop';
    bg.position.z = -12;
    bg.renderOrder = -10;
    this.worldRoot.add(bg);

    const count = 140;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 2] = -4 - Math.random() * 6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#8fd3ff', size: 0.09, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.motes.name = 'Motes';
    this.worldRoot.add(this.motes);
  }

  private buildParticles(): void {
    const n = 600;
    this.pPos = new Float32Array(n * 3).fill(-999);
    this.pCol = new Float32Array(n * 3);
    this.pBase = new Float32Array(n * 3);
    this.pVel = new Float32Array(n * 3);
    this.pLife = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.particles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.2,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.particles.name = 'Sparks';
    this.particles.frustumCulled = false;
    this.worldRoot.add(this.particles);
  }

  private burst(x: number, y: number, color: string, amount: number, power: number): void {
    const c = new THREE.Color(color);
    const n = this.pLife.length;
    for (let k = 0; k < amount; k += 1) {
      const i = this.pNext;
      this.pNext = (this.pNext + 1) % n;
      const a = Math.random() * Math.PI * 2;
      const s = power * (0.3 + Math.random());
      this.pPos[i * 3] = x;
      this.pPos[i * 3 + 1] = y;
      this.pPos[i * 3 + 2] = 0.2;
      this.pVel[i * 3] = Math.cos(a) * s;
      this.pVel[i * 3 + 1] = Math.sin(a) * s + 1.5;
      this.pVel[i * 3 + 2] = (Math.random() - 0.5) * 2;
      this.pLife[i] = 0.6 + Math.random() * 0.5;
      const tint = 0.7 + Math.random() * 0.5;
      this.pBase[i * 3] = c.r * tint;
      this.pBase[i * 3 + 1] = c.g * tint;
      this.pBase[i * 3 + 2] = c.b * tint;
    }
  }

  private buildUi(): void {
    if (!document.getElementById('an-style')) {
      const style = document.createElement('style');
      style.id = 'an-style';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    const mount = this.host.mount;
    if (getComputedStyle(mount).position === 'static') mount.style.position = 'relative';
    this.host.renderer.domElement.style.touchAction = 'none';
    const ui = document.createElement('div');
    ui.className = TOUCH ? 'an-ui an-touch' : 'an-ui';
    ui.innerHTML = `
      <canvas class="an-trail"></canvas>
      <div class="an-flash"></div>
      <div class="an-hud">
        <div class="an-stat"></div>
        <div class="an-prompt"></div>
        <div class="an-stat right"></div>
      </div>
      <div class="an-banner"></div>
      <button class="an-menubtn" data-act="menu" aria-label="Меню" title="Меню (Esc)">☰</button>
      <div class="an-panel" data-panel="menu"></div>
      <div class="an-panel" data-panel="review"></div>
      <div class="an-panel" data-panel="over"></div>`;
    mount.appendChild(ui);
    this.ui = ui;
    this.trailCanvas = ui.querySelector('.an-trail')!;
    this.trailCtx = this.trailCanvas.getContext('2d')!;
    this.flashEl = ui.querySelector('.an-flash')!;
    const stats = ui.querySelectorAll<HTMLDivElement>('.an-stat');
    this.hudLeft = stats[0];
    this.hudRight = stats[1];
    this.promptEl = ui.querySelector('.an-prompt')!;
    this.bannerEl = ui.querySelector('.an-banner')!;
    this.menuEl = ui.querySelector('[data-panel="menu"]')!;
    this.menuEl.addEventListener('toggle', onExamToggle, true);
    this.menuEl.addEventListener('pointerdown', e => {
      if (this.host.isPlaying() && this.view === 'build') grabBlock(e, this.menuEl, i => this.placeBlock(i));
    });
    this.reviewEl = ui.querySelector('[data-panel="review"]')!;
    this.overEl = ui.querySelector('[data-panel="over"]')!;
    ui.addEventListener('click', (e) => this.onUiClick(e));
    ui.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      if (!input.classList?.contains('an-name')) return;
      this.playerName = cleanName(input.value) || 'Игрок';
      saveName(this.playerName);
    });
    mount.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private on(target: EventTarget, type: string, fn: EventListener): void {
    target.addEventListener(type, fn);
    this.listeners.push([target, type, fn]);
  }

  private bindInput(): void {
    this.on(window, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent));
    this.on(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent));
    this.on(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent));
    this.on(window, 'pointercancel', (e) => this.onPointerUp(e as PointerEvent));
    this.on(window, 'keydown', (e) => this.onKey(e as KeyboardEvent));
    this.on(document, 'fullscreenchange', () => {
      if (this.phase === 'menu') this.renderMenu();
    });
  }

  private toLocal(e: PointerEvent): { x: number; y: number } {
    const rect = this.host.mount.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.host.isPlaying() || !e.isPrimary) return;
    this.sfx.unlock();
    const target = e.target as HTMLElement | null;
    if (target?.closest?.('.an-panel, .an-menubtn')) return;
    if (this.phase === 'sort') {
      this.sort.pointerDown(this.toLocal(e));
      return;
    }
    if (this.phase === 'runner') {
      this.runner.pointerDown(this.toLocal(e));
      return;
    }
    if (this.phase === 'intro') {
      this.phaseTimer = Math.min(this.phaseTimer, 0.15);
    }
    if (this.phase !== 'wave' && this.phase !== 'intro') return;
    const p = this.toLocal(e);
    this.slicing = true;
    this.strokeHits = 0;
    this.lastPtr = p;
    this.trail = [{ ...p, t: this.time }];
    this.sliceSegment(p, p);
  }

  private onPointerMove(e: PointerEvent): void {
    if (!e.isPrimary) return;
    if (this.phase === 'sort' && this.host.isPlaying()) {
      this.sort.pointerMove(this.toLocal(e));
      return;
    }
    if (!this.slicing || !this.host.isPlaying()) return;
    const p = this.toLocal(e);
    const last = this.lastPtr ?? p;
    if (Math.hypot(p.x - last.x, p.y - last.y) > 40 && Math.random() < 0.35) this.sfx.swish();
    this.sliceSegment(last, p);
    this.lastPtr = p;
    this.trail.push({ ...p, t: this.time });
  }

  private onPointerUp(e: PointerEvent): void {
    if (!e.isPrimary) return;
    if (this.phase === 'sort') {
      this.sort.pointerUp(this.toLocal(e));
      return;
    }
    if (this.slicing && this.strokeHits >= 2) {
      const bonus = 15 * (this.strokeHits - 1);
      this.score += bonus;
      const names = ['', '', 'Двойной разрез!', 'Тройной разрез!', 'Мега-разрез!'];
      const p = this.lastPtr ?? { x: 0, y: 0 };
      this.popup(p.x, p.y - 40, `${names[Math.min(this.strokeHits, 4)]} +${bonus}`, '#ffd166');
    }
    this.slicing = false;
    this.lastPtr = null;
    this.strokeHits = 0;
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.host.isPlaying() || e.repeat) return;
    const field = e.target as HTMLElement | null;
    if (field && (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA')) return;
    this.sfx.unlock();
    const k = e.code;
    if (this.phase === 'sort') {
      const digit = /^(Digit|Numpad)([1-9])$/.exec(k);
      if (digit) this.sort.key(Number(digit[2]) - 1);
      else if ((k === 'Space' || k === 'Enter') && this.sort.isFinished) this.sort.again();
      else if (k === 'KeyN' && this.sort.isFinished) this.sort.next();
      else if (k === 'KeyR') this.sort.again();
      else if (k === 'Escape') this.showMenu();
      if (k === 'Space') e.preventDefault();
      return;
    }
    if (this.phase === 'runner') {
      if (k === 'KeyA' || k === 'ArrowLeft') this.runner.choose(-1);
      else if (k === 'KeyD' || k === 'ArrowRight') this.runner.choose(1);
      else if (k === 'Space' || k === 'Enter') this.runner.action();
      else if (k === 'KeyR') this.runner.restart();
      else if (k === 'Escape') this.showMenu();
      if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
      return;
    }
    if (this.phase === 'menu') {
      if (this.view === 'tests') return this.tests.key(this.menuEl, e);
      if ((this.view === 'exam' || this.view === 'home' || this.view === 'build') && field?.tagName === 'BUTTON' && (k === 'Enter' || k === 'Space')) return;
      if (this.view === 'build') {
        const digit = /^(Digit|Numpad)([1-3])$/.exec(k);
        if (k === 'Escape') {
          if (this.builder.index === null) this.openView('home');
          else this.openBuilding(null);
        } else if (digit) this.placeBlock(Number(digit[2]) - 1);
        else if (k === 'Enter' || k === 'Space') this.menuEl.querySelector<HTMLButtonElement>('.bt-start')?.click();
        else if (k === 'KeyR') this.menuEl.querySelector<HTMLButtonElement>('[data-act="rebuild"]')?.click();
        else return;
        e.preventDefault();
        return;
      }
      if (this.view === 'exam') {
        if (this.menuEl.querySelector('.atlas dialog[open]')) return;
        if (k === 'Escape') {
          if (this.examIndex === null) this.openView('home');
          else this.openExamCard(null);
        } else if (k === 'ArrowRight' || k === 'ArrowLeft') {
          if (k === 'ArrowRight') this.openExamCard(((this.examIndex ?? -1) + 1) % examCount);
          else if (this.examIndex !== null && this.examIndex > 0) this.openExamCard(this.examIndex - 1);
        } else if (k === 'Enter' && this.examIndex === null) {
          this.openExamCard(0);
        } else return;
        e.preventDefault();
        return;
      }
      const digit = /^(Digit|Numpad)([1-9])$/.exec(k);
      if (digit && this.view === 'home' && Number(digit[2]) <= MENU_VIEWS.length) this.openView(MENU_VIEWS[Number(digit[2]) - 1]);
      else if (k === 'Space' || k === 'Enter') {
        this.startView();
        e.preventDefault();
      } else if (k === 'Escape' && this.view !== 'home') this.openView('home');
      else if (k === 'KeyS') this.startSort();
      else if (k === 'KeyG') this.startRunner(false);
      return;
    }
    if (k === 'Space' || k === 'Enter') {
      if (this.phase === 'review') this.nextWave();
      else if (this.phase === 'over') this.startRun();
      else if (this.phase === 'intro') this.phaseTimer = 0;
      e.preventDefault();
    } else if (k === 'Escape') {
      this.showMenu();
    } else if (k === 'KeyR') {
      this.startRun();
    }
  }

  private openView(view: MenuView): void {
    this.view = view;
    this.examIndex = null;
    if (view === 'build') this.builder.open(null);
    this.renderMenu();
    this.menuEl.scrollTop = 0;
  }

  private openBuilding(index: number | null, replay = false): void {
    const previous = this.builder.index;
    this.view = 'build';
    this.examIndex = null;
    this.builder.open(index, replay);
    this.renderMenu();
    this.menuEl.scrollTop = 0;
    if (index === null) {
      const item = this.menuEl.querySelector<HTMLElement>(`.exam-item[data-index="${previous}"]`);
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'nearest' });
    }
  }

  private placeBlock(index: number): void {
    const result = this.builder.choose(index);
    if (!result) return;
    if (result === 'complete') this.sfx.wave(true);
    if (result === 'placed') this.sfx.slice(this.builder.built);
    this.renderMenu();
    this.menuEl.querySelector('.bt-note')?.scrollIntoView({ block: 'nearest' });
    if (result === 'complete') this.menuEl.querySelector('.bt-roof')?.scrollIntoView({ block: 'nearest' });
  }

  private openExamCard(index: number | null): void {
    this.view = 'exam';
    const previous = this.examIndex;
    this.examIndex = index;
    this.renderMenu();
    this.menuEl.scrollTop = 0;
    if (index === null) {
      const item = this.menuEl.querySelector<HTMLElement>(`.exam-item[data-index="${previous}"]`);
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'nearest' });
    } else {
      this.menuEl.querySelector<HTMLElement>('.exam-card')?.focus({ preventScroll: true });
    }
  }

  private startView(): void {
    if (this.view === 'ninja') this.startRun(false);
    else if (this.view === 'gates') this.startRunner(false);
    else if (this.view === 'sort') this.startSort();
    else if (this.view === 'duel' && this.duel) this.startDuel();
  }

  private onUiClick(e: Event): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    this.sfx.unlock();
    const act = el.dataset.act;
    if (act === 'start') this.startRun(false);
    else if (act === 'next') this.nextWave();
    else if (act === 'menu') this.showMenu();
    else if (act === 'view') this.openView((el.dataset.view as MenuView) ?? 'home');
    else if (act === 'test' && this.view === 'tests') this.tests.click(this.menuEl, el);
    else if (act === 'exam') this.openExamCard(el.dataset.index === undefined ? null : Number(el.dataset.index));
    else if (act === 'build') this.openBuilding(el.dataset.index ? Number(el.dataset.index) : null);
    else if (act === 'place') this.placeBlock(Number(el.dataset.index));
    else if (act === 'rebuild') this.openBuilding(this.builder.index, true);
    else if (act === 'floor') {
      this.builder.review(Number(el.dataset.index));
      this.renderMenu();
      this.menuEl.querySelector('.bt-note')?.scrollIntoView({ block: 'nearest' });
    }
    else if (act === 'atlas' && this.examIndex !== null) examIllustrationClick(el, this.examIndex);
    else if (act === 'sort') this.startSort(el.dataset.id);
    else if (act === 'sortAgain') this.sort.again();
    else if (act === 'sortNext') this.sort.next();
    else if (act === 'runner') this.startRunner(false);
    else if (act === 'runAgain') this.runner.restart();
    else if (act === 'fullscreen') this.toggleFullscreen();
    else if (act === 'duelNew') {
      this.duel = newDuel(el.dataset.mode as DuelMode, this.save.topics);
      this.startDuel();
    } else if (act === 'duelAccept') this.startDuel();
    else if (act === 'duelAgain') this.startRun(true);
    else if (act === 'duelClose') {
      this.duel = null;
      history.replaceState(null, '', location.pathname);
      this.renderMenu();
    } else if (act === 'duelShare' && this.duel) {
      const status = el.parentElement?.querySelector('.an-share-status');
      void shareDuel(this.duel, this.playerName).then((res) => {
        if (status) status.textContent = res === 'copied' ? '✓ Ссылка скопирована, вставь её в чат' : res === 'shared' ? '✓ Отправлено' : '';
      });
    }
    else if (act === 'all') {
      this.save.topics = TOPICS.map((t) => t.id);
      this.persist();
      this.renderMenu();
    } else if (act === 'none') {
      this.save.topics = [];
      this.persist();
      this.renderMenu();
    } else if (act === 'weak') {
      const ranked = TOPICS.map((t) => ({ id: t.id, m: this.mastery(t.id) })).sort((a, b) => a.m - b.m);
      this.save.topics = ranked.slice(0, 4).map((r) => r.id);
      this.persist();
      this.renderMenu();
    } else if (act === 'training') {
      this.save.training = !this.save.training;
      this.persist();
      this.renderMenu();
    } else if (act === 'topic') {
      const id = el.dataset.id as TopicId;
      const set = new Set(this.save.topics);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      this.save.topics = TOPICS.map((t) => t.id).filter((t) => set.has(t));
      this.persist();
      this.renderMenu();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage may be unavailable */
    }
  }

  private training(): boolean {
    return this.save.training && !this.duelActive;
  }

  private resetRng(): void {
    this.rng = this.duelActive && this.duel ? mulberry32(this.duel.seed) : Math.random;
    this.recent = [];
    this.question = null;
  }

  private startDuel(): void {
    if (!this.duel) return;
    if (this.duel.mode === 'gates') this.startRunner(true);
    else this.startRun(true);
  }

  private finishDuel(score: number): string {
    if (!this.duelActive || !this.duel) return '';
    const counted = recordDuel(this.duel, this.playerName, score);
    history.replaceState(null, '', duelUrl(this.duel));
    return duelPanelHtml(this.duel, this.playerName, score, counted);
  }

  private duelMenuHtml(): string {
    const nameInput = `<label class="an-sub" style="margin:0">Твоё имя <input class="an-name" maxlength="16" value="${escapeHtml(this.playerName)}"></label>`;
    const d = this.duel;
    if (!d) {
      return `<div class="an-row" style="margin-top:0">${nameInput}</div>
        ${this.topicsHtml(false)}
        <div class="an-row an-playrow"><button class="an-btn main" data-act="duelNew" data-mode="ninja">Ниндзя: ${DUEL_WAVES} волн ▶</button>
        <button class="an-btn" data-act="duelNew" data-mode="gates">Ворота ▶</button></div>`;
    }
    const mine = playedScore(d);
    const rivals = d.results.filter((r) => r.name !== this.playerName);
    const lead = rivals.length > 0 ? [...rivals].sort((a, b) => b.score - a.score)[0] : null;
    const unit = d.mode === 'ninja' ? 'очков' : 'ворот';
    const head =
      mine === null && lead
        ? `<b>${escapeHtml(lead.name)}</b> вызывает тебя: ${lead.score} ${unit}. Побьёшь?`
        : mine === null
          ? 'Дуэль готова. Сыграй первым, потом отправь ссылку.'
          : 'Твой результат записан.';
    const warn = d.versionOk ? '' : '<p class="an-sub" style="color:#ffc93c;margin:4px 0 0">⚠ У вас разные версии вопросов. Обновите страницу у обоих.</p>';
    const buttons =
      mine === null
        ? `<button class="an-btn main" data-act="duelAccept">Принять вызов ▶</button>`
        : `<button class="an-btn main" data-act="duelShare">📤 Отправить вызов</button>
           <button class="an-btn small" data-act="duelAccept">Сыграть ещё (вне зачёта)</button>`;
    return `<div class="an-duel">
      <h3>⚔ Дуэль: ${DUEL_TITLE[d.mode]}</h3>
      <p class="an-sub" style="margin:0">${head} Темы: ${d.topics.length} из ${TOPICS.length}.</p>${warn}
      ${standingsHtml(d, this.playerName, mine)}
      <div class="an-row">${buttons}<button class="an-btn small" data-act="duelClose">Закрыть</button>
      <span class="an-sub an-share-status" style="margin:0"></span></div>
      <div class="an-row">${nameInput}</div>
    </div>`;
  }

  private mastery(topic: TopicId): number {
    const qs = QUESTIONS.filter((q) => q.topic === topic);
    if (qs.length === 0) return 0;
    const sum = qs.reduce((acc, q) => acc + Math.min(1, (this.save.q[q.id]?.perfect ?? 0) / 2), 0);
    return Math.round((sum / qs.length) * 100);
  }

  private hidePanels(): void {
    for (const el of [this.menuEl, this.reviewEl, this.overEl]) el.classList.remove('show');
  }

  private startSort(id?: string): void {
    this.view = 'sort';
    this.clearCards();
    this.hidePanels();
    this.bannerEl.classList.remove('show');
    this.promptEl.classList.remove('show');
    this.slicing = false;
    this.trail = [];
    this.phase = 'sort';
    this.ui.classList.add('sorting', 'ingame');
    this.sort.start(id);
  }

  private startRunner(asDuel: boolean): void {
    this.duelActive = asDuel && !!this.duel;
    this.view = this.duelActive ? 'duel' : 'gates';
    this.clearCards();
    this.sort.stop();
    this.ui.classList.remove('sorting');
    this.hidePanels();
    this.bannerEl.classList.remove('show');
    this.promptEl.classList.remove('show');
    this.slicing = false;
    this.trail = [];
    this.phase = 'runner';
    this.ui.classList.add('running', 'ingame');
    this.worldRoot.visible = false;
    this.runner.start();
  }

  private recordGate(q: Question, ok: boolean, missed: string): void {
    const s = this.save.q[q.id] ?? { seen: 0, perfect: 0, miss: 0 };
    s.seen += 1;
    if (!ok) {
      s.miss += 1;
      if (missed) this.save.terms[missed] = (this.save.terms[missed] ?? 0) + 1;
    }
    this.save.q[q.id] = s;
    this.persist();
  }

  private showMenu(): void {
    this.clearCards();
    this.sort.stop();
    if (this.phase === 'runner' || this.ui.classList.contains('running')) {
      this.runner.stop();
      this.ui.classList.remove('running');
      this.worldRoot.visible = true;
      this.resize();
    }
    this.ui.classList.remove('sorting', 'ingame');
    this.phase = 'menu';
    this.duelActive = false;
    this.hidePanels();
    this.bannerEl.classList.remove('show');
    this.promptEl.classList.remove('show');
    this.renderMenu();
    this.menuEl.classList.add('show');
    this.updateHud();
  }

  private toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
      return;
    }
    const done = (): void => {
      if (this.phase === 'menu') this.renderMenu();
    };
    document.documentElement
      .requestFullscreen?.({ navigationUI: 'hide' })
      .then(done)
      .catch(() => {});
  }

  private renderMenu(): void {
    this.menuEl.classList.toggle('home', this.view === 'home');
    this.menuEl.classList.toggle('exam', this.view === 'exam');
    this.menuEl.classList.toggle('bt', this.view === 'build');
    this.menuEl.classList.toggle('tests', this.view === 'tests');
    const render = {
      home: () => this.homeHtml(),
      ninja: () => this.ninjaHtml(),
      gates: () => this.gatesHtml(),
      sort: () => this.sortHtml(),
      duel: () => this.duelHtml(),
      exam: () => examHtml(this.examIndex),
      build: () => this.builder.html(),
      tests: () => this.tests.html(),
    };
    this.menuEl.innerHTML = render[this.view]();
  }

  private fullscreenBtn(): string {
    const canFull = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
    if (!canFull) return '';
    return `<button class="an-btn" data-act="fullscreen">${document.fullscreenElement ? '⤢ Выйти' : '⛶ Во весь экран'}</button>`;
  }

  private homeHtml(): string {
    const total = Math.round(TOPICS.reduce((acc, t) => acc + this.mastery(t.id), 0) / TOPICS.length);
    const tile = (view: MenuView, icon: string, title: string, color: string, stat: string, badge = false): string =>
      `<button class="an-mode" style="--c:${color}" data-act="view" data-view="${view}">${badge ? '<span class="badge">!</span>' : ''}
        <span class="ic">${icon}</span><b>${title}</b><small>${stat}</small></button>`;
    return `<div class="an-homehead"><h1>Анато-Ниндзя</h1>${this.fullscreenBtn()}</div>
      <div class="an-modes">
        ${tile('ninja', '🔪', 'Ниндзя', '#ff5d73', `Рекорд ${this.save.best} · освоено ${total}%`)}
        ${tile('gates', '🚪', 'Ворота', '#4bcffa', `Рекорд ${this.runnerBest()}`)}
        ${tile('sort', '📦', 'Сортировка', '#ffd166', `Звёзды ${this.sort.totalStars()}`)}
        ${tile('duel', '⚔️', 'Дуэль', '#a29bfe', this.duel ? 'Тебя вызвали!' : 'С другом по ссылке', !!this.duel)}
        ${tile('exam', '📖', 'Вопросы Экзамена', '#73ebce', `Итог 10 · ${examCount} карточек`)}
        ${tile('build', '🏗️', 'Стройка', '#ffb563', `Зданий ${this.builder.count} из ${examCount}`)}
        ${tile('tests', '📝', 'База тестов', '#81c7ff', this.tests.caption)}
      </div>`;
  }

  private modeHead(icon: string, title: string, how: string): string {
    return `<div class="an-head"><button class="an-btn small an-back" data-act="view" data-view="home" aria-label="К режимам" title="К режимам (Esc)">←</button><h1>${icon} ${title}</h1></div>
      <p class="an-sub">${how}</p>`;
  }

  private topicCount(): number {
    const enabled = new Set(this.save.topics);
    return QUESTIONS.filter((q) => enabled.has(q.topic)).length;
  }

  private topicsHtml(withTraining: boolean): string {
    const enabled = new Set(this.save.topics);
    const chips = TOPICS.map((t) => {
      const m = this.mastery(t.id);
      const n = QUESTIONS.filter((q) => q.topic === t.id).length;
      return `<button class="an-chip ${enabled.has(t.id) ? '' : 'off'}" style="--c:${t.color}" data-act="topic" data-id="${t.id}" title="${n} вопросов">
        <span class="pct">${m}%</span>${escapeHtml(t.title)}<span class="bar" style="width:${m}%"></span></button>`;
    }).join('');
    const training = withTraining
      ? `<button class="an-btn small ${this.save.training ? 'on' : ''}" data-act="training" title="Ошибки не отнимают сердца">${this.save.training ? '✓ Тренировка' : 'Тренировка'}</button>`
      : '';
    return `<div class="an-row" style="margin-top:4px"><span class="an-label">Темы</span>
        <button class="an-btn small" data-act="all">Все</button>
        <button class="an-btn small" data-act="weak">4 слабые</button>
        <button class="an-btn small" data-act="none">Снять</button>${training}</div>
      <div class="an-topics">${chips}</div>`;
  }

  private ninjaHtml(): string {
    const count = this.topicCount();
    return `${this.modeHead('🔪', 'Ниндзя', '<span class="kb">Зажми кнопку мыши и</span><span class="tch">Веди пальцем и</span> руби карточки, которые отвечают на вопрос. Ловушки не трогай, верные не упускай.')}
      ${this.topicsHtml(true)}
      <div class="an-row an-playrow"><button class="an-btn main" data-act="start" ${count === 0 ? 'disabled' : ''}>Играть ▶</button>
        <span class="an-sub" style="margin:0">Вопросов: ${count} · Рекорд: ${this.save.best}</span></div>`;
  }

  private gatesHtml(): string {
    const count = this.topicCount();
    return `${this.modeHead('🚪', 'Ворота', 'Беги в ворота с верным ответом <span class="kb">(A/D, ←/→ или клик)</span><span class="tch">(тап по левой или правой половине)</span>. Не те ворота не откроются… и придёт Рука.')}
      ${this.topicsHtml(false)}
      <div class="an-row an-playrow"><button class="an-btn main" data-act="runner" ${count === 0 ? 'disabled' : ''}>Бежать ▶</button>
        <span class="an-sub" style="margin:0">Вопросов: ${count} · Рекорд: ${this.runnerBest()}</span></div>`;
  }

  private sortHtml(): string {
    return `${this.modeHead('📦', 'Сортировка', 'Перетащи падающую карточку в нужную коробку <span class="kb">(клик по коробке или 1–4)</span><span class="tch">(или тапни по коробке)</span>. Выбери набор:')}
      <div class="an-topics">${this.sort.menuChips()}</div>
      <div class="an-row an-playrow"><button class="an-btn main" data-act="sort">Самый слабый набор ▶</button>
        <span class="an-sub" style="margin:0">Звёзды: ${this.sort.totalStars()}</span></div>`;
  }

  private duelHtml(): string {
    return `${this.modeHead('⚔️', 'Дуэль', 'У тебя и друга <b>те же вопросы в том же порядке</b>. Сыграй и отправь ссылку в чат. В зачёт идёт первая попытка.')}
      ${this.duelMenuHtml()}`;
  }

  private startRun(asDuel = this.duelActive): void {
    this.duelActive = asDuel && !!this.duel;
    this.view = this.duelActive ? 'duel' : 'ninja';
    const topics = this.activeTopics();
    const pool = QUESTIONS.filter((q) => topics.includes(q.topic));
    if (pool.length === 0) {
      this.showMenu();
      return;
    }
    this.sort.stop();
    if (this.ui.classList.contains('running')) {
      this.runner.stop();
      this.ui.classList.remove('running');
      this.worldRoot.visible = true;
      this.resize();
    }
    this.ui.classList.remove('sorting');
    this.clearCards();
    this.score = 0;
    this.hearts = MAX_HEARTS;
    this.combo = 0;
    this.bestCombo = 0;
    this.wave = 0;
    this.runTerms = {};
    this.runCorrect = 0;
    this.runErrors = 0;
    this.resetRng();
    this.ui.classList.add('ingame');
    this.nextWave();
  }

  private activeTopics(): TopicId[] {
    return this.duelActive && this.duel ? this.duel.topics : this.save.topics;
  }

  private runnerBest(): number {
    try {
      return Number(JSON.parse(localStorage.getItem('anatomy_itog10_runner_v1') ?? '{}').best) || 0;
    } catch {
      return 0;
    }
  }

  private pickQuestion(filter: (q: Question) => boolean = () => true): Question {
    const topics = this.activeTopics();
    const chosen = QUESTIONS.filter((q) => topics.includes(q.topic) && filter(q));
    const pool = chosen.length > 0 ? chosen : QUESTIONS.filter(filter);
    const avoid = new Set(this.recent.slice(-Math.min(8, Math.max(0, pool.length - 1))));
    const candidates = pool.filter((q) => !avoid.has(q.id));
    const list = candidates.length > 0 ? candidates : pool;
    const prevTopic = this.question?.topic;
    const weights = list.map((q) => {
      if (this.duelActive) return q.topic === prevTopic && pool.some((o) => o.topic !== prevTopic) ? 0.35 : 1;
      const s = this.save.q[q.id] ?? { seen: 0, perfect: 0, miss: 0 };
      let w = 1 + (s.seen === 0 ? 1.5 : 0) + (3 * s.miss) / (s.seen + 1);
      if (s.perfect >= 2 && s.miss === 0) w *= 0.5;
      if (q.topic === prevTopic && pool.some((o) => o.topic !== prevTopic)) w *= 0.35;
      return w;
    });
    let r = this.rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i += 1) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  private nextWave(): void {
    this.hidePanels();
    this.wave += 1;
    const q = this.pickQuestion();
    this.question = q;
    this.recent.push(q.id);
    const want = Math.max(2, Math.min(4, Math.round(q.correct.length * 0.6) + 1));
    const distractors = shuffle(q.distractors, this.rng).slice(0, Math.min(want, q.distractors.length));
    this.deck = shuffle([...q.correct, ...distractors], this.rng);
    this.log = { question: q, sliced: new Set(), wrong: new Set(), missed: new Set() };
    const topic = topicOf(q.topic);
    this.bannerEl.style.setProperty('--c', topic.color);
    const waveLabel = this.duelActive ? `⚔ Дуэль · волна ${this.wave} из ${DUEL_WAVES}` : `Волна ${this.wave}`;
    this.bannerEl.innerHTML = `<small>${waveLabel} · ${escapeHtml(topic.title)}</small>
      <h2>${escapeHtml(q.prompt)}</h2><p>Руби правильные: ${q.correct.length} из ${this.deck.length} карточек</p>`;
    this.bannerEl.classList.add('show');
    this.promptEl.style.setProperty('--c', topic.color);
    this.promptEl.innerHTML = `<small>${escapeHtml(topic.title)}</small><b>${escapeHtml(q.prompt)}</b><i></i>`;
    this.promptEl.classList.remove('show');
    this.measureHud();
    this.phase = 'intro';
    this.phaseTimer = 2.0;
    this.spawnTimer = 0;
    this.updateHud();
  }

  private speed(): number {
    return 1 + Math.min(0.55, (this.wave - 1) * 0.025);
  }

  private gravity(): number {
    const sf = this.speed();
    return 6.0 * sf * sf * (this.viewH / 11);
  }

  private spawnCard(term: string): void {
    const q = this.question!;
    const { ru, la } = splitTerm(term);
    const accent = topicOf(q.topic).color;
    const tex = makeCardTexture(ru, la, accent);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), mat);
    mesh.name = `Card:${ru}`;
    const g = this.gravity();
    const halfW = this.viewW / 2;
    const margin = CARD_W / 2 + 0.2;
    const x0 = THREE.MathUtils.randFloat(-halfW + margin, halfW - margin);
    const y0 = -this.viewH / 2 - CARD_H;
    const top = this.viewH / 2 - this.hudWorld - CARD_H / 2;
    const low = Math.min(top, -this.viewH * 0.05);
    const peak = THREE.MathUtils.randFloat(low, top);
    const vy = Math.sqrt(2 * g * (peak - y0));
    const flight = (2 * vy) / g;
    const x1 = THREE.MathUtils.clamp(x0 + THREE.MathUtils.randFloatSpread(this.viewW * 0.5), -halfW + margin, halfW - margin);
    mesh.position.set(x0, y0, 0.5 + Math.random() * 0.3);
    mesh.rotation.z = THREE.MathUtils.randFloatSpread(0.3);
    mesh.renderOrder = 5;
    this.worldRoot.add(mesh);
    this.cards.push({
      term,
      ru,
      la,
      correct: q.correct.includes(term),
      mesh,
      vx: (x1 - x0) / flight,
      vy,
      spin: THREE.MathUtils.randFloatSpread(0.35),
      alive: true,
      w: CARD_W,
      h: CARD_H,
    });
  }

  private cardScreenQuad(card: Card): { x: number; y: number }[] {
    const rect = this.host.mount.getBoundingClientRect();
    const out: { x: number; y: number }[] = [];
    card.mesh.updateMatrixWorld();
    const corners = [
      [-card.w / 2, -card.h / 2],
      [card.w / 2, -card.h / 2],
      [card.w / 2, card.h / 2],
      [-card.w / 2, card.h / 2],
    ];
    const v = new THREE.Vector3();
    for (const [cx, cy] of corners) {
      v.set(cx, cy, 0).applyMatrix4(card.mesh.matrixWorld).project(this.host.camera);
      out.push({ x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height });
    }
    return out;
  }

  private worldToScreen(x: number, y: number, z = 0): { x: number; y: number } {
    const rect = this.host.mount.getBoundingClientRect();
    const v = new THREE.Vector3(x, y, z).project(this.host.camera);
    return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height };
  }

  private sliceSegment(a: { x: number; y: number }, b: { x: number; y: number }): void {
    if (this.phase !== 'wave') return;
    for (const card of this.cards) {
      if (!card.alive) continue;
      if (segmentHitsQuad(a, b, this.cardScreenQuad(card))) this.cutCard(card, a, b);
    }
  }

  private cutCard(card: Card, a: { x: number; y: number }, b: { x: number; y: number }): void {
    card.alive = false;
    const log = this.log!;
    const sp = this.worldToScreen(card.mesh.position.x, card.mesh.position.y, card.mesh.position.z);
    if (card.correct) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const mult = Math.min(5, 1 + Math.floor((this.combo - 1) / 4));
      const pts = 10 * mult;
      this.score += pts;
      this.runCorrect += 1;
      this.strokeHits += 1;
      log.sliced.add(card.term);
      this.burst(card.mesh.position.x, card.mesh.position.y, '#5dff9b', 40, 4.5);
      this.burst(card.mesh.position.x, card.mesh.position.y, topicOf(this.question!.topic).color, 20, 3);
      this.popup(sp.x, sp.y, mult > 1 ? `+${pts} ×${mult}` : `+${pts}`, '#5dff9b');
      this.sfx.slice(this.combo);
    } else {
      this.combo = 0;
      this.runErrors += 1;
      log.wrong.add(card.term);
      this.markTerm(card.term);
      if (!this.training()) this.hearts -= 1;
      this.shake = 0.45;
      this.flash();
      this.burst(card.mesh.position.x, card.mesh.position.y, '#ff4757', 50, 5);
      this.popup(sp.x, sp.y, '✗ Ловушка!', '#ff6b81');
      this.sfx.wrong();
    }
    this.splitCard(card, a, b);
    this.updateHud();
    if (this.hearts <= 0) this.gameOver();
  }

  private splitCard(card: Card, a: { x: number; y: number }, b: { x: number; y: number }): void {
    const dir = new THREE.Vector2(b.x - a.x, -(b.y - a.y));
    if (dir.lengthSq() < 1) dir.set(1, 0);
    dir.normalize();
    const normal = new THREE.Vector2(-dir.y, dir.x);
    const tint = card.correct ? new THREE.Color('#b8ffd0') : new THREE.Color('#ff9aa8');
    for (const side of [1, -1]) {
      const geo = new THREE.PlaneGeometry(card.w, card.h / 2);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i += 1) {
        uv.setY(i, side > 0 ? 0.5 + uv.getY(i) * 0.5 : uv.getY(i) * 0.5);
      }
      geo.translate(0, (side * card.h) / 4, 0);
      const mat = card.mesh.material.clone();
      mat.color = tint.clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(card.mesh.position);
      mesh.rotation.copy(card.mesh.rotation);
      mesh.renderOrder = 4;
      this.worldRoot.add(mesh);
      const push = 3 + Math.random() * 2;
      const n = side > 0 ? normal : normal.clone().multiplyScalar(-1);
      this.shards.push({
        mesh,
        vx: card.vx * 0.4 + n.x * push,
        vy: Math.max(card.vy * 0.3, 0) + n.y * push + 2,
        spin: side * (2 + Math.random() * 3),
        life: 1.1,
      });
    }
    this.worldRoot.remove(card.mesh);
    card.mesh.geometry.dispose();
    card.mesh.material.dispose();
  }

  private markTerm(term: string): void {
    this.runTerms[term] = (this.runTerms[term] ?? 0) + 1;
    this.save.terms[term] = (this.save.terms[term] ?? 0) + 1;
  }

  private flash(): void {
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = '1';
    requestAnimationFrame(() => {
      this.flashEl.style.transition = 'opacity .45s';
      this.flashEl.style.opacity = '0';
    });
  }

  private popup(x: number, y: number, text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'an-pop';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    this.ui.appendChild(el);
    window.setTimeout(() => el.remove(), 1000);
  }

  update(dt: number): void {
    this.time += dt;
    this.bgMat.uniforms.uTime.value = this.time;
    const mp = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i += 1) {
      let y = mp.getY(i) + dt * (0.15 + (i % 5) * 0.05);
      if (y > 15) y = -15;
      mp.setY(i, y);
    }
    mp.needsUpdate = true;
    this.updateParticles(dt);
    this.updateShards(dt);
    if (this.phase === 'sort') this.sort.update(dt);
    if (this.phase === 'runner') {
      this.runner.update(dt);
      return;
    }

    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.bannerEl.classList.remove('show');
        this.promptEl.classList.add('show');
        this.phase = 'wave';
        this.spawnTimer = 0.2;
        this.updateHud();
      }
    } else if (this.phase === 'wave') {
      this.spawnTimer -= dt;
      const alive = this.cards.filter((c) => c.alive).length;
      const maxAlive = this.wave > 8 ? 4 : 3;
      if (this.spawnTimer <= 0 && this.deck.length > 0 && alive < maxAlive) {
        const group = Math.min(this.deck.length, maxAlive - alive, Math.random() < 0.45 ? 2 : 1);
        for (let i = 0; i < group; i += 1) this.spawnCard(this.deck.shift()!);
        this.spawnTimer = (1.15 + Math.random() * 0.5) / this.speed();
      }
    } else if (this.phase === 'review' && this.phaseTimer > 0) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.nextWave();
    }

    this.updateCards(dt);
    if (this.phase === 'wave' && this.deck.length === 0 && this.cards.length === 0) this.finishWave();

    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = this.shake * this.shake * 0.6;
    this.host.camera.position.set(
      this.camBase.x + THREE.MathUtils.randFloatSpread(s),
      this.camBase.y + THREE.MathUtils.randFloatSpread(s),
      this.camBase.z,
    );
    this.host.camera.lookAt(this.camBase.x, this.camBase.y, 0);
    this.drawTrail();
  }

  private updateCards(dt: number): void {
    const g = this.gravity();
    const bottom = -this.viewH / 2 - CARD_H;
    for (const card of this.cards) {
      if (!card.alive) continue;
      card.vy -= g * dt;
      card.mesh.position.x += card.vx * dt;
      card.mesh.position.y += card.vy * dt;
      card.mesh.rotation.z += card.spin * dt;
      if (card.vy < 0 && card.mesh.position.y < bottom) {
        card.alive = false;
        this.worldRoot.remove(card.mesh);
        card.mesh.geometry.dispose();
        card.mesh.material.map?.dispose();
        card.mesh.material.dispose();
        if (card.correct && this.phase === 'wave' && this.log) {
          this.log.missed.add(card.term);
          this.markTerm(card.term);
          this.combo = 0;
          this.runErrors += 1;
          if (!this.training()) this.hearts -= 1;
          const sp = this.worldToScreen(card.mesh.position.x, -this.viewH / 2);
          const rect = this.host.mount.getBoundingClientRect();
          this.popup(THREE.MathUtils.clamp(sp.x, 90, rect.width - 90), rect.height - 50, `Упущено: ${card.ru}`, '#ffc93c');
          this.sfx.miss();
          this.updateHud();
          if (this.hearts <= 0) this.gameOver();
        }
      }
    }
    this.cards = this.cards.filter((c) => c.alive);
  }

  private updateShards(dt: number): void {
    for (const s of this.shards) {
      s.life -= dt;
      s.vy -= 9 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.rotation.z += s.spin * dt;
      s.mesh.material.opacity = Math.max(0, Math.min(1, s.life / 0.6));
      if (s.life <= 0) {
        this.worldRoot.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.map?.dispose();
        s.mesh.material.dispose();
      }
    }
    this.shards = this.shards.filter((s) => s.life > 0);
  }

  private updateParticles(dt: number): void {
    const n = this.pLife.length;
    for (let i = 0; i < n; i += 1) {
      if (this.pLife[i] <= 0) continue;
      this.pLife[i] -= dt;
      const k = Math.max(0, this.pLife[i]);
      this.pVel[i * 3 + 1] -= 7 * dt;
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
      this.pCol[i * 3] = this.pBase[i * 3] * k;
      this.pCol[i * 3 + 1] = this.pBase[i * 3 + 1] * k;
      this.pCol[i * 3 + 2] = this.pBase[i * 3 + 2] * k;
      if (this.pLife[i] <= 0) this.pPos[i * 3 + 1] = -999;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.geometry.attributes.color.needsUpdate = true;
  }

  private drawTrail(): void {
    const ctx = this.trailCtx;
    const c = this.trailCanvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    this.trail = this.trail.filter((p) => this.time - p.t < 0.16);
    if (this.trail.length < 2) return;
    const dpr = c.width / Math.max(1, c.clientWidth);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.shadowColor = '#7fe3ff';
    ctx.shadowBlur = 16;
    const n = this.trail.length;
    for (let i = 1; i < n; i += 1) {
      const k = i / (n - 1);
      ctx.strokeStyle = `rgba(220,248,255,${0.25 + 0.75 * k})`;
      ctx.lineWidth = 1.5 + 7 * k;
      ctx.beginPath();
      ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
      ctx.lineTo(this.trail[i].x, this.trail[i].y);
      ctx.stroke();
    }
  }

  private finishWave(): void {
    const log = this.log!;
    const q = log.question;
    for (const term of q.correct) {
      if (!log.sliced.has(term)) log.missed.add(term);
    }
    const perfect = log.wrong.size === 0 && log.missed.size === 0;
    this.recordQuestion(q, perfect);
    if (perfect && this.hearts < MAX_HEARTS && !this.training()) {
      this.hearts += 1;
      const rect = this.host.mount.getBoundingClientRect();
      this.popup(rect.width / 2, rect.height * 0.3, '+❤ Идеальная волна', '#ff6b81');
    }
    this.sfx.wave(perfect);
    if (this.duelActive && this.wave >= DUEL_WAVES) {
      this.gameOver(true);
      return;
    }
    this.showReview(perfect);
  }

  private recordQuestion(q: Question, perfect: boolean): void {
    const s = this.save.q[q.id] ?? { seen: 0, perfect: 0, miss: 0 };
    s.seen += 1;
    if (perfect) s.perfect += 1;
    else s.miss += 1;
    this.save.q[q.id] = s;
    this.save.best = Math.max(this.save.best, this.score);
    this.persist();
  }

  private reviewHtml(log: WaveLog): string {
    const q = log.question;
    const items = q.correct.map((term) => {
      const { ru, la } = splitTerm(term);
      const cls = log.sliced.has(term) ? 'ok' : 'miss';
      const mark = log.sliced.has(term) ? '✓' : '○';
      return `<li class="${cls}">${mark} ${escapeHtml(ru)} <em>${escapeHtml(la)}</em></li>`;
    });
    for (const term of log.wrong) {
      const { ru, la } = splitTerm(term);
      items.push(`<li class="bad">✗ ${escapeHtml(ru)} <em>${escapeHtml(la)}</em></li>`);
    }
    return `<h3>${escapeHtml(q.prompt)}</h3><ul class="an-list">${items.join('')}</ul>
      <div class="an-note">📖 ${escapeHtml(q.note)}</div>`;
  }

  private showReview(perfect: boolean): void {
    this.phase = 'review';
    this.promptEl.classList.remove('show');
    const log = this.log!;
    const head = perfect
      ? `<h1 style="color:#5dff9b">Идеально! ✨</h1>`
      : `<h1 style="color:#ffc93c">Разбор волны ${this.wave}</h1>`;
    this.reviewEl.innerHTML = `${head}${this.reviewHtml(log)}
      <div class="an-row"><button class="an-btn main" data-act="next">Дальше ▶</button>
      <button class="an-btn small" data-act="menu">Меню</button></div>
      <div class="an-hint">${perfect ? 'Следующая волна через пару секунд… ' : ''}<span class="kb">Space — дальше. </span>✓ разрубил · ○ упустил · ✗ ловушка</div>`;
    this.reviewEl.classList.add('show');
    this.phaseTimer = perfect ? 3.2 : 0;
    this.updateHud();
  }

  private gameOver(finished = false): void {
    if (this.phase === 'over') return;
    const log = this.log;
    if (log && !finished) {
      for (const term of log.question.correct) {
        if (!log.sliced.has(term)) log.missed.add(term);
      }
      this.recordQuestion(log.question, false);
    }
    this.phase = 'over';
    this.deck = [];
    this.promptEl.classList.remove('show');
    this.bannerEl.classList.remove('show');
    this.save.best = Math.max(this.save.best, this.score);
    this.persist();
    const acc = this.runCorrect + this.runErrors > 0 ? Math.round((this.runCorrect / (this.runCorrect + this.runErrors)) * 100) : 0;
    const weak = Object.entries(this.runTerms)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([term]) => {
        const { ru, la } = splitTerm(term);
        return `<li class="miss">${escapeHtml(ru)} <em>${escapeHtml(la)}</em></li>`;
      })
      .join('');
    const record = this.score >= this.save.best && this.score > 0 ? ' 🏆 Новый рекорд!' : '';
    const duel = this.finishDuel(this.score);
    const title = finished ? `Все ${DUEL_WAVES} волн пройдены! ❤×${this.hearts}` : 'Сердца кончились';
    const again = duel
      ? `<button class="an-btn" data-act="duelAgain">Ещё раз (вне зачёта)</button>`
      : `<button class="an-btn main" data-act="start">Ещё раз ▶</button>`;
    this.overEl.innerHTML = `<h1>${title}</h1>
      <div class="an-big">${this.score}<span style="font-size:16px;color:#ffd166">${record}</span></div>
      <p class="an-sub">Волн: ${this.wave} · Точность: ${acc}% · Лучшее комбо: ${this.bestCombo} · Рекорд: ${this.save.best}</p>
      ${duel}
      ${log ? this.reviewHtml(log) : ''}
      ${weak ? `<h3 style="margin-top:12px">Повтори эти термины</h3><ul class="an-list">${weak}</ul>` : ''}
      <div class="an-row">${again}
      <button class="an-btn small" data-act="menu">Меню и темы</button></div>
      <div class="an-hint"><span class="kb">Space — ещё раз. </span>Ошибочные вопросы будут попадаться чаще.</div>`;
    this.overEl.classList.add('show');
    this.updateHud();
  }

  private clearCards(): void {
    for (const card of this.cards) {
      this.worldRoot.remove(card.mesh);
      card.mesh.geometry.dispose();
      card.mesh.material.map?.dispose();
      card.mesh.material.dispose();
    }
    this.cards = [];
    this.deck = [];
  }

  private updateHud(): void {
    const inRun = this.phase !== 'menu';
    const hearts = this.training()
      ? '<span class="an-hearts">∞</span> тренировка'
      : `<span class="an-hearts">${'❤'.repeat(Math.max(0, this.hearts))}<span style="opacity:.25">${'❤'.repeat(Math.max(0, MAX_HEARTS - this.hearts))}</span></span>`;
    this.hudLeft.innerHTML = inRun ? `${hearts}<br>Очки: ${this.score}` : '';
    const combo = this.combo >= 2 ? `<br><span class="an-combo">Комбо ×${this.combo}</span>` : '';
    this.hudRight.innerHTML = inRun ? `${this.duelActive ? `⚔ ${this.wave}/${DUEL_WAVES}` : `Волна ${this.wave}`}${combo}` : '';
    const progress = this.promptEl.querySelector('i');
    if (progress && this.log) {
      progress.textContent = `разрублено ${this.log.sliced.size} из ${this.log.question.correct.length}`;
    }
  }

  resize(): void {
    const rect = this.host.mount.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const aspect = w / h;
    const cam = this.host.camera;
    cam.fov = 50;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    if (aspect < 1) {
      this.viewW = Math.max(8.4, Math.min(13.5, 8.4 + (aspect - 0.5) * 10));
      this.viewH = this.viewW / aspect;
    } else {
      this.viewH = h < 520 ? Math.max(9, 13.5 / aspect) : Math.max(11, 13.5 / aspect);
      this.viewW = this.viewH * aspect;
    }
    const dist = this.viewH / 2 / halfTan;
    this.camBase.set(0, 0, dist);
    cam.position.copy(this.camBase);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    this.measureHud();
    const bg = this.worldRoot.getObjectByName('Backdrop');
    if (bg) {
      const bgH = (dist + 12) * 2 * halfTan * 1.15;
      bg.scale.set(bgH * aspect, bgH, 1);
    }
    this.runner?.resize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.trailCanvas.width = Math.round(w * dpr);
    this.trailCanvas.height = Math.round(h * dpr);
  }

  private measureHud(): void {
    const rect = this.host.mount.getBoundingClientRect();
    const h = Math.max(1, rect.height);
    const prompt = this.promptEl.getBoundingClientRect();
    const used = prompt.height > 0 ? prompt.bottom - rect.top + 8 : 0;
    const px = Math.min(h * 0.32, Math.max(Math.min(110, h * 0.2), used));
    this.hudWorld = (px / h) * this.viewH;
  }

  setPlaying(playing: boolean): void {
    this.ui.style.display = playing ? '' : 'none';
    if (!playing) {
      this.slicing = false;
      this.trail = [];
      this.sort.cancelDrag();
    }
  }

  getState(): Record<string, unknown> {
    const rect = this.host.mount.getBoundingClientRect();
    return {
      phase: this.phase,
      menuView: this.phase === 'menu' ? this.view : undefined,
      examCard: this.phase === 'menu' && this.view === 'exam' && this.examIndex !== null ? this.examIndex + 1 : undefined,
      build: this.phase === 'menu' && this.view === 'build' ? this.builder.getState() : undefined,
      tests: this.phase === 'menu' && this.view === 'tests' ? this.tests.getState() : undefined,
      wave: this.wave,
      score: this.score,
      hearts: this.hearts,
      combo: this.combo,
      best: this.save.best,
      prompt: this.question?.prompt ?? null,
      remaining_deck: this.deck.length,
      sort: this.phase === 'sort' ? this.sort.getState() : undefined,
      runner: this.phase === 'runner' ? this.runner.getState() : undefined,
      viewport: [Math.round(rect.width), Math.round(rect.height)],
      cards: this.cards
        .filter((c) => c.alive)
        .map((c) => {
          const p = this.worldToScreen(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
          return { ru: c.ru, correct: c.correct, x: Math.round(p.x), y: Math.round(p.y) };
        }),
    };
  }

  dispose(): void {
    for (const [target, type, fn] of this.listeners) target.removeEventListener(type, fn);
    this.listeners = [];
    this.clearCards();
    this.sort.dispose();
    this.runner.dispose();
    this.ui.remove();
    this.host.scene.remove(this.worldRoot);
  }
}

function cross(o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function pointInQuad(p: { x: number; y: number }, quad: { x: number; y: number }[]): boolean {
  let sign = 0;
  for (let i = 0; i < quad.length; i += 1) {
    const c = cross(quad[i], quad[(i + 1) % quad.length], p);
    if (c === 0) continue;
    const s = Math.sign(c);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

function segmentsIntersect(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  d: { x: number; y: number },
): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function segmentHitsQuad(a: { x: number; y: number }, b: { x: number; y: number }, quad: { x: number; y: number }[]): boolean {
  if (pointInQuad(a, quad) || pointInQuad(b, quad)) return true;
  for (let i = 0; i < quad.length; i += 1) {
    if (segmentsIntersect(a, b, quad[i], quad[(i + 1) % quad.length])) return true;
  }
  return false;
}
