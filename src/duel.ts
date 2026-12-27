import { QUESTIONS, TOPICS, type TopicId } from './data';

export type DuelMode = 'ninja' | 'gates';

export interface DuelResult {
  name: string;
  score: number;
}

export interface Duel {
  mode: DuelMode;
  seed: number;
  topics: TopicId[];
  results: DuelResult[];
  versionOk: boolean;
}

export const DUEL_WAVES = 10;
const NAME_KEY = 'anatomy_duel_name';
const PLAYED_KEY = 'anatomy_duel_played_v1';
const MAX_RESULTS = 8;

export const DUEL_TITLE: Record<DuelMode, string> = {
  ninja: `Ниндзя · ${DUEL_WAVES} волн`,
  gates: 'Ворота · до первой ошибки',
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dataHash(): string {
  let h = 2166136261;
  for (const q of QUESTIONS) {
    const s = `${q.id}|${q.correct.length}|${q.distractors.length};`;
    for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 5);
}

function topicMask(topics: TopicId[]): string {
  return TOPICS.reduce((acc, t, i) => (topics.includes(t.id) ? acc + 2 ** i : acc), 0).toString(36);
}

function maskTopics(mask: string): TopicId[] {
  const n = parseInt(mask, 36) || 0;
  return TOPICS.filter((_, i) => Math.floor(n / 2 ** i) % 2 === 1).map((t) => t.id);
}

export function duelKey(duel: Duel): string {
  return `${duel.mode}-${duel.seed.toString(36)}-${topicMask(duel.topics)}`;
}

export function newDuel(mode: DuelMode, topics: TopicId[]): Duel {
  const seed = Math.floor(Math.random() * 2176782335) + 1;
  return { mode, seed, topics: topics.length > 0 ? topics : TOPICS.map((t) => t.id), results: [], versionOk: true };
}

export function readDuelFromUrl(): Duel | null {
  try {
    const params = new URLSearchParams(location.search);
    const raw = params.get('duel');
    if (!raw) return null;
    const [mode, seed36, mask] = raw.split('-');
    if (mode !== 'ninja' && mode !== 'gates') return null;
    const seed = parseInt(seed36 ?? '', 36);
    const topics = maskTopics(mask ?? '');
    if (!Number.isFinite(seed) || seed <= 0 || topics.length === 0) return null;
    const results = params
      .getAll('r')
      .map((entry) => {
        const cut = entry.lastIndexOf(':');
        return { name: cleanName(entry.slice(0, cut)), score: Math.max(0, Math.floor(Number(entry.slice(cut + 1)))) };
      })
      .filter((r) => r.name && Number.isFinite(r.score))
      .slice(0, MAX_RESULTS);
    const v = params.get('v');
    return { mode, seed, topics, results, versionOk: !v || v === dataHash() };
  } catch {
    return null;
  }
}

export function duelUrl(duel: Duel): string {
  const params = new URLSearchParams();
  params.set('duel', duelKey(duel));
  params.set('v', dataHash());
  for (const r of duel.results) params.append('r', `${r.name}:${r.score}`);
  return `${location.origin}${location.pathname}?${params.toString()}`;
}

export function cleanName(name: string): string {
  return name.replace(/[:&?#<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

export function loadName(): string {
  try {
    const saved = cleanName(localStorage.getItem(NAME_KEY) ?? '');
    if (saved) return saved;
    const fresh = `Игрок ${Math.floor(100 + Math.random() * 900)}`;
    localStorage.setItem(NAME_KEY, fresh);
    return fresh;
  } catch {
    return 'Игрок';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, cleanName(name));
  } catch {
    /* storage may be unavailable */
  }
}

function loadPlayed(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PLAYED_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function playedScore(duel: Duel): number | null {
  const score = loadPlayed()[duelKey(duel)];
  return typeof score === 'number' ? score : null;
}

export function recordDuel(duel: Duel, name: string, score: number): boolean {
  if (playedScore(duel) !== null) return false;
  const played = loadPlayed();
  played[duelKey(duel)] = score;
  try {
    localStorage.setItem(PLAYED_KEY, JSON.stringify(played));
  } catch {
    /* storage may be unavailable */
  }
  duel.results = [...duel.results.filter((r) => r.name !== name), { name, score }].slice(-MAX_RESULTS);
  return true;
}

export async function shareDuel(duel: Duel, name: string): Promise<'shared' | 'copied' | 'failed'> {
  const url = duelUrl(duel);
  const mine = duel.results.find((r) => r.name === name);
  const unit = duel.mode === 'ninja' ? 'очков' : 'ворот';
  const text = mine
    ? `⚔ Анато-Ниндзя, дуэль «${DUEL_TITLE[duel.mode]}»: у меня ${mine.score} ${unit}. Побьёшь? Вопросы те же.`
    : `⚔ Анато-Ниндзя, дуэль «${DUEL_TITLE[duel.mode]}». Вопросы у нас одинаковые!`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Анато-Ниндзя: дуэль', text, url });
      return 'shared';
    }
  } catch (err) {
    if ((err as DOMException)?.name === 'AbortError') return 'failed';
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    window.prompt('Скопируй ссылку и отправь другу:', url);
    return 'copied';
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

export function standingsHtml(duel: Duel, me: string, myScore: number | null): string {
  const rows = duel.results.filter((r) => r.name !== me);
  if (myScore !== null) rows.push({ name: me, score: myScore });
  rows.sort((a, b) => b.score - a.score);
  const unit = duel.mode === 'ninja' ? 'очк.' : 'ворот';
  const medals = ['🥇', '🥈', '🥉'];
  let verdict = '';
  const rivals = duel.results.filter((r) => r.name !== me);
  if (myScore !== null && rivals.length > 0) {
    const top = Math.max(...rivals.map((r) => r.score));
    if (myScore > top) verdict = `<div class="an-verdict win">🏆 Победа! ${myScore} : ${top}</div>`;
    else if (myScore === top) verdict = `<div class="an-verdict">🤝 Ничья ${myScore} : ${top}</div>`;
    else verdict = `<div class="an-verdict lose">😤 Поражение ${myScore} : ${top}. Реванш?</div>`;
  }
  const list = rows
    .map((r, i) => {
      const mine = r.name === me && myScore !== null;
      return `<li class="${mine ? 'me' : ''}">${medals[i] ?? `${i + 1}.`} <b>${escapeHtml(r.name)}</b>${mine ? ' (ты)' : ''} — ${r.score} ${unit}</li>`;
    })
    .join('');
  return `${verdict}${list ? `<ol class="an-standings">${list}</ol>` : ''}`;
}

export function duelPanelHtml(duel: Duel, me: string, score: number, counted: boolean): string {
  const solo = duel.results.every((r) => r.name === me);
  const note = counted
    ? solo
      ? 'Отправь ссылку другу: у него будут те же вопросы, и он увидит твой счёт.'
      : 'Отправь ссылку обратно, чтобы соперник увидел итог.'
    : `Эта попытка вне зачёта: в дуэли считается первый забег (${playedScore(duel) ?? score}).`;
  return `<div class="an-duel">
    <h3>⚔ Дуэль: ${DUEL_TITLE[duel.mode]}</h3>
    ${standingsHtml(duel, me, playedScore(duel) ?? score)}
    <p class="an-sub" style="margin:6px 0 0">${note}</p>
    <div class="an-row"><button class="an-btn main" data-act="duelShare">📤 Отправить вызов</button>
    <span class="an-sub an-share-status" style="margin:0"></span></div>
  </div>`;
}
