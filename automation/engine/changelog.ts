const HEADINGS: Record<string, string | undefined> = {
  feat: 'Added',
  fix: 'Fixed',
  perf: 'Changed',
  refactor: 'Changed',
  style: 'Changed',
};

const ORDER = ['Added', 'Changed', 'Fixed'];
const UNRELEASED = '## [Unreleased]';

/** The section a commit belongs to. Tests and documentation are not news. */
export const headingFor = (message: string): string | undefined =>
  HEADINGS[/^[a-z]+/.exec(message)?.[0] ?? ''];

/** Adds one line to the unreleased part of the changelog. */
export function addEntry(changelog: string, heading: string, text: string): string {
  const lines = changelog.split('\n');
  let start = lines.indexOf(UNRELEASED);
  if (start === -1) {
    const first = lines.findIndex((line) => line.startsWith('## ['));
    start = first === -1 ? lines.length : first;
    lines.splice(start, 0, UNRELEASED, '');
  }
  const after = lines.findIndex((line, i) => i > start && /^(## |\[)/.test(line));
  const end = after === -1 ? lines.length : after;
  const section = lines.slice(start + 1, end);

  const entries = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of section) {
    const title = /^### (.+)$/.exec(line)?.[1];
    if (title) entries.set(title, (current = entries.get(title) ?? []));
    else if (line !== '') current?.push(line);
  }
  entries.set(heading, [...(entries.get(heading) ?? []), `- ${text}`]);

  const rank = (title: string) => (ORDER.indexOf(title) + ORDER.length + 1) % (ORDER.length + 1);
  const written = [...entries]
    .sort(([a], [b]) => rank(a) - rank(b))
    .flatMap(([title, items]) => [`### ${title}`, '', ...items, '']);
  lines.splice(start + 1, end - start - 1, '', ...written);
  return lines.join('\n');
}
