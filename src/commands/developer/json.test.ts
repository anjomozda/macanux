import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const CATS = '{"cats":[{"name":"Macan","lives":9},{"name":"Vera\'s"}],"open":true}';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/home/anjo/cats.json', CATS);
});

describe('json', () => {
  it('formats files and pipes', async () => {
    const { out } = await machine.run('json cats.json');
    expect(out).toBe(`${JSON.stringify(JSON.parse(CATS), null, 2)}\n`);
    expect((await machine.run('cat cats.json | json --compact')).out).toBe(`${CATS}\n`);
    expect((await machine.run('json -cs', { input: '{"b":1,"a":2}' })).out).toBe('{"a":2,"b":1}\n');
  });

  it('picks parts, and text comes without quotes', async () => {
    expect((await machine.run('json cats.json cats.0.name')).out).toBe('Macan\n');
    expect((await machine.run('cat cats.json | json .cats[1].name')).out).toBe("Vera's\n");
    expect((await machine.run('cat cats.json | json open')).out).toBe('true\n');
    expect((await machine.run('json -c cats.json cats[0]')).out).toBe(
      '{"name":"Macan","lives":9}\n',
    );
  });

  it('helps to find what is missing', async () => {
    const { err, status } = await machine.run('json cats.json cats.0.nmae');
    expect(err).toBe('json: cats.0 has no "nmae", did you mean name?\n');
    expect(status).toBe(1);
    expect((await machine.run('json cats.json cats.7')).err).toMatch(/2 entries, starting at 0/);
    expect((await machine.run('json cats.json open.door')).err).toMatch(/nothing below/);
    expect((await machine.run('json cats.json a..b')).err).toMatch(/not a path/);
  });

  it('points at mistakes', async () => {
    const { err, status } = await machine.run('json', { input: '{\n  "a": 1,\n  "b": tuna\n}' });
    expect(err).toBe(
      'json: line 3, column 8: "tuna" is not a value, or needs quotes\n    "b": tuna\n         ^\n',
    );
    expect(status).toBe(1);
    expect((await machine.run('json nowhere/x.json')).err).toMatch(/No such file/);
  });

  it('has colours for people only', async () => {
    const { out } = await machine.run('json cats.json', { tty: {} });
    expect(out).not.toBe(stripAnsi(out));
    expect(stripAnsi(out)).toBe((await machine.run('json cats.json')).out);
  });
});
