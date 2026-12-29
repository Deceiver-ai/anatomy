import { bank, sections, type TestQuestion } from './questions';
import { TestSession } from './session';
import { figureHtml } from './figures';
import './tests.css';

const action = (name: string, index = -1) => `data-act="test" data-test="${name}" data-index="${index}"`;
const back = `<button class="an-btn small" ${action('topics')}>← Темы</button>`;
const source = (q: TestQuestion) => `с. ${q.page} · ${q.ref.startsWith('рис.') ? '' : '№ '}${q.ref}`;
const count = (n: number) => `${n} вопрос${n % 100 >= 11 && n % 100 <= 14 ? 'ов' : n % 10 === 1 ? '' : [2,3,4].includes(n % 10) ? 'а' : 'ов'}`;

export class TestBank extends TestSession {
  readonly caption = `${sections.length} разделов · ${count(bank.length)}`;

  html() {
    if (this.screen === 'topics') return this.settings();
    if (this.screen === 'result') return this.results();
    return this.card();
  }

  private settings() {
    const n = this.pool.length;
    return `<div class="an-head">
      <button class="an-btn small an-back" data-act="view" data-view="home" aria-label="К режимам">←</button>
      <h1>База тестов</h1><span class="tb-meta">${this.caption}</span>
    </div>
    <div class="tb-row tb-setup">
      <span>Выбери одну или несколько тем</span>
      <button class="tb-link" ${action('all')}>${this.topics.size === sections.length ? 'Снять выбор' : 'Выбрать все'}</button>
    </div>
    <div class="tb-topics">${sections.map((s, i) => `
      <button class="tb-topic" ${action('topic', i)} aria-pressed="${this.topics.has(i)}">
        <span class="tb-tick">${this.topics.has(i) ? '✓' : ''}</span>
        <b>${s.title}</b><strong>${s.questions.length}</strong><small>${s.detail}</small>
      </button>`).join('')}
    </div>
    <div class="tb-row tb-settings">
      <button class="tb-mix" ${action('mix')} aria-pressed="${this.mix}"><i></i>Перемешать вопросы</button>
      <span class="kb">1–6 · темы &nbsp; Enter · старт</span>
    </div>
    <div class="tb-row tb-actions">
      ${this.round.order.length ? `<button class="an-btn" ${action('resume')}>${this.complete ? 'Результаты' : 'Продолжить'} · ${this.answered}/${this.round.order.length}</button>` : ''}
      <button class="an-btn tb-main" ${action('start')} ${n ? '' : 'disabled'}>${this.round.order.length ? 'Новый тест' : 'Начать тест'}${n ? ' · ' + count(n) : ''} →</button>
    </div>`;
  }

  private card() {
    const q = this.question;
    const multi = q.correct.length > 1;
    const checked = !!this.answer;
    const right = checked && this.right(this.id);
    const { cursor, order } = this.round;
    const selected = this.answer ?? Array.from(this.picked);
    const options = this.choices.map((value, i) => {
      const picked = selected.includes(value);
      const correct = value < q.correct.length;
      const mark = checked ? correct ? picked ? '✓' : '+' : picked ? '×' : '' : picked ? '✓' : '';
      const state = checked ? correct ? 'tb-good' : picked ? 'tb-bad' : '' : picked ? 'tb-picked' : '';
      const label = checked && mark ? (mark === '+' ? 'Пропущено' : correct ? 'Верно' : 'Ошибка') : '';
      return `<button class="tb-answer ${state}" ${action('pick', i)} aria-pressed="${picked}" ${checked ? 'disabled' : ''}>
        <span aria-label="${label}">${mark || i + 1}</span>${q.options[value]}</button>`;
    }).join('');
    return `<div class="tb-row tb-nav">${back}
      <strong>Вопрос ${cursor + 1} из ${order.length}</strong>
      <button class="an-btn small" ${action('list')}>Список</button>
    </div>
    <div class="tb-track"><div style="width:${100 * this.answered / order.length}%"></div></div>
    <div class="tb-row tb-meta"><b>${sections[q.topic].title}</b><span>PDF · ${source(q)}</span></div>
    <h2>${q.prompt}</h2>
    <div class="tb-task ${q.figure ? 'tb-illustrated' : ''}">
      ${q.figure ? figureHtml(q.figure) : ''}
      <div>
        <div class="tb-row tb-prompt"><span>${multi ? 'Отметь все верные ответы' : 'Выбери один ответ'}</span>
          <span class="kb">Клавиши 1–${q.options.length}</span></div>
        <div class="tb-options ${q.options.length > 5 ? 'tb-many' : ''}">${options}</div>
      </div>
    </div>
    ${checked && q.note ? `<p class="tb-note">${q.note}</p>` : ''}
    <div class="tb-row tb-footer">
      <div role="status">${checked ?
        `<b class="${right ? 'tb-positive' : 'tb-negative'}">${right ? '✓ Верно' : 'Есть ошибка'}</b>
         ${!right && multi && q.correct.some((_, i) => !selected.includes(i)) ? '<small>+ пропущенный ответ</small>' : ''}`
        : `<span>${multi ? 'Выбрано ' + selected.length : 'Дано ответов ' + this.answered + ' из ' + order.length}</span>`}</div>
      ${checked ? `<button class="an-btn tb-main" ${action('next')}>${this.complete ? 'Результаты' : 'Далее'} →</button>`
        : multi ? `<button class="an-btn tb-main" ${action('check')} ${selected.length ? '' : 'disabled'}>Проверить</button>`
        : `<span class="tb-positive">Верно ${this.answered - this.errors.length}</span>`}
    </div>`;
  }

  private results() {
    const { order } = this.round;
    const misses = this.errors.length;
    return `<div class="tb-row tb-nav">${back}<b>Результаты теста</b>
      <button class="an-btn small" ${action('list')}>Разбор</button>
    </div>
    <div class="tb-score"><strong>${Math.round(100 * (1 - misses / order.length))}%</strong>
      <b>Верно ${order.length - misses} из ${order.length}</b></div>
    ${sections.map((s, i) => {
      const ids = order.filter(id => bank[id].topic === i);
      return ids.length ? `<div class="tb-row tb-stat">${s.title}<b>${ids.filter(id => this.right(id)).length} / ${ids.length}</b></div>` : '';
    }).join('')}
    <div class="tb-row tb-actions">
      <button class="an-btn ${misses ? '' : 'tb-main'}" ${action('again')}>Пройти заново</button>
      ${misses ? `<button class="an-btn tb-main" ${action('retry')}>Повторить ошибки · ${misses}</button>` : ''}
    </div>`;
  }

  private list() {
    const dialog = document.createElement('dialog');
    dialog.className = 'tb-list';
    dialog.setAttribute('aria-label', 'Вопросы теста');
    dialog.innerHTML = `<div class="tb-row"><b>Дано ответов ${this.answered} из ${this.round.order.length}</b>
      <button class="an-btn small" ${action('close')}>Закрыть ×</button></div>` +
      sections.map((s, topic) => {
        const rows = this.round.order.map((id, i) => {
          const q = bank[id];
          if (q.topic !== topic) return '';
          const mark = !this.round.answers[id] ? '' : this.right(id) ? '<b class="tb-positive">✓</b>' : '<b class="tb-negative">×</b>';
          return `<button ${action('jump', i)} aria-current="${i === this.round.cursor}">
            <span>${i + 1}</span><span><small>${source(q)}${q.figure && !q.ref.startsWith('рис.') ? ' · рисунок' : ''}</small>${q.prompt}</span>${mark}</button>`;
        }).join('');
        return rows ? `<h3>${s.title}</h3>${rows}` : '';
      }).join('');
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    return dialog;
  }

  click(panel: HTMLElement, el: HTMLElement) {
    const name = el.dataset.test!;
    if (name === 'list') {
      const dialog = this.list();
      panel.append(dialog);
      dialog.showModal();
      dialog.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (name === 'zoom') return panel.querySelector('dialog')?.showModal();
    if (name === 'close') return el.closest('dialog')?.close();
    const keyboardFocus = el.matches(':focus-visible');
    this.action(name, Number(el.dataset.index));
    panel.innerHTML = this.html();
    if (['start','resume','topics','jump','again','retry','next'].includes(name)) panel.scrollTop = 0;
    else if (this.screen === 'question' && this.answer) panel.querySelector('.tb-footer')?.scrollIntoView({ block: 'nearest' });
    else if (keyboardFocus) {
      panel.querySelector<HTMLElement>(`[data-test="${name}"][data-index="${el.dataset.index}"]`)?.focus({ preventScroll: true });
    }
  }

  key(panel: HTMLElement, event: KeyboardEvent) {
    if (panel.querySelector('dialog[open]')) return;
    const key = event.code;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(key);
    const primary = key === 'Enter' || key === 'Space';
    if (primary && (event.target as HTMLElement)?.tagName === 'BUTTON') return;
    let selector = '';
    if (key === 'Escape') selector = this.screen === 'topics' ? '[data-view=home]' : '[data-test=topics]';
    else if (digit) selector = `[data-test=${this.screen === 'topics' ? 'topic' : 'pick'}][data-index="${Number(digit[1]) - 1}"]`;
    else if (primary) selector = '.tb-main:not(:disabled)';
    else if (key === 'KeyR' && this.screen === 'result') selector = '[data-test=again]';
    else if (key === 'ArrowRight') selector = '[data-test=next]';
    else return;
    event.preventDefault();
    panel.querySelector<HTMLButtonElement>(selector)?.click();
  }
}
