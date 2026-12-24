import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'fullscreen',
  summary: 'fill the whole screen, or stop doing so',
  since: '0.1.0',
  examples: [{ command: 'fullscreen', note: 'forget that there is a browser', interactive: true }],
  macan: 'More room for me.',
  seeAlso: ['settings'],
  async run({ system, print, stderr }) {
    try {
      const on = await system.host.toggleFullscreen();
      print(on ? 'Nothing but us now. Run it again to go back.' : 'Back in the window.');
      return 0;
    } catch {
      stderr.write('fullscreen: this browser does not allow it\n');
      return 1;
    }
  },
});
