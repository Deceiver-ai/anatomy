import { plates } from './books';
import type { Diagram } from './drawing';
import './view.css';

const colors = {
  artery: ['#ff887b', '#ffbe64', '#ff83ba', '#9ddbff', '#ccabff', '#73efd6'],
  nerve: ['#ffdc69', '#ffad65', '#90e1ff', '#d2a4ff', '#78f2bd', '#ff91a1', '#fff6b8'],
  lymph: ['#70efb6', '#99dcff', '#ffcc75', '#b6f880', '#d5b5ff', '#ff9eac'],
  support: ['#76dfff', '#ffbd73', '#a8ef92', '#ef92b5'],
};

function button(action: string, label: string, attributes = '') {
  return `<button type="button" data-act="atlas" data-atlas="${action}" ${attributes}>${label}</button>`;
}

function scene(diagram: Diagram, study = true) {
  const { base, parts, type, view } = diagram;
  const paths: string[] = [], pins: string[] = [], leaders: string[] = [], labels: string[] = [];
  parts.forEach(({ name, at: [x,y,a,b], drawing }, i) => {
    const attr = `data-part="${i}" style="--ink:${colors[type][i]}"`;
    const active = study && i === 0 ? ' picked' : '';
    paths.push(`<g class="structure${active}" ${attr} data-act="atlas" data-atlas="pick">${drawing}</g>`);
    leaders.push(`<g class="leader${active}" ${attr}><path d="M${x} ${y} L${a} ${b}"/><circle cx="${a}" cy="${b}" r="3.3"/></g>`);
    const pin = button('pick', String(i+1), `${attr} class="${active}" aria-label="Метка ${i+1}" aria-pressed="${!!active}"`);
    pins.push(`<div class="pin" style="left:${x/3.6}%;top:${y/2.7}%">${pin}</div>`);
    labels.push(button('pick', `<b>${i+1}</b>${name}`, `${attr} aria-pressed="${i === 0}"`));
  });

  return `<div class="atlas-scene">
    <div class="atlas-map">
      <svg viewBox="0 0 360 270" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <defs>
          <linearGradient id="atlas-bone" x2="1" y2="0.35">
            <stop stop-color="#7895b6"/><stop offset="0.48" stop-color="#b9d1e6"/><stop offset="1" stop-color="#5a779b"/>
          </linearGradient>
          <marker id="atlas-arrow" markerWidth="5" markerHeight="5" refX="5" refY="3" orient="auto" viewBox="0 0 7 6">
            <path d="M0 0 L6 3 L0 6 L1.6 3Z" fill="context-stroke"/>
          </marker>
        </defs>
        <g class="atlas-base ${type}">${base}</g>${paths.join('')}${leaders.join('')}
      </svg>${pins.join('')}
    </div>
    <div class="atlas-view">${view}</div>
  </div>
  <div class="atlas-info">
    <div class="atlas-labels">${labels.join('')}</div>
    <div class="atlas-tip" aria-live="polite">${study ? details(diagram, 0) : ''}</div>
  </div>`;
}

function book(diagram: Diagram, index: number) {
  const { title, credit, src, key } = plates[diagram.books[index]];
  const options = diagram.books.map((id, i) => button('figure', plates[id].title, `data-img="${i}" aria-pressed="${i === index}"`));
  return `<div class="atlas-plate">
    ${button('enlarge', `<img src="${src}" alt="${title}"><span>⤢ Увеличить</span>`, 'class="atlas-image"')}
    <div class="atlas-info">
      ${options.length > 1 ? `<div class="atlas-options">${options.join('')}</div>` : `<strong>${title}</strong>`}
      <div class="atlas-credit">${credit}</div>
      <div><small>Обозначения из учебника</small>${key}</div>
    </div>
    <dialog aria-label="${title}">
      <div class="atlas-tools"><span>${credit}</span>
        ${button('zoom','+','aria-label="Увеличить рисунок"')}
        ${button('close','×','aria-label="Закрыть рисунок"')}
      </div>
      <div class="atlas-scroll" tabindex="0"><img src="${src}" alt="${title}"></div>
      <div class="atlas-key">${key}</div>
    </dialog>
  </div>`;
}

function details(diagram: Diagram, index: number) {
  const { name, tip } = diagram.parts[index];
  return `<strong>${name}</strong> ${tip}`;
}

export function atlasHtml(diagram: Diagram) {
  return `<section class="atlas" data-mode="study" aria-label="Иллюстрации и самопроверка">
    <div class="atlas-modes">
      ${button('study', 'Схема', 'aria-pressed="true"')}
      ${button('book', 'Учебник', 'aria-pressed="false"')}
      <span>Выберите номер или название</span>
      ${button('test', 'Проверить себя', 'aria-pressed="false"')}
    </div>
    <div class="atlas-task" aria-live="polite"></div>
    <div class="atlas-content">
      ${scene(diagram)}
    </div>
  </section>`;
}

function select(root: HTMLElement, index: number, status: 'active' | 'miss' | 'hit' = 'active') {
  for (const target of root.querySelectorAll<HTMLElement>('[data-part]')) {
    const selected = Number(target.dataset.part) === index;
    target.classList.toggle('picked', selected);
    target.classList.toggle('miss', selected && status === 'miss');
    target.classList.toggle('hit', selected && status === 'hit');
    if (target.hasAttribute('aria-pressed')) target.setAttribute('aria-pressed', String(selected));
  }
}

// Scroll the answer pane only. Keep the question and drawing together on small screens.
function reveal(element: Element, start = false) {
  const pane = element.closest<HTMLElement>('.exam-card')!;
  const area = pane.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  if (rect.top < area.top || (start && rect.bottom > area.bottom)) {
    pane.scrollTop += rect.top - area.top - 2;
  } else if (rect.bottom > area.bottom) {
    pane.scrollTop += rect.bottom - area.bottom + 5;
  }
}

function question(root: HTMLElement, diagram: Diagram, number: number) {
  const order = root.dataset.order!.split(',').map(Number);
  root.dataset.step = String(number);
  root.dataset.goal = String(order[number]);
  root.querySelector('.atlas-task')!.innerHTML =
    `<b>${number+1} / ${order.length}</b> Найдите на схеме «${diagram.parts[order[number]].name}»`;
  root.querySelector('.atlas-tip')!.textContent = 'Нажмите на номер или на саму структуру.';
  select(root, -1);
  const pane = root.closest('.exam-card')!;
  if (root.getBoundingClientRect().height > pane.clientHeight) {
    pane.scrollTop += root.querySelector('.atlas-task')!.getBoundingClientRect().top - pane.getBoundingClientRect().top - 2;
  } else reveal(root, true);
}

function checkAnswer(root: HTMLElement, diagram: Diagram, index: number) {
  if (root.dataset.goal === undefined) return;
  const matches = index === Number(root.dataset.goal);
  select(root, index, matches ? 'hit' : 'miss');
  const feedback = root.querySelector('.atlas-tip')!;
  const { name, tip } = diagram.parts[index];
  if (!matches) {
    root.dataset.missed = 'yes';
    feedback.innerHTML = `<strong>Это «${name}».</strong> Попробуйте ещё раз.`;
    reveal(feedback);
    return;
  }
  if (!root.dataset.missed) root.dataset.score = String(Number(root.dataset.score) + 1);
  delete root.dataset.missed;
  delete root.dataset.goal;
  const last = Number(root.dataset.step) + 1 === diagram.parts.length;
  feedback.innerHTML = `<strong>Верно!</strong> ${tip}
    ${last ? `<strong>С первой попытки — ${root.dataset.score} из ${diagram.parts.length}</strong>` : ''}
    ${button(last ? 'test' : 'next', last ? 'Ещё раз ↻' : 'Следующая метка →')}`;
  reveal(feedback);
}

function zoomFigure(dialog: HTMLDialogElement, zoom: boolean) {
  const frame = dialog.querySelector<HTMLElement>('.atlas-scroll')!;
  const img = frame.querySelector('img')!;
  const control = dialog.querySelector<HTMLButtonElement>('[data-atlas=zoom]')!;
  img.style.width = img.style.height = zoom ? '220%' : '100%';
  frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
  frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
  control.textContent = zoom ? '−' : '+';
  control.setAttribute('aria-pressed', String(zoom));
  control.setAttribute('aria-label', zoom ? 'Уменьшить рисунок' : 'Увеличить рисунок');
}

export function atlasClick(el: HTMLElement, diagram: Diagram) {
  const root = el.closest<HTMLElement>('.atlas')!;
  const content = root.querySelector<HTMLElement>('.atlas-content')!;
  const action = el.dataset.atlas;
  const dialog = root.querySelector('dialog');
  if (action === 'enlarge' && dialog) {
    dialog.showModal();
    zoomFigure(dialog, false);
  }
  else if (action === 'close') dialog?.close();
  else if (action === 'zoom' && dialog) {
    zoomFigure(dialog, el.getAttribute('aria-pressed') !== 'true');
  } else if (action === 'pick') {
    const i = Number(el.dataset.part);
    if (root.dataset.mode === 'test') checkAnswer(root, diagram, i);
    else {
      select(root, i);
      root.querySelector('.atlas-tip')!.innerHTML = details(diagram, i);
      reveal(root.querySelector('.atlas-tip')!);
    }
  } else if (action === 'next') {
    question(root, diagram, Number(root.dataset.step) + 1);
    root.querySelector<HTMLButtonElement>('.pin button')?.focus({ preventScroll: true });
  } else if (action === 'figure') {
    content.innerHTML = book(diagram, Number(el.dataset.img));
    content.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    reveal(content, true);
  } else if (action === 'study' || action === 'book' || action === 'test') {
    root.dataset.mode = action;
    root.querySelectorAll<HTMLElement>('.atlas-modes button').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.atlas === action)));
    content.innerHTML = action === 'book' ? book(diagram, 0) : scene(diagram, action === 'study');
    if (action === 'test') {
      const order = diagram.parts.map((_, i) => i);
      for (let i = order.length-1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i+1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      root.dataset.order = order.join(',');
      root.dataset.score = '0';
      delete root.dataset.missed;
      question(root, diagram, 0);
    }
  }
}
