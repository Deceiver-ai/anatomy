import { SORT_SETS, type SortSet } from './sortData';

export interface SortHooks {
  root: HTMLElement;
  mount: HTMLElement;
  sound: (kind: 'ok' | 'bad' | 'win', streak: number) => void;
  burst: (x: number, y: number, color: string) => void;
  flash: () => void;
}

interface SortSave {
  stars: Record<string, number>;
  best: Record<string, number>;
  miss: Record<string, number>;
}

interface Point {
  x: number;
  y: number;
}

interface Current {
  term: string;
  bin: number;
  x: number;
  y: number;
  dragging: boolean;
  offX: number;
  offY: number;
  flying: boolean;
  flyT: number;
  flyDur: number;
  hold: number;
  from: Point;
  to: Point;
}

const SAVE_KEY = 'anatomy_itog10_sort_v1';
const BIN_COLORS = ['#4bcffa', '#ff9f43', '#2ed573', '#c56cf0'];
const MAX_ITEMS = 14;

const STYLE = `
.so-layer{position:absolute;inset:0;display:none;pointer-events:none}
.so-layer.show{display:block}
.so-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:14px;padding:calc(10px + env(safe-area-inset-top)) calc(64px + env(safe-area-inset-right)) 10px calc(16px + env(safe-area-inset-left));text-shadow:0 2px 6px #000a}
.so-title{flex:1;min-width:0}
.so-title small{display:block;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--c)}
.so-title b{display:block;font-size:19px;line-height:1.2}
.so-bar{height:6px;border-radius:4px;background:#ffffff1a;margin-top:6px;overflow:hidden}
.so-bar i{display:block;height:100%;width:0;background:var(--c);transition:width .25s}
.so-stats{font-weight:800;font-size:15px;text-align:right;line-height:1.35;white-space:nowrap}
.so-streak{color:#ffd166}
.so-card{position:absolute;left:0;top:0;width:min(380px,62%);padding:12px 18px 14px;border-radius:16px;text-align:center;background:linear-gradient(180deg,#26304f,#141a30);border:3px solid var(--c);box-shadow:0 10px 30px #000b,0 0 22px color-mix(in srgb,var(--c) 45%,transparent);will-change:transform;display:none}
.so-card.show{display:block}
.so-card.drag{box-shadow:0 18px 40px #000d,0 0 30px var(--c)}
.so-card .tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#0b1020;background:var(--c);border-radius:6px;padding:1px 7px;margin-bottom:5px}
.so-card .tag:empty{display:none}
.so-card b{display:block;font-size:21px;line-height:1.2}
.so-card em{display:block;font-family:Georgia,serif;color:#9fd8ff;font-size:15px;margin-top:3px}
.so-card .verdict{display:none;margin-top:7px;font-weight:800;font-size:14px;color:#ff6b81}
.so-card.wrong{border-color:#ff4757;background:linear-gradient(180deg,#46203a,#1d1226)}
.so-card.wrong .verdict{display:block}
.so-bins{position:absolute;left:calc(12px + env(safe-area-inset-left));right:calc(12px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));display:flex;gap:10px}
.so-bin{position:relative;flex:1;min-width:0;min-height:clamp(96px,17vh,140px);border:2.5px dashed var(--b);border-radius:18px;background:color-mix(in srgb,var(--b) 13%,#0a0e1ecc);padding:10px 10px 26px;text-align:center;display:flex;flex-direction:column;justify-content:center;transition:transform .12s,background .12s}
.so-bin b{font-size:clamp(13px,1.5vw,17px);line-height:1.2}
.so-bin em{font-family:Georgia,serif;color:#cfe6ff;font-size:12px;margin-top:3px}
.so-bin .key{position:absolute;left:9px;top:6px;font-size:12px;font-weight:900;color:var(--b);opacity:.8}
.so-bin .cnt{position:absolute;left:0;right:0;bottom:6px;font-size:12px;font-weight:800;color:#cdd6f4}
.so-bin.hover{transform:translateY(-6px) scale(1.03);border-style:solid;background:color-mix(in srgb,var(--b) 30%,#0a0e1ecc)}
.so-bin.ok{animation:sook .45s ease-out}
.so-bin.bad{animation:sobad .45s ease-out;border-color:#ff4757}
.so-bin.hint{border-style:solid;box-shadow:0 0 0 3px #2ed573,0 0 26px #2ed573aa}
@keyframes sook{0%{transform:scale(1.08);background:color-mix(in srgb,#2ed573 45%,#0a0e1e)}100%{transform:scale(1)}}
@keyframes sobad{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}
.so-help{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(clamp(96px,17vh,140px) + 30px + env(safe-area-inset-bottom));max-width:92%;text-align:center;font-size:13px;color:#aab6da;text-shadow:0 2px 6px #000;transition:opacity .4s}
.so-res-bins{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px}
.so-res-bins h3{font-size:15px;margin:0 0 4px;color:var(--b)}
.so-res-bins h3 em{display:block;font-family:Georgia,serif;font-weight:400;font-size:12px;color:#cfe6ff}
.so-stars{font-size:44px;letter-spacing:4px;color:#ffd166;text-shadow:0 0 18px #ffd16688;margin:2px 0}
.so-stars span{color:#ffffff26;text-shadow:none}
.an-touch .so-bin .key{display:none}
@media (max-width:640px){
.so-title b{font-size:16px}
.so-stats{font-size:13px}
.so-card{width:min(340px,84%);padding:10px 14px 12px}
.so-card b{font-size:19px}
.so-bins.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.so-bins.grid[data-n="3"] .so-bin:last-child{grid-column:span 2}
.so-bins.grid .so-bin{min-height:clamp(76px,11vh,104px);padding:8px 8px 24px}
.so-bin b{font-size:14px}
.so-layer.grid .so-help{bottom:calc(2 * clamp(76px,11vh,104px) + 48px + env(safe-area-inset-bottom))}
}
`;

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

function split(term: string): [string, string] {
  const [ru, la] = term.split('|');
  return [ru ?? term, la ?? ''];
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function loadSave(): SortSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Partial<SortSave>;
      return { stars: data.stars ?? {}, best: data.best ?? {}, miss: data.miss ?? {} };
    }
  } catch {
    /* storage may be unavailable */
  }
  return { stars: {}, best: {}, miss: {} };
}

export class SortMode {
  private hooks: SortHooks;
  private save = loadSave();
  private set: SortSet | null = null;
  private queue: string[] = [];
  private roundTerms: string[] = [];
  private total = 0;
  private done = 0;
  private cur: Current | null = null;
  private spawnDelay = 0;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private mistakes = 0;
  private missed = new Set<string>();
  private finished = false;
  private active = false;
  private sorted = 0;
  private timers: number[] = [];

  private layer: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private barEl: HTMLElement;
  private statsEl: HTMLDivElement;
  private cardEl: HTMLDivElement;
  private binsEl: HTMLDivElement;
  private helpEl: HTMLDivElement;
  private resultEl: HTMLDivElement;

  constructor(hooks: SortHooks) {
    this.hooks = hooks;
    if (!document.getElementById('so-style')) {
      const style = document.createElement('style');
      style.id = 'so-style';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    const layer = document.createElement('div');
    layer.className = 'so-layer';
    layer.innerHTML = `
      <div class="so-top"><div class="so-title"></div><div class="so-stats"></div></div>
      <div class="so-help"><span class="kb">Перетащи карточку в коробку · или кликни по коробке · или клавиши 1–4</span><span class="tch">Перетащи карточку в коробку или просто тапни по коробке</span></div>
      <div class="so-card"><span class="tag"></span><b></b><em></em><div class="verdict"></div></div>
      <div class="so-bins"></div>
      <div class="an-panel so-result"></div>`;
    hooks.root.appendChild(layer);
    this.layer = layer;
    this.titleEl = layer.querySelector('.so-title')!;
    this.statsEl = layer.querySelector('.so-stats')!;
    this.cardEl = layer.querySelector('.so-card')!;
    this.binsEl = layer.querySelector('.so-bins')!;
    this.helpEl = layer.querySelector('.so-help')!;
    this.resultEl = layer.querySelector('.so-result')!;
    this.barEl = document.createElement('i');
  }

  get isFinished(): boolean {
    return this.finished;
  }

  menuChips(): string {
    return SORT_SETS.map((s) => {
      const stars = this.save.stars[s.id] ?? 0;
      const n = s.bins.reduce((acc, b) => acc + b.terms.length, 0);
      return `<button class="an-chip" style="--c:${s.color}" data-act="sort" data-id="${s.id}" title="${s.bins.length} коробки · ${n} терминов">
        <span class="pct" style="color:#ffd166">${'★'.repeat(stars)}<span style="opacity:.3">${'★'.repeat(3 - stars)}</span></span>${esc(s.title)}<span class="bar" style="width:${(stars / 3) * 100}%"></span></button>`;
    }).join('');
  }

  totalStars(): string {
    const got = SORT_SETS.reduce((acc, s) => acc + (this.save.stars[s.id] ?? 0), 0);
    return `${got}/${SORT_SETS.length * 3}`;
  }

  start(id?: string): void {
    const set = SORT_SETS.find((s) => s.id === id) ?? this.pickWeakest();
    this.set = set;
    this.active = true;
    this.finished = false;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.mistakes = 0;
    this.sorted = 0;
    this.missed.clear();
    this.roundTerms = this.pickTerms(set);
    this.queue = shuffle([...this.roundTerms]);
    this.total = this.roundTerms.length;
    this.done = 0;
    this.cur = null;
    this.spawnDelay = 0.5;
    this.layer.style.setProperty('--c', set.color);
    this.titleEl.innerHTML = `<small>Сортировка · ${set.bins.length} коробки</small><b>${esc(set.title)}</b><div class="so-bar"></div>`;
    this.titleEl.querySelector('.so-bar')!.appendChild(this.barEl);
    this.binsEl.innerHTML = set.bins
      .map((bin, i) => {
        const [ru, la] = split(bin.label);
        return `<div class="so-bin" style="--b:${BIN_COLORS[i % BIN_COLORS.length]}"><span class="key">${i + 1}</span><b>${esc(ru)}</b><em>${esc(la)}</em><span class="cnt"></span></div>`;
      })
      .join('');
    const grid = set.bins.length > 2;
    this.binsEl.dataset.n = String(set.bins.length);
    this.binsEl.classList.toggle('grid', grid);
    this.layer.classList.toggle('grid', grid);
    this.cardEl.classList.remove('show', 'wrong', 'drag');
    this.resultEl.classList.remove('show');
    this.helpEl.style.opacity = '1';
    this.layer.classList.add('show');
    this.refreshHud();
  }

  next(): void {
    const idx = SORT_SETS.findIndex((s) => s.id === this.set?.id);
    this.start(SORT_SETS[(idx + 1) % SORT_SETS.length].id);
  }

  again(): void {
    this.start(this.set?.id);
  }

  stop(): void {
    this.active = false;
    this.cur = null;
    this.layer.classList.remove('show');
    this.resultEl.classList.remove('show');
  }

  cancelDrag(): void {
    if (this.cur) this.cur.dragging = false;
    this.cardEl.classList.remove('drag');
    this.clearHover();
  }

  private pickWeakest(): SortSet {
    const ranked = [...SORT_SETS].sort((a, b) => (this.save.stars[a.id] ?? 0) - (this.save.stars[b.id] ?? 0) || Math.random() - 0.5);
    return ranked[0];
  }

  private pickTerms(set: SortSet): string[] {
    const all = set.bins.flatMap((b) => b.terms);
    if (all.length <= MAX_ITEMS) return all;
    const ranked = shuffle([...all]).sort((a, b) => (this.save.miss[b] ?? 0) - (this.save.miss[a] ?? 0));
    const chosen = ranked.slice(0, MAX_ITEMS);
    for (const bin of set.bins) {
      if (!chosen.some((t) => bin.terms.includes(t))) {
        const idx = chosen.findIndex((t) => set.bins.find((b) => b.terms.includes(t))!.terms.filter((x) => chosen.includes(x)).length > 1);
        chosen[idx >= 0 ? idx : chosen.length - 1] = bin.terms[Math.floor(Math.random() * bin.terms.length)];
      }
    }
    return chosen;
  }

  private binOf(term: string): number {
    return this.set ? this.set.bins.findIndex((b) => b.terms.includes(term)) : -1;
  }

  private size(): { w: number; h: number } {
    return { w: this.layer.clientWidth || 1, h: this.layer.clientHeight || 1 };
  }

  private binRects(): Array<{ x: number; y: number; w: number; h: number }> {
    const base = this.hooks.mount.getBoundingClientRect();
    return Array.from(this.binsEl.children).map((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    });
  }

  private binAt(p: Point): number {
    const rects = this.binRects();
    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      if (p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 10 && p.y <= r.y + r.h + 6) return i;
    }
    return -1;
  }

  private binCenter(i: number): Point {
    const r = this.binRects()[i];
    return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: this.size().w / 2, y: this.size().h };
  }

  private binsTop(): number {
    const rects = this.binRects();
    return rects.length ? Math.min(...rects.map((r) => r.y)) : this.size().h - 120;
  }

  private cardSize(): { w: number; h: number } {
    return { w: this.cardEl.offsetWidth || 300, h: this.cardEl.offsetHeight || 90 };
  }

  private spawn(): void {
    const term = this.queue.shift();
    if (!term || !this.set) return;
    const [ru, la] = split(term);
    const bin = this.binOf(term);
    this.cardEl.querySelector('.tag')!.textContent = this.set.bins[bin]?.tags[term] ?? '';
    this.cardEl.querySelector('b')!.textContent = ru;
    this.cardEl.querySelector('em')!.textContent = la;
    this.cardEl.querySelector('.verdict')!.textContent = '';
    this.cardEl.classList.remove('wrong', 'drag');
    this.cardEl.classList.add('show');
    const { w } = this.size();
    const card = this.cardSize();
    const x = w / 2 + (Math.random() - 0.5) * Math.max(0, w - card.w - 40) * 0.6;
    this.cur = {
      term,
      bin,
      x,
      y: 80 + card.h / 2,
      dragging: false,
      offX: 0,
      offY: 0,
      flying: false,
      flyT: 0,
      flyDur: 0,
      hold: 0,
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
    };
    this.applyCard(1, 0);
  }

  private fallSpeed(): number {
    const card = this.cardSize();
    const dist = Math.max(80, this.binsTop() - (80 + card.h));
    const duration = Math.max(3.4, 8.5 - this.streak * 0.35 - this.sorted * 0.05);
    return dist / duration;
  }

  private applyCard(scale: number, opacity = 1): void {
    if (!this.cur) return;
    const card = this.cardSize();
    const tilt = this.cur.dragging ? 0 : Math.sin(this.cur.y * 0.02) * 2;
    this.cardEl.style.transform = `translate(${this.cur.x - card.w / 2}px, ${this.cur.y - card.h / 2}px) rotate(${tilt}deg) scale(${scale})`;
    this.cardEl.style.opacity = String(opacity);
  }

  update(dt: number): void {
    if (!this.active || this.finished) return;
    const cur = this.cur;
    if (!cur) {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0) {
        if (this.queue.length > 0) this.spawn();
        else this.finish();
      }
      return;
    }
    if (cur.flying) {
      if (cur.hold > 0) {
        cur.hold -= dt;
        this.applyCard(1.04);
        return;
      }
      cur.flyT += dt;
      const k = Math.min(1, cur.flyT / cur.flyDur);
      const e = k * k * (3 - 2 * k);
      cur.x = cur.from.x + (cur.to.x - cur.from.x) * e;
      cur.y = cur.from.y + (cur.to.y - cur.from.y) * e - Math.sin(k * Math.PI) * 40;
      this.applyCard(1 - 0.7 * e, 1 - e * 0.8);
      if (k >= 1) {
        this.cardEl.classList.remove('show');
        this.cur = null;
        this.spawnDelay = 0.18;
      }
      return;
    }
    if (!cur.dragging) {
      cur.y += this.fallSpeed() * dt;
      const card = this.cardSize();
      if (cur.y + card.h * 0.2 >= this.binsTop()) {
        this.judge(-1);
        return;
      }
    }
    this.applyCard(cur.dragging ? 1.05 : 1);
  }

  pointerDown(p: Point): void {
    const cur = this.cur;
    if (!this.active || this.finished || !cur || cur.flying) return;
    const card = this.cardSize();
    const inside = Math.abs(p.x - cur.x) <= card.w / 2 + 14 && Math.abs(p.y - cur.y) <= card.h / 2 + 14;
    if (inside) {
      cur.dragging = true;
      cur.offX = p.x - cur.x;
      cur.offY = p.y - cur.y;
      this.cardEl.classList.add('drag');
      this.helpEl.style.opacity = '0';
      return;
    }
    const bin = this.binAt(p);
    if (bin >= 0) this.judge(bin);
  }

  pointerMove(p: Point): void {
    const cur = this.cur;
    if (!cur || !cur.dragging) return;
    cur.x = p.x - cur.offX;
    cur.y = p.y - cur.offY;
    const hover = this.binAt(p) >= 0 ? this.binAt(p) : this.binAt({ x: cur.x, y: cur.y });
    Array.from(this.binsEl.children).forEach((el, i) => el.classList.toggle('hover', i === hover));
    this.applyCard(1.05);
  }

  pointerUp(p: Point): void {
    const cur = this.cur;
    if (!cur || !cur.dragging) return;
    cur.dragging = false;
    this.cardEl.classList.remove('drag');
    this.clearHover();
    let bin = this.binAt(p);
    if (bin < 0) bin = this.binAt({ x: cur.x, y: cur.y });
    if (bin >= 0) {
      this.judge(bin);
      return;
    }
    const card = this.cardSize();
    cur.y = Math.min(cur.y, this.binsTop() - card.h * 0.6);
  }

  key(index: number): void {
    const cur = this.cur;
    if (!this.active || this.finished || !cur || cur.flying || !this.set) return;
    if (index >= 0 && index < this.set.bins.length) this.judge(index);
  }

  private clearHover(): void {
    Array.from(this.binsEl.children).forEach((el) => el.classList.remove('hover'));
  }

  private flashBin(i: number, cls: string, ms: number): void {
    const el = this.binsEl.children[i] as HTMLElement | undefined;
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    this.timers.push(window.setTimeout(() => el.classList.remove(cls), ms));
  }

  private popup(x: number, y: number, text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'an-pop';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    el.textContent = text;
    this.layer.appendChild(el);
    this.timers.push(window.setTimeout(() => el.remove(), 1000));
  }

  private judge(choice: number): void {
    const cur = this.cur;
    if (!cur || !this.set) return;
    cur.dragging = false;
    this.cardEl.classList.remove('drag');
    this.clearHover();
    const target = this.binCenter(cur.bin);
    cur.from = { x: cur.x, y: cur.y };
    cur.to = target;
    cur.flying = true;
    cur.flyT = 0;
    if (choice === cur.bin) {
      this.streak += 1;
      this.sorted += 1;
      this.done += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const mult = Math.min(5, 1 + Math.floor(this.streak / 3));
      const gain = 10 * mult;
      this.score += gain;
      cur.flyDur = 0.26;
      cur.hold = 0;
      this.flashBin(choice, 'ok', 450);
      this.popup(target.x, target.y - 60, mult > 1 ? `+${gain} ×${mult}` : `+${gain}`, '#7bed9f');
      this.hooks.burst(target.x, target.y - 20, BIN_COLORS[choice % BIN_COLORS.length]);
      this.hooks.sound('ok', this.streak);
    } else {
      this.streak = 0;
      this.mistakes += 1;
      this.missed.add(cur.term);
      this.save.miss[cur.term] = (this.save.miss[cur.term] ?? 0) + 1;
      this.persist();
      const [ru] = split(this.set.bins[cur.bin].label);
      this.cardEl.querySelector('.verdict')!.textContent = `${choice < 0 ? 'Не успел! ' : ''}Правильно → ${ru}`;
      this.cardEl.classList.add('wrong');
      cur.flyDur = 0.7;
      cur.hold = 1.0;
      if (choice >= 0) this.flashBin(choice, 'bad', 450);
      this.flashBin(cur.bin, 'hint', 1700);
      const at = Math.min(this.queue.length, 2 + Math.floor(Math.random() * 2));
      this.queue.splice(at, 0, cur.term);
      this.hooks.sound('bad', 0);
      this.hooks.flash();
    }
    this.refreshHud();
  }

  private refreshHud(): void {
    if (!this.set) return;
    this.barEl.style.width = `${(this.done / Math.max(1, this.total)) * 100}%`;
    const streak = this.streak >= 2 ? `<br><span class="so-streak">Серия ${this.streak} · ×${Math.min(5, 1 + Math.floor(this.streak / 3))}</span>` : '';
    this.statsEl.innerHTML = `Очки: ${this.score}<br>Ошибок: ${this.mistakes}${streak}`;
    const counts = this.set.bins.map((bin) => {
      const inRound = this.roundTerms.filter((t) => bin.terms.includes(t));
      const left = inRound.filter((t) => this.queue.includes(t) || this.cur?.term === t).length;
      return `${inRound.length - left}/${inRound.length}`;
    });
    Array.from(this.binsEl.children).forEach((el, i) => {
      const cnt = el.querySelector('.cnt');
      if (cnt) cnt.textContent = counts[i];
    });
  }

  private persist(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage may be unavailable */
    }
  }

  private finish(): void {
    if (!this.set || this.finished) return;
    this.finished = true;
    const set = this.set;
    const stars = this.mistakes === 0 ? 3 : this.mistakes <= 2 ? 2 : 1;
    const prevStars = this.save.stars[set.id] ?? 0;
    const prevBest = this.save.best[set.id] ?? 0;
    this.save.stars[set.id] = Math.max(prevStars, stars);
    this.save.best[set.id] = Math.max(prevBest, this.score);
    for (const term of this.roundTerms) {
      if (!this.missed.has(term) && this.save.miss[term]) this.save.miss[term] = Math.max(0, this.save.miss[term] - 1);
    }
    this.persist();
    this.hooks.sound('win', stars === 3 ? 1 : 0);
    const accuracy = Math.round((this.total / (this.total + this.mistakes)) * 100);
    const bins = set.bins
      .map((bin, i) => {
        const [ru, la] = split(bin.label);
        const items = bin.terms
          .map((t) => {
            const [tr, tl] = split(t);
            const cls = this.missed.has(t) ? 'miss' : this.roundTerms.includes(t) ? 'ok' : '';
            const tag = bin.tags[t] ? ` <small style="color:#8d99c0">(${esc(bin.tags[t])})</small>` : '';
            return `<li class="${cls}">${esc(tr)}${tag} <em>${esc(tl)}</em></li>`;
          })
          .join('');
        return `<div style="--b:${BIN_COLORS[i % BIN_COLORS.length]}"><h3>${esc(ru)}<em>${esc(la)}</em></h3><ul class="an-list">${items}</ul></div>`;
      })
      .join('');
    const record = this.score > prevBest ? ' · 🏆 новый рекорд!' : '';
    this.resultEl.innerHTML = `
      <h1>${esc(set.title)}</h1>
      <div class="so-stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></div>
      <p class="an-sub">Очки: ${this.score}${record} · ошибок: ${this.mistakes} · точность ${accuracy}% · лучшая серия ${this.bestStreak}<br>
      ★★★ — без ошибок, ★★ — до двух ошибок. Жёлтым отмечены термины, где ты ошибся.</p>
      <div class="so-res-bins">${bins}</div>
      <div class="an-row"><button class="an-btn main" data-act="sortAgain">Ещё раз ▶</button>
      <button class="an-btn" data-act="sortNext">Следующий набор</button>
      <button class="an-btn small" data-act="menu">Меню</button></div>
      <div class="an-hint kb">Space — ещё раз · N — следующий набор · Esc — меню</div>`;
    this.resultEl.classList.add('show');
    this.resultEl.scrollTop = 0;
    this.refreshHud();
  }

  getState(): Record<string, unknown> {
    const rects = this.binRects();
    return {
      set: this.set?.id ?? null,
      finished: this.finished,
      score: this.score,
      streak: this.streak,
      mistakes: this.mistakes,
      done: this.done,
      total: this.total,
      queue: this.queue.length,
      card: this.cur
        ? { ru: split(this.cur.term)[0], bin: this.cur.bin, x: Math.round(this.cur.x), y: Math.round(this.cur.y), flying: this.cur.flying }
        : null,
      bins: (this.set?.bins ?? []).map((b, i) => ({
        label: split(b.label)[0],
        x: rects[i] ? Math.round(rects[i].x + rects[i].w / 2) : 0,
        y: rects[i] ? Math.round(rects[i].y + rects[i].h / 2) : 0,
      })),
    };
  }

  dispose(): void {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    this.layer.remove();
  }
}
