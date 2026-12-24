import { wrap } from '../core/text.ts';
import type { Style } from '../terminal/ansi.ts';
import { pad } from '../terminal/layout.ts';
import type { Command, FlagSpec } from './types.ts';

export function usageOf(command: Command): string {
  const parts = [command.name];
  if (Object.keys(command.flags ?? {}).length > 0) parts.push('[options]');
  for (const arg of command.args ?? []) {
    const name = arg.many ? `${arg.name}...` : arg.name;
    parts.push(arg.optional ? `[${name}]` : `<${name}>`);
  }
  return parts.join(' ');
}

const flagLabel = (name: string, spec: FlagSpec): string => {
  const value = spec.type ? ` <${spec.value ?? spec.type}>` : '';
  return `${spec.short ? `-${spec.short}, ` : '    '}--${name}${value}`;
};

export function optionRows(command: Command): [label: string, text: string][] {
  const rows = Object.entries(command.flags ?? {}).map(([name, spec]): [string, string] => {
    const notes: string[] = [];
    if (spec.choices) notes.push(`one of ${spec.choices.join(', ')}`);
    if (spec.default !== undefined) notes.push(`default ${spec.default}`);
    return [
      flagLabel(name, spec),
      spec.summary + (notes.length > 0 ? ` (${notes.join('; ')})` : ''),
    ];
  });
  rows.push(['    --help', 'show how to use it']);
  return rows;
}

/** Label on the left, wrapped text on the right. Stacks on narrow screens. */
function definitionList(
  rows: readonly (readonly [string, string])[],
  columns: number,
  paint: (text: string) => string,
): string[] {
  const widest = Math.max(...rows.map(([label]) => label.length));
  const indent = 2 + widest + 2;
  if (columns - indent < 24) {
    return rows.flatMap(([label, text]) => [
      `  ${paint(label.trim())}`,
      ...wrap(text, columns, '      '),
    ]);
  }
  return rows.flatMap(([label, text]) =>
    wrap(text, columns - indent).map((line, i) =>
      i === 0 ? `  ${pad(paint(label), widest)}  ${line}` : ' '.repeat(indent) + line,
    ),
  );
}

/** What `--help` prints: enough to get going. */
export function helpText(command: Command, style: Style, columns: number): string {
  const lines = [
    `${style.muted('Usage:')} ${usageOf(command)}`,
    '',
    ...wrap(command.summary, columns),
    '',
    style.muted('Options:'),
    ...definitionList(optionRows(command), columns, style.bright),
    '',
    style.muted('Examples:'),
    ...exampleLines(command, style, columns),
    '',
    `${style.muted('Everything else:')} ${style.command(`man ${command.name}`)}`,
  ];
  return `${lines.join('\n')}\n`;
}

const exampleLines = (command: Command, style: Style, columns: number): string[] =>
  command.examples.flatMap((example) => {
    const text = `  ${style.command(example.command, style.bright(example.command))}`;
    const width = 2 + example.command.length;
    return width + 3 + example.note.length <= Math.max(columns, 40)
      ? [`${pad(text, 34)}  ${style.muted(example.note)}`]
      : [text, ...wrap(example.note, columns, '      ').map(style.muted)];
  });

/** A full manual page. */
export function manualPage(command: Command, style: Style, columns: number): string {
  const width = Math.min(columns, 78);
  const title = `${command.name.toUpperCase()}(1)`;
  const middle = 'Macanux Manual';
  const gap = Math.max(1, Math.floor((width - 2 * title.length - middle.length) / 2));
  const lines = [style.muted(`${title}${' '.repeat(gap)}${middle}${' '.repeat(gap)}${title}`), ''];

  const section = (name: string, body: string[]) => {
    if (body.length > 0) lines.push(style.bright(style.bold(name)), ...body, '');
  };
  const text = (value: string | undefined) => (value ? wrap(value, width, '  ') : []);

  section('NAME', text(`${command.name} - ${command.summary}`));
  section('SYNOPSIS', text(usageOf(command)));
  section('DESCRIPTION', text(command.description));
  const described = (command.args ?? []).filter((arg) => arg.summary);
  section(
    'ARGUMENTS',
    described.length > 0
      ? definitionList(
          described.map((arg) => [arg.name, arg.summary ?? '']),
          width,
          style.bright,
        )
      : [],
  );
  section('OPTIONS', definitionList(optionRows(command), width, style.bright));
  section('EXAMPLES', exampleLines(command, style, width));
  section('ALIASES', text(command.aliases?.join(', ')));
  section('MACAN SAYS', text(command.macan ? `"${command.macan}"` : undefined));
  section(
    'SEE ALSO',
    command.seeAlso
      ? [`  ${command.seeAlso.map((name) => style.command(`man ${name}`, name)).join(', ')}`]
      : [],
  );
  lines.push(style.muted(`Since Macanux ${command.since}`));
  return `${lines.join('\n')}\n`;
}
