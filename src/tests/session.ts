import { bank, sections } from './questions.ts';

const storageKey = 'anatomy_test_bank_v1';

type Round = {
  order: number[];
  cursor: number;
  answers: Record<number, number[]>;
};

function validIndices(values: number[], length: number) {
  return Array.isArray(values) && values.length > 0 && values.length <= length &&
    new Set(values).size === values.length && values.every(n => Number.isInteger(n) && n >= 0 && n < length);
}

function load(): Round | null {
  try {
    const data: Round = JSON.parse(window.localStorage.getItem(storageKey) || 'null');
    if (!data || !validIndices(data.order, bank.length) ||
        !Number.isInteger(data.cursor) || data.order[data.cursor] === undefined) return null;
    for (const [k, answer] of Object.entries(data.answers)) {
      const id = Number(k);
      if (String(id) !== k || !data.order.includes(id) || !validIndices(answer, bank[id].options.length)) return null;
    }
    return data;
  } catch { return null; }
}

export class TestSession {
  screen: 'topics' | 'question' | 'result' = 'topics';
  topics = new Set<number>();
  mix = false;
  round: Round = { order: [], cursor: 0, answers: {} };
  choices: number[] = [];
  picked = new Set<number>();

  private readonly shuffle: (ids: number[]) => number[];

  constructor(shuffle: (ids: number[]) => number[]) {
    this.shuffle = shuffle;
    const saved = load();
    if (saved) {
      this.round = saved;
      this.topics = new Set(saved.order.map(id => bank[id].topic));
      this.prepare();
    }
  }

  get pool() { return bank.map((_, id) => id).filter(id => this.topics.has(bank[id].topic)); }
  get id() { return this.round.order[this.round.cursor]; }
  get question() { return bank[this.id]; }
  get answer() { return this.round.answers[this.id]; }
  get answered() { return Object.keys(this.round.answers).length; }
  get complete() { return this.answered === this.round.order.length; }
  get errors() { return this.round.order.filter(id => this.round.answers[id] && !this.right(id)); }

  right(id: number) {
    const chosen = this.round.answers[id];
    const count = bank[id].correct.length;
    return chosen?.length === count && chosen.every(i => i < count);
  }

  private persist() {
    try {
      if (this.screen === 'result') window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, JSON.stringify(this.round));
    } catch { /* The current session also works without storage. */ }
  }

  private prepare() {
    this.picked.clear();
    this.choices = this.shuffle(this.question.options.map((_, i) => i));
  }

  private start(ids: number[]) {
    if (!ids.length) return;
    this.round = { order: this.mix ? this.shuffle(ids) : ids, cursor: 0, answers: {} };
    this.open(0);
  }

  private open(position: number) {
    if (this.round.order[position] === undefined) return;
    this.round.cursor = position;
    this.screen = 'question';
    this.prepare();
    this.persist();
  }

  private check() {
    if (this.answer || !this.picked.size) return;
    this.round.answers[this.id] = Array.from(this.picked);
    this.persist();
  }

  private next() {
    if (!this.answer) return;
    if (this.complete) {
      this.screen = 'result';
      this.persist();
      return;
    }
    const { order, cursor, answers } = this.round;
    const next = order.findIndex((id, i) => i > cursor && !answers[id]);
    this.open(next < 0 ? order.findIndex(id => !answers[id]) : next);
  }

  action(name: string, index = -1) {
    if (name === 'topics') this.screen = 'topics';
    else if (this.screen === 'topics') {
      if (name === 'topic' && sections[index]) {
        if (this.topics.has(index)) this.topics.delete(index);
        else this.topics.add(index);
      } else if (name === 'all') {
        this.topics = new Set(this.topics.size === sections.length ? [] : sections.map((_, i) => i));
      } else if (name === 'mix') this.mix = !this.mix;
      else if (name === 'start') this.start(this.pool);
      else if (name === 'resume' && this.round.order.length) {
        if (this.complete) this.next();
        else this.screen = 'question';
      }
    } else if (name === 'jump') this.open(index);
    else if (this.screen === 'result') {
      if (name === 'retry') this.start(this.errors);
      else if (name === 'again') this.start(this.round.order);
    } else if (name === 'pick' && !this.answer && this.choices[index] !== undefined) {
      const value = this.choices[index];
      if (this.picked.has(value)) this.picked.delete(value);
      else this.picked.add(value);
      if (this.question.correct.length === 1) this.check();
    } else if (name === 'check') this.check();
    else if (name === 'next') this.next();
  }

  getState() {
    return {
      screen: this.screen, topics: [...this.topics].map(i => sections[i].title),
      selectedCount: this.pool.length, total: this.round.order.length,
      answered: this.answered, correct: this.answered - this.errors.length,
      current: this.screen === 'question' ? {
        position: this.round.cursor + 1, prompt: this.question.prompt, figure: this.question.figure,
        choices: this.choices.map(i => this.question.options[i]), picked: this.picked.size,
        checked: !!this.answer, right: this.answer ? this.right(this.id) : undefined,
      } : undefined,
    };
  }
}
