/** The characters that mean nothing special in an address. Everything else gets encoded. */
const UNRESERVED = /[\w.~-]/;

const encodeChar = (char: string): string =>
  Array.from(
    new TextEncoder().encode(char),
    (byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`,
  ).join('');

export interface PercentOptions {
  /** The way of web forms, where a plus sign stands for a space. */
  form?: boolean;
  /** Characters to leave alone. */
  keep?: string;
}

/** Percent-encoding. Stricter than `encodeURIComponent`, which leaves out ! ' ( ) and *. */
export function encodePercent(text: string, { form = false, keep = '' }: PercentOptions = {}) {
  const kept = new Set(keep);
  return Array.from(text, (char) => {
    if (UNRESERVED.test(char) || kept.has(char)) return char;
    return form && char === ' ' ? '+' : encodeChar(char);
  }).join('');
}

/** How many bytes a character takes in UTF-8, judged by the first one. 0 when it cannot be one. */
const lengthOf = (first: number): number =>
  first < 0x80 ? 1 : first < 0xc2 ? 0 : first < 0xe0 ? 2 : first < 0xf0 ? 3 : first < 0xf5 ? 4 : 0;

/** The way back. What cannot be decoded stays as it is, and is listed in `broken`. */
export function decodePercent(
  text: string,
  { form = false }: Pick<PercentOptions, 'form'> = {},
): { text: string; broken: string[] } {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const broken: string[] = [];
  const decoded = (form ? text.replaceAll('+', ' ') : text).replace(
    /(?:%[\da-f]{2})+|%.{0,2}/gi,
    (match) => {
      if (!/^%[\da-f]{2}/i.test(match)) {
        broken.push(match);
        return match;
      }
      const codes = match.match(/%../g)!;
      let result = '';
      for (let i = 0; i < codes.length;) {
        const length = lengthOf(Number.parseInt(codes[i]!.slice(1), 16));
        const character = codes.slice(i, i + Math.max(1, length));
        try {
          if (length === 0) throw new TypeError('not UTF-8');
          result += decoder.decode(
            Uint8Array.from(character, (code) => Number.parseInt(code.slice(1), 16)),
          );
          i += length;
        } catch {
          broken.push(codes[i]!);
          result += codes[i]!;
          i++;
        }
      }
      return result;
    },
  );
  return { text: decoded, broken };
}
