import { inputLines } from '../_files.ts';
import { defineCommand, type CommandContext } from '../types.ts';

const MAX_DIGITS = 18;
/** Enough to be certain about every number of this size, and far beyond. */
const WITNESSES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
/** Steps of the search between two breaths, so that Ctrl+C gets through. */
const BREATH = 2000;

const power = (base: bigint, exponent: bigint, modulus: bigint): bigint => {
  let result = 1n;
  for (let b = base, e = exponent; e > 0n; e >>= 1n) {
    if (e & 1n) result = (result * b) % modulus;
    b = (b * b) % modulus;
  }
  return result;
};

/** Miller and Rabin, for an odd number that none of the witnesses divides. */
function isPrime(n: bigint): boolean {
  let odd = n - 1n;
  let twos = 0;
  while (!(odd & 1n)) {
    odd >>= 1n;
    twos++;
  }
  return WITNESSES.every((witness) => {
    let x = power(witness, odd, n);
    if (x === 1n || x === n - 1n) return true;
    for (let i = 1; i < twos; i++) {
      x = (x * x) % n;
      if (x === n - 1n) return true;
    }
    return false;
  });
}

const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b));

/** One divisor of a number that is not a prime, found with Pollard's rho. */
async function divisor(n: bigint, breathe: () => Promise<void>): Promise<bigint> {
  let steps = 0;
  // A walk that runs into itself before it finds anything is tried again with another step.
  for (let c = 1n; ; c++) {
    const next = (x: bigint) => (x * x + c) % n;
    let [slow, fast, found] = [2n, 2n, 1n];
    while (found === 1n) {
      slow = next(slow);
      fast = next(next(fast));
      found = gcd(n, slow > fast ? slow - fast : fast - slow);
      if (++steps % BREATH === 0) await breathe();
    }
    if (found !== n) return found;
  }
}

/** The prime factors, smallest first. */
async function primesOf(number: bigint, breathe: () => Promise<void>): Promise<bigint[]> {
  const primes: bigint[] = [];
  let rest = number;
  for (const small of WITNESSES) {
    while (rest > 1n && rest % small === 0n) {
      primes.push(small);
      rest /= small;
    }
  }
  const parts = rest > 1n ? [rest] : [];
  while (parts.length > 0) {
    const part = parts.pop()!;
    if (isPrime(part)) {
      primes.push(part);
      continue;
    }
    const found = await divisor(part, breathe);
    parts.push(found, part / found);
  }
  return primes.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The arguments, or every word of standard input. */
async function* words(context: CommandContext): AsyncGenerator<string> {
  if (context.args.length > 0) {
    yield* context.args;
    return;
  }
  for await (const line of inputLines(context)) yield* line.split(/\s+/).filter(Boolean);
}

export default defineCommand({
  name: 'factor',
  summary: 'take numbers apart',
  since: '0.2.0',
  description: `Prints the prime factors of whole numbers with up to ${MAX_DIGITS} digits. Without a number it reads them from standard input. 0 and 1 have none.`,
  passthrough: true,
  args: [{ name: 'number', optional: true, many: true }],
  examples: [
    { command: 'factor 360', note: '2 2 2 3 3 5' },
    { command: 'seq 10 | factor', note: 'ten numbers' },
  ],
  macan: 'I also take things apart. Mostly paper.',
  seeAlso: ['calc', 'seq'],
  async run(context) {
    const { print, complain, stdout, sleep } = context;
    const breathe = () => sleep(0);
    let count = 0;
    for await (const word of words(context)) {
      if (!/^\+?\d+$/.test(word) || word.replace(/^\+?0*/, '').length > MAX_DIGITS) {
        complain(`"${word}" is not a whole number with up to ${MAX_DIGITS} digits`);
        continue;
      }
      const number = BigInt(word);
      const primes = await primesOf(number, breathe);
      print([`${number}:`, ...primes].join(' '));
      if (++count % 100 === 0) {
        await stdout.drain();
        await breathe();
      }
    }
  },
});
