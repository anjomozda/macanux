import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'version',
  summary: 'print the version of Macanux',
  since: '0.1.0',
  examples: [{ command: 'version', note: 'which life this is' }],
  seeAlso: ['about', 'changelog', 'uname'],
  run({ system, print }) {
    print(`Macanux ${system.version} (build ${__BUILD_ID__}, ${__BUILD_DATE__.slice(0, 10)})`);
  },
});
