/** The next line that contains the text, searching around the end if needed. */
export function findNext(
  lines: readonly string[],
  query: string,
  from: number,
  direction: 1 | -1,
): number | undefined {
  const needle = query.toLowerCase();
  const { length } = lines;
  for (let step = 0; step < length; step++) {
    const index = (((from + step * direction) % length) + length) % length;
    if (lines[index]!.toLowerCase().includes(needle)) return index;
  }
  return undefined;
}

/** Cuts a line into the parts that match and the parts between them. */
export function splitMatches(line: string, query: string): { text: string; match: boolean }[] {
  const pieces: { text: string; match: boolean }[] = [];
  const lower = line.toLowerCase();
  const needle = query.toLowerCase();
  let at = 0;
  for (;;) {
    const next = needle === '' ? -1 : lower.indexOf(needle, at);
    if (next === -1) break;
    if (next > at) pieces.push({ text: line.slice(at, next), match: false });
    at = next + needle.length;
    pieces.push({ text: line.slice(next, at), match: true });
  }
  if (at < line.length) pieces.push({ text: line.slice(at), match: false });
  return pieces;
}
