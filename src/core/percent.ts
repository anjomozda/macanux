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
