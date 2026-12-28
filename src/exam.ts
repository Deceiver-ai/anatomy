import { final10 } from './examData';
import { atlas } from './atlas';
import './exam.css';
import { atlasClick, atlasHtml } from './atlas/view';

export function examIllustrationClick(el: HTMLElement, index: number) {
  atlasClick(el, atlas[final10[index].diagram]);
}

export const examCount = final10.length;

// Keep the first paragraph in view even when the disclosure is at the bottom of the card.
export function onExamToggle(event: Event) {
  const answer = event.target;
  if (!(answer instanceof HTMLDetailsElement) || !answer.matches('.exam-full')) return;
  const card = answer.closest<HTMLElement>('.exam-card')!;
  const bounds = card.getBoundingClientRect();
  if (!answer.open) {
    card.scrollTop = 0;
  } else if (answer.querySelector('.exam-summary')!.getBoundingClientRect().bottom > bounds.bottom) {
    card.scrollTop += answer.getBoundingClientRect().top - bounds.top - 10;
  }
}

function contents(): string {
  const rows = final10.map(({ topic, title }, i) => {
    const heading = topic !== final10[i - 1]?.topic ? `<h2>${topic}</h2>` : '';
    return `${heading}<button data-act="exam" data-index="${i}" class="exam-item">
      <span>${String(i + 1).padStart(2, '0')}</span>${title}</button>`;
  });
  return `<div class="an-head">
      <button class="an-btn small an-back" data-act="view" data-view="home" aria-label="К режимам">←</button>
      <h1>Вопросы Экзамена</h1>
    </div>
    <div class="exam-section"><strong>Итог 10</strong><span>${examCount} карточек со схемами</span></div>
    <nav class="exam-index" aria-label="Вопросы по темам">${rows.join('')}</nav>`;
}

export function examHtml(index: number | null): string {
  if (index === null) return contents();
  const card = final10[index];
  const diagram = atlas[card.diagram];
  const last = index === examCount - 1;
  return `<div class="exam-top">
      <button class="an-btn small" data-act="exam" title="Все вопросы (Esc)">← Вопросы</button>
      <strong>Итог 10</strong><span>${index + 1} / ${examCount}</span>
      <button class="an-btn small exam-build" data-act="build" data-index="${index}">🏗️ Стройка</button>
    </div>
    <article class="exam-card" tabindex="0" aria-labelledby="exam-question">
      <div class="exam-topic">${card.topic}</div>
      <h1 id="exam-question">${card.question}</h1>
      <dl class="exam-brief" aria-label="Краткий ответ">
        ${card.brief.map(([label, ...lines]) => `
          <div><dt>${label}</dt><dd>${lines.map(line => `<span>${line}</span>`).join('')}</dd></div>
        `).join('')}
      </dl>
      <details class="exam-full">
        <summary><span>Развернуть ответ</span><span>Свернуть ответ</span></summary>
        <p class="exam-summary">${card.summary}</p>
        <dl>${card.answer.map(([label, text]) => `<dt>${label}</dt><dd>${text}</dd>`).join('')}</dl>
        <footer>
          <div class="exam-books">
            <span>Привес, с. ${card.prives}</span>
            ${card.sapin ? `<span>Сапин, т. 3, с. ${card.sapin}</span>` : ''}
            ${diagram.link ? `<a href="${diagram.link[1]}" target="_blank" rel="noopener noreferrer">Атлас · ${diagram.link[0]} ↗</a>` : ''}
          </div>
          ${card.meduniver ? `<aside class="exam-web">
            <h2>Дополнение из интернета · MedUniver</h2>
            ${card.meduniver.map(({ text, title, url }) => `
              <p>${text}</p>
              <a href="${url}" target="_blank" rel="noopener noreferrer">${title}&nbsp;↗</a>
            `).join('')}
          </aside>` : ''}
        </footer>
      </details>
      ${atlasHtml(diagram)}
    </article>
    <nav class="exam-nav" aria-label="Карточки">
      <button class="an-btn" data-act="exam" data-index="${index - 1}" ${index === 0 ? 'disabled' : ''}>← Назад</button>
      <button class="an-btn" data-act="exam" data-index="${last ? 0 : index + 1}">${last ? 'Сначала ↻' : 'Далее →'}</button>
    </nav>`;
}
