/** A whole number the way people and programs write it: 42, 0x2a, 0o52 or 0b101010. */
export const parseWhole = (text: string): bigint | undefined =>
  /^(?:\d+|0x[\da-f]+|0o[0-7]+|0b[01]+)$/i.test(text) ? BigInt(text) : undefined;
