import { final10 } from './examData';
import { plans } from './buildPlans';
import { siteHtml } from './site';
import './builder.css';

const storageKey = 'anatomy_itog10_city_v1';
const buildings = final10.map(card => ({ ...card, steps: plans[card.diagram] }));

function loadProgress() {
  let saved: Record<string, number> = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') ?? {}; } catch { /* Optional storage */ }
  return buildings.map(({ diagram, steps }) => {
    const n = saved[diagram];
    return Number.isInteger(n) && n >= 0 && n <= steps.length ? n : 0;
  });
}

export class Builder {
  private progress = loadProgress();
  private options: string[] = [];
  private tried = new Set<number>();
  private inspect: number | null = null;
  private placed = false;
  built = 0;
  index: number | null = null;

  constructor(private shuffle: (items: string[]) => string[]) {}

  private get card() { return buildings[this.index!]; }
  private get current() { return this.card.steps[this.built]; }
  private completed(i: number) { return this.progress[i] === buildings[i].steps.length; }
  get count() { return buildings.filter((_, i) => this.completed(i)).length; }
  get next() {
    const start = this.index === null ? 0 : (this.index + 1) % buildings.length;
    for (let offset = 0; offset < buildings.length; offset++) {
      const i = (start + offset) % buildings.length;
      if (!this.completed(i)) return i;
    }
    return start;
  }

  open(index: number | null, replay = false) {
    this.index = index;
    this.built = index === null || replay ? 0 : this.progress[index];
    this.newTurn();
  }

  private newTurn() {
    this.tried.clear();
    this.inspect = null;
    this.placed = false;
    this.options = this.index !== null && this.current ? this.shuffle(this.current.options) : [];
  }

  choose(i: number) {
    if (!this.options[i] || this.tried.has(i)) return;
    this.inspect = null;
    if (this.options[i] !== this.current.name) {
      this.tried.add(i);
      this.placed = false;
      return 'retry';
    }
    this.built++;
    // Rebuilding a finished tower never removes its completion mark.
    const index = this.index!;
    this.progress[index] = Math.max(this.progress[index], this.built);
    try {
      localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(
        buildings.map(({ diagram }, j) => [diagram, this.progress[j]])
      )));
    } catch { /* Keep playing in memory. */ }
    this.newTurn();
    this.placed = true;
    return this.current ? 'placed' : 'complete';
  }

  review(floor: number) {
    this.placed = false;
    this.inspect = this.inspect === floor ? null : floor;
  }

  getState() {
    const city = { completed: this.count, total: buildings.length };
    if (this.index === null) return city;
    return { ...city, building: this.index + 1, built: this.built, steps: this.card.steps.length,
      task: this.current?.task, choices: this.options, retry: this.tried.size > 0, review: this.inspect };
  }

  private listHtml() {
    const rows = buildings.map(({ title, topic, steps }, i) => {
      const heading = topic === buildings[i - 1]?.topic ? '' : `<h2>${topic}</h2>`;
      return `${heading}<button class="exam-item ${this.completed(i) ? 'bt-done' : ''}" data-act="build" data-index="${i}">
        <span>${String(i + 1).padStart(2, '0')}</span>${title}<b>${this.completed(i) ? '✓' : this.progress[i] + '/' + steps.length}</b>
      </button>`;
    });
    return `<div class="an-head">
      <button class="an-btn small an-back" data-act="view" data-view="home" aria-label="К режимам">←</button>
      <h1>Стройка</h1><strong>${this.count} / ${buildings.length} готово</strong>
    </div>
    <p class="an-sub">Поставь фундамент и добавляй этажи. Золотая стрелка ведёт от источника к новому блоку. Ошибки дают подсказки, этажи сохраняются.</p>
    <button class="an-btn bt-start" data-act="build" data-index="${this.next}">${this.completed(this.next) ? 'Повторить' : this.progress[this.next] ? 'Продолжить' : 'Начать'} · ${buildings[this.next].title} →</button>
    <nav class="exam-index" aria-label="Здания по вопросам экзамена">${rows.join('')}</nav>`;
  }

  html() {
    if (this.index === null) return this.listHtml();
    const { steps, title, prives } = this.card;
    const hint = this.tried.size > 0 && this.inspect === null;
    const selected = this.inspect ?? (hint ? this.built : this.built - 1);
    const note = steps[selected];
    const focus = this.inspect ?? Math.min(this.built, steps.length - 1);
    const feedback = note
      ? `<strong>${hint ? 'Попробуй ещё · ' : this.inspect === null ? '✓ ' : ''}${note.name}</strong>${note.note}`
      : 'Нажми на ответ или перетащи блок за номер на стройку. Нажми на готовый этаж, чтобы повторить пояснение.';
    const content = this.current ? `
      <div class="bt-step">${this.built ? 'Этаж ' + this.built : 'Фундамент'}<span>${this.built + 1} / ${steps.length}</span></div>
      <h2>${this.current.task}</h2>
      <div class="bt-options">${this.options.map((name, i) => `<button data-act="place" data-index="${i}" ${this.tried.has(i) ? 'disabled' : ''}>
        <span>${this.tried.has(i) ? '×' : i + 1}</span>${name}</button>`).join('')}</div>
    ` : `
      <div class="bt-step">Построено · ${this.count} из ${buildings.length}</div>
      <h2>${this.count === buildings.length ? 'Весь город построен!' : 'Здание готово!'}</h2>
      <p class="an-sub">Нажми на любой этаж, чтобы повторить связь, или открой карточку со схемой.</p>
      <button class="an-btn bt-start" data-act="build" data-index="${this.count === buildings.length ? '' : this.next}">${this.count === buildings.length ? 'Все здания' : 'Следующее здание →'}</button>
      <button class="an-btn" data-act="rebuild">↻ Построить заново</button>
    `;
    return `<div class="bt-bar">
        <button class="an-btn small" data-act="build" title="Все здания (Esc)">← Здания</button>
        <h1><span>№ ${this.index + 1}</span> ${title}</h1>
        <button class="an-btn small" data-act="exam" data-index="${this.index}">К вопросу ↗</button>
      </div>
      <div class="bt-layout">
        ${siteHtml(steps, this.built, focus, this.placed, this.index)}
        <section class="bt-work" aria-live="polite">
          ${content}
          <div class="bt-note ${hint ? 'bt-hint' : ''}">${feedback}</div>
          <small>Привес, с. ${prives}${this.card.sapin ? ' · Сапин, т. 3, с. ' + this.card.sapin : ''}</small>
        </section>
      </div>`;
  }
}

// Keep native taps and keyboard clicks. On a phone the number is the drag handle
// so the rest of each long answer can still be used to scroll the page.
export function grabBlock(event: PointerEvent, panel: HTMLElement, place: (i: number) => void) {
  const target = event.target as HTMLElement;
  const button = target.closest<HTMLButtonElement>('[data-act="place"]:enabled');
  if (!button || !event.isPrimary || event.button !== 0) return;
  if (event.pointerType === 'touch' && target === button) return;
  const site = panel.querySelector<HTMLElement>('.bt-site')!;
  const ghost = document.createElement('div');
  ghost.className = 'bt-carry';
  ghost.textContent = button.lastChild!.textContent;
  const overSite = (e: PointerEvent) => {
    const r = site.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  const events = new AbortController();
  const options = { signal: events.signal };
  const finish = () => {
    events.abort();
    ghost.remove();
    site.classList.remove('bt-target');
  };
  button.setPointerCapture(event.pointerId);
  button.addEventListener('pointermove', e => {
    if (e.pointerId !== event.pointerId) return;
    if (!ghost.isConnected) {
      if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 8) return;
      panel.appendChild(ghost);
    }
    const box = panel.getBoundingClientRect();
    ghost.style.left = `${e.clientX - box.left}px`;
    ghost.style.top = `${e.clientY - box.top + panel.scrollTop}px`;
    site.classList.toggle('bt-target', overSite(e));
  }, options);
  button.addEventListener('pointerup', e => {
    if (e.pointerId !== event.pointerId) return;
    const dragged = ghost.isConnected;
    finish();
    if (!dragged) return;
    // Pointer capture also directs the release click to the source on a cancelled drop.
    const cancelClick = (click: Event) => click.stopPropagation();
    button.addEventListener('click', cancelClick, { once: true });
    setTimeout(() => button.removeEventListener('click', cancelClick), 0);
    if (overSite(e)) place(Number(button.dataset.index));
  }, options);
  button.addEventListener('lostpointercapture', finish, options);
}
