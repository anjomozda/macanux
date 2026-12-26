import { COLORS, type Art } from '../../games/art.ts';

export const FLAG: Art = [
  '..........',
  '..oGG.....',
  '..oGGGG...',
  '..oGGGGGG.',
  '..oGGGG...',
  '..oGG.....',
  '..o.......',
  '..o.......',
  '.oooo.....',
  '..........',
];

/** One shape for every colour, instead of a hundred small squares. */
function shapes(art: Art): [color: string, path: string][] {
  const paths = new Map<string, string>();
  for (const [y, row] of art.entries()) {
    for (const [x, letter] of [...row].entries()) {
      const color = COLORS[letter];
      if (color) paths.set(color, `${paths.get(color) ?? ''}M${x} ${y}h1v1h-1z`);
    }
  }
  return [...paths];
}

const drawn = new Map<Art, ReturnType<typeof shapes>>();

/** Pixel art inside of a button. It grows with it. */
export function Picture({ art }: { art: Art }) {
  const paths = drawn.get(art) ?? shapes(art);
  drawn.set(art, paths);
  return (
    <svg
      viewBox={`0 0 ${art[0]!.length} ${art.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {paths.map(([color, path]) => (
        <path key={color} d={path} style={{ fill: `var(--${color})` }} />
      ))}
    </svg>
  );
}
