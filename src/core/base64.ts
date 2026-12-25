/** Bytes to Base64. In pieces, because a call cannot take a million arguments. */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/**
 * Base64 to bytes. Takes both alphabets, with or without padding and line breaks. Undefined
 * when it is something else.
 */
export function decodeBase64(text: string): Uint8Array | undefined {
  const clean = text
    .replace(/\s+/g, '')
    .replaceAll('-', '+')
    .replaceAll('_', '/')
    .replace(/={1,2}$/, '');
  if (!/^[A-Za-z0-9+/]*$/.test(clean) || clean.length % 4 === 1) return undefined;
  return Uint8Array.from(atob(clean), (char) => char.charCodeAt(0));
}
