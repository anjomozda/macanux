import { formatDate } from '../../core/dates.ts';
import { wrap } from '../../core/text.ts';
import { friendshipLevel } from '../../mascot/needs.ts';
import { defineCommand } from '../types.ts';

/** He does not sign anything before this level. */
const NEEDED = 3;
const FOLDER = '~/Documents';
const FILE = `${FOLDER}/adoption.txt`;
const RULE = '='.repeat(36);
const PAW = ['    _  _', ' _ (_)(_) _', '(_)  __  (_)', '    (  )', '   (____)'];

const PATIENCE = [
  'Patience. I have not finished looking at you.',
  'Patience. One does not sign for a stranger.',
  'Patience. Your references are still being checked.',
];

const day = (time: number): string => formatDate(time, '%e %B %Y').trim();

function certificate(human: string, time: number): string {
  return [
    RULE,
    '      CERTIFICATE OF ADOPTION',
    RULE,
    '',
    ...wrap(`This is to certify that the cat known as Macan has adopted one human, ${human}.`, 36),
    '',
    'The human was not consulted.',
    'The adoption is final.',
    '',
    `Date: ${day(time)}`,
    '',
    'Signed, with a paw:',
    ...PAW.map((line) => `        ${line}`),
    '',
  ].join('\n');
}

export default defineCommand({
  name: 'adopt',
  summary: 'make it official',
  since: '0.2.0',
  description:
    'Writes a certificate to ~/Documents/adoption.txt that says who belongs to whom. The cat adopts the human, not the other way round. He only does it for somebody he knows well enough, and only once.',
  examples: [{ command: 'adopt', note: 'when he knows you', status: 1 }],
  macan: 'Paperwork. I sat on it first, so it is legal.',
  seeAlso: ['friendship', 'macan'],
  run({ system, shell, fs, path, print, style, columns }) {
    const { macan } = system;
    const { adoptedAt, friendship } = macan.memory;
    const answer = (line: string) => {
      for (const part of wrap(`Macan: "${line}"`, columns)) {
        print(part.replace(/^Macan:/, style.muted('Macan:')));
      }
    };
    if (adoptedAt === 0 && friendshipLevel(friendship).level < NEEDED) {
      answer(macan.choose(PATIENCE));
      return 1;
    }

    const time = adoptedAt || system.now();
    const target = path(FILE);
    const missing = !fs.exists(target);
    if (adoptedAt === 0 || missing) {
      fs.mkdir(path(FOLDER), { parents: true });
      fs.writeFile(target, certificate(shell.variable('USER') ?? 'anjo', time));
      macan.adopt();
    }
    if (adoptedAt === 0) {
      for (const line of fs.readText(target).trimEnd().split('\n')) print(style.green(line));
      print();
      for (const part of wrap(`It is in ${FILE}.`, columns)) print(part);
      return 0;
    }
    answer(`You have been adopted already, on ${day(adoptedAt)}. There is no second round.`);
    if (missing) {
      for (const part of wrap(`The paper was gone. A copy is in ${FILE}.`, columns)) print(part);
    }
    return 0;
  },
});
