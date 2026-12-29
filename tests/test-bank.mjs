import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { bank, sections } from '../src/tests/questions.ts';
import { TestSession } from '../src/tests/session.ts';

const session = () => new TestSession(ids => ids.slice().reverse());

test('A_removed coverage starts at the brachial plexus and preserves each numbered set', () => {
  assert.deepEqual(sections.map(s => s.questions.length), [21, 28, 26, 17, 19, 30]);
  assert.equal(bank.length, 141);
  assert.equal(bank.filter(q => q.correct.length > 1).length, 8);
  const pictures = bank.flatMap(q => q.figure ? [q.figure] : []);
  assert.equal(pictures.length, 40);
  assert.equal(new Set(pictures).size, 40);
  for (const id of pictures) {
    assert.ok(id >= 55 && existsSync(new URL('../public/art/tests/' + id + '.jpg', import.meta.url)), String(id));
  }
  for (const [i, section] of sections.entries()) {
    const refs = section.questions.flatMap(q => q.ref.startsWith('рис.') ? [] : q.ref.split('–').map(Number));
    assert.deepEqual(refs, Array.from({ length: [12, 28, 28, 17, 19, 30][i] }, (_, n) => n + 1));
  }
  for (const q of bank) {
    assert.ok(q.correct.length > 0 && q.correct.length < q.options.length && q.options.length <= 9);
    assert.equal(new Set(q.options).size, q.options.length);
  }
});

test('each of the 63 topic selections draws exactly the requested questions', () => {
  for (let mask = 1; mask < 2 ** sections.length; mask++) {
    const run = session();
    for (const i of sections.keys()) if (mask & (1 << i)) run.action('topic', i);
    run.action('mix');
    run.action('start');
    assert.deepEqual(run.round.order.map(id => bank[id]), bank.filter(q => mask & (1 << q.topic)).reverse());
  }
});

test('every key is accepted exactly once and only missed questions are repeated', () => {
  const run = session();
  run.action('start');
  assert.equal(run.screen, 'topics');
  run.action('all');
  run.action('start');
  run.action('jump', 1);
  run.action('pick', run.choices.indexOf(0));
  assert.equal(run.answered, 0);
  run.action('check');
  assert.deepEqual(run.errors, [1]);
  run.action('pick', 0);
  run.action('next');
  for (let i = 1; i < bank.length; i++) {
    const { question, choices } = run;
    for (const term of question.correct) run.action('pick', choices.indexOf(question.options.indexOf(term)));
    run.action('check');
    assert.equal(run.right(run.id), true);
    run.action('next');
  }
  assert.equal(run.screen, 'result');
  assert.equal(run.answered, 141);
  assert.equal(run.getState().correct, 140);
  run.action('retry');
  assert.deepEqual(run.round.order, [1]);
  assert.equal(run.answered, 0);
  for (const i of run.choices.keys()) run.action('pick', i);
  run.action('check');
  assert.equal(run.right(1), false);
  run.action('next');
  run.action('retry');
  for (const i of run.question.correct.keys()) run.action('pick', run.choices.indexOf(i));
  run.action('check');
  run.action('next');
  assert.deepEqual(run.errors, []);
  assert.equal(run.getState().correct, 1);
});
