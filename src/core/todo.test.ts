import { describe, expect, it } from 'vitest';
import { daysUntil, finish, parseTask, sortTasks } from './todo.ts';

describe('a line of todo.txt', () => {
  it.each([
    ['buy tuna', { done: false, text: 'buy tuna' }],
    ['(A) call the vet', { done: false, priority: 'A', text: 'call the vet' }],
    ['(B) 2026-01-02 paint +flat @home', { done: false, priority: 'B', text: 'paint +flat @home' }],
    ['2026-01-02 water plants', { done: false, text: 'water plants' }],
    ['pay due:2026-01-10 rent', { done: false, text: 'pay rent', due: '2026-01-10' }],
    ['x 2026-01-09 2026-01-02 nap', { done: true, text: 'nap' }],
    ['x nap pri:C', { done: true, text: 'nap', priority: 'C' }],
    // Looks similar and is something else.
    ['xylophone lesson', { done: false, text: 'xylophone lesson' }],
    ['X marks the spot', { done: false, text: 'X marks the spot' }],
    ['(a) small letter', { done: false, text: '(a) small letter' }],
    ['call mum (A)', { done: false, text: 'call mum (A)' }],
    ['pay due:2026-02-31', { done: false, text: 'pay due:2026-02-31' }],
    ['due:soon', { done: false, text: 'due:soon' }],
  ])('%s', (line, task) => expect(parseTask(line)).toEqual(task));

  it.each([
    ['buy tuna', 'x 2026-01-09 buy tuna'],
    ['2026-01-02 buy tuna', 'x 2026-01-09 2026-01-02 buy tuna'],
    ['(A) 2026-01-02 vet due:2026-01-10', 'x 2026-01-09 2026-01-02 vet due:2026-01-10 pri:A'],
  ])('ticks off %s', (line, done) => {
    expect(finish(line, '2026-01-09')).toBe(done);
    expect(parseTask(done).done).toBe(true);
  });
});

it('puts priorities first, then what is due, then the order of the file', () => {
  const lines = [
    'one',
    'two due:2026-03-01',
    '(C) three',
    '(A) four',
    'five due:2026-02-01',
    '(Z) six',
  ];
  const order = sortTasks(lines.map(parseTask)).map(({ text }) => text);
  expect(order).toEqual(['four', 'three', 'six', 'five', 'two', 'one']);
});

it('counts days, also over a change of the clock', () => {
  expect(daysUntil('2026-01-09', '2026-01-09')).toBe(0);
  expect(daysUntil('2026-01-08', '2026-01-09')).toBe(-1);
  expect(daysUntil('2026-04-01', '2026-03-01')).toBe(31);
});
