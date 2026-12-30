import { HOME } from '../../filesystem/path.ts';
import { FOODS } from '../../mascot/food.ts';
import { CATCHES, inFridge, takeFromFridge } from '../../mascot/fridge.ts';
import { defineCommand } from '../types.ts';
import { effectLines } from './_card.ts';

export default defineCommand({
  name: 'feed',
  summary: 'give the cat something to eat',
  since: '0.1.0',
  description:
    'Without an argument it shows what is in the kitchen and in the fridge. What you have caught with fish is served from the fridge, once.',
  args: [
    {
      name: 'food',
      optional: true,
      complete: (system) => [
        ...FOODS.map((food) => food.name),
        ...inFridge(system.fs, HOME).keys(),
      ],
    },
  ],
  examples: [
    { command: 'feed fish', note: 'his favourite' },
    { command: 'feed', note: 'what there is' },
  ],
  macan: 'Yes. More. No, not that one.',
  seeAlso: ['macan', 'pet', 'play', 'fish'],
  run({ args, system, fs, shell, print, style, stderr }) {
    const { macan } = system;
    const name = args[0]?.toLowerCase();
    if (name === undefined) {
      print(
        `In the kitchen: ${FOODS.map((food) => style.command(`feed ${food.name}`, food.name)).join(', ')}`,
      );
      const fridge = [...inFridge(fs, shell.home)].map(
        ([item, count]) => `${style.command(`feed ${item}`)}${count > 1 ? ` (${count})` : ''}`,
      );
      if (fridge.length > 0) print(`In the fridge: ${fridge.join(', ')}`);
      return 0;
    }
    const caught = CATCHES.find((item) => item.name === name);
    if (caught && !inFridge(fs, shell.home).has(caught.name)) {
      stderr.write(`There is no ${name} in the fridge. Try fish.\n`);
      return 1;
    }
    const food = caught ?? FOODS.find((item) => item.name === name);
    if (!food) {
      stderr.write(`Macan sniffs at the ${name} and looks at you. That is not food.\n`);
      return 1;
    }
    macan.wake();
    if (!food.refused && macan.memory.hunger < 8) {
      print(`Macan looks at ${food.served} and then at you.`);
      print(`${style.muted('Macan:')} "I am full. Put it where I can see it."`);
      return 0;
    }
    if (caught) takeFromFridge(fs, shell.home, caught.name);
    macan.change(food.effect);
    macan.strike(food.refused ? 'angry' : 'happy', 5);
    system.events.emit('attention', { kind: 'feed', item: food.name });
    print(`Macan has received ${food.served}.`);
    for (const line of effectLines(food.effect)) print(line);
    print(`${style.muted('Macan:')} "${macan.choose(food.says)}"`);
    return 0;
  },
});
