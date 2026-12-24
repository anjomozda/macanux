import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'reboot',
  summary: 'restart the machine',
  since: '0.1.0',
  description:
    'Saves everything, switches the machine off and on again, and shows the whole boot sequence. If a new version of Macanux has been downloaded, this is also what installs it.',
  examples: [{ command: 'reboot', note: 'off and on again', interactive: true }],
  macan: 'You woke me up to make me wait for myself.',
  seeAlso: ['shutdown', 'sleep', 'uptime'],
  run: ({ system }) => system.reboot(),
});
