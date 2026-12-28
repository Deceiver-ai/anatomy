import { final10 } from './examData';
import './exam.css';

export const examCount = final10.length;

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
    <div class="exam-section"><strong>Итог 10</strong><span>${examCount} карточек</span></div>
    <nav class="exam-index" aria-label="Вопросы по темам">${rows.join('')}</nav>`;
}

export function examHtml(index: number | null): string {
  if (index === null) return contents();
  const card = final10[index];
  const last = index === examCount - 1;
  return `<div class="exam-top">
      <button class="an-btn small" data-act="exam" title="Все вопросы (Esc)">← Вопросы</button>
      <strong>Итог 10</strong><span>${index + 1} / ${examCount}</span>
    </div>
    <article class="exam-card" tabindex="0" aria-labelledby="exam-question">
      <div class="exam-topic">${card.topic}</div>
      <h1 id="exam-question">${card.question}</h1>
      <dl>${card.answer.map(([label, text]) => `<dt>${label}</dt><dd>${text}</dd>`).join('')}</dl>
      <footer><span>Привес, с. ${card.prives}</span>${card.sapin ? ` · <span>Сапин, т. 3, с. ${card.sapin}</span>` : ''}</footer>
    </article>
    <nav class="exam-nav" aria-label="Карточки">
      <button class="an-btn" data-act="exam" data-index="${index - 1}" ${index === 0 ? 'disabled' : ''}>← Назад</button>
      <button class="an-btn" data-act="exam" data-index="${last ? 0 : index + 1}">${last ? 'Сначала ↻' : 'Далее →'}</button>
    </nav>`;
}
