import { memo, useMemo } from 'react';
import { AnsiParser, type Segment } from '../../terminal/ansi.ts';
import type { Line } from '../../terminal/screen.ts';
import css from './Lines.module.css';

const FLAGS = ['bold', 'dim', 'italic', 'underline', 'inverse', 'blink'] as const;

function classOf({ style }: Segment): string | undefined {
  const names: (string | undefined)[] = [];
  if (style.color) names.push(css[style.color]);
  if (style.background) names.push(css[`on-${style.background}`]);
  for (const flag of FLAGS) if (style[flag]) names.push(css[flag]);
  return names.join(' ') || undefined;
}

/** Colours that no theme has a name for. */
const paintOf = ({ style }: Segment) =>
  style.rgb || style.backgroundRgb
    ? { color: style.rgb, background: style.backgroundRgb }
    : undefined;

/**
 * Commands inside the output are plain text with a `data-fill` attribute, so that they can be
 * selected and copied. TerminalView listens for clicks on them. Whoever uses the keyboard
 * types them, which is why they are not in the tab order.
 */
export function Segments({ segments }: { segments: readonly Segment[] }) {
  return segments.map((segment, index) => {
    const className = classOf(segment);
    const paint = paintOf(segment);
    const { link, text } = segment;
    if (link?.startsWith('cmd:')) {
      return (
        <span
          key={index}
          className={`${css.command} ${className ?? ''}`}
          style={paint}
          data-fill={link.slice('cmd:'.length)}
        >
          {text}
        </span>
      );
    }
    if (link) {
      return (
        <a
          key={index}
          tabIndex={-1}
          className={`${css.link} ${className ?? ''}`}
          style={paint}
          href={link}
          target="_blank"
          rel="noreferrer"
        >
          {text}
        </a>
      );
    }
    return className || paint ? (
      <span key={index} className={className} style={paint}>
        {text}
      </span>
    ) : (
      text
    );
  });
}

/** Text with escape sequences that is not part of the scrollback, such as the prompt. */
export function AnsiText({ text }: { text: string }) {
  const segments = useMemo(() => new AnsiParser().parse(text), [text]);
  return <Segments segments={segments} />;
}

const Row = memo(function Row({ line }: { line: Line }) {
  return (
    <div className={css.line} data-kind={line.kind}>
      {line.segments.length > 0 ? <Segments segments={line.segments} /> : '\u200b'}
    </div>
  );
});

export const Lines = memo(function Lines({ lines }: { lines: readonly Line[] }) {
  return lines.map((line) => <Row key={line.id} line={line} />);
});
