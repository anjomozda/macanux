export type Kind =
  'length' | 'weight' | 'temperature' | 'volume' | 'speed' | 'area' | 'data' | 'time';

export interface Unit {
  kind: Kind;
  short: string;
  name: string;
  plural: string;
  /** How much of the basic unit of its kind it is. */
  factor: number;
  /** Where its zero is, in its own steps above the real zero. Only temperatures need this. */
  offset: number;
  aliases: readonly string[];
}

type Row = readonly [
  short: string,
  factor: number,
  name: string,
  more?: { plural?: string; offset?: number; also?: readonly string[] },
];

/** To add a unit, add a line. The order is the one that `convert --list` shows. */
const TABLE: Readonly<Record<Kind, readonly Row[]>> = {
  length: [
    ['mm', 0.001, 'millimetre'],
    ['cm', 0.01, 'centimetre'],
    ['dm', 0.1, 'decimetre'],
    ['m', 1, 'metre'],
    ['km', 1000, 'kilometre'],
    ['in', 0.0254, 'inch', { plural: 'inches' }],
    ['ft', 0.3048, 'foot', { plural: 'feet' }],
    ['yd', 0.9144, 'yard'],
    ['mi', 1609.344, 'mile'],
    ['nmi', 1852, 'nautical mile'],
  ],
  weight: [
    ['mg', 0.000001, 'milligram'],
    ['g', 0.001, 'gram'],
    ['dag', 0.01, 'decagram', { also: ['dkg'] }],
    ['kg', 1, 'kilogram', { also: ['kilo', 'kilos'] }],
    ['t', 1000, 'tonne', { also: ['metric ton', 'metric tons'] }],
    ['oz', 0.028349523125, 'ounce'],
    ['lb', 0.45359237, 'pound', { also: ['lbs'] }],
    ['st', 6.35029318, 'stone', { plural: 'stones' }],
    ['ton', 907.18474, 'short ton', { also: ['tons'] }],
  ],
  temperature: [
    [
      '°C',
      1,
      'degree Celsius',
      { plural: 'degrees Celsius', offset: 273.15, also: ['c', 'celsius'] },
    ],
    [
      '°F',
      5 / 9,
      'degree Fahrenheit',
      { plural: 'degrees Fahrenheit', offset: 459.67, also: ['f', 'fahrenheit'] },
    ],
    ['K', 1, 'kelvin'],
  ],
  volume: [
    ['ml', 0.001, 'millilitre'],
    ['cl', 0.01, 'centilitre'],
    ['dl', 0.1, 'decilitre'],
    ['l', 1, 'litre'],
    ['m³', 1000, 'cubic metre'],
    ['tsp', 0.00492892159375, 'teaspoon'],
    ['tbsp', 0.01478676478125, 'tablespoon'],
    ['fl oz', 0.0295735295625, 'fluid ounce', { also: ['floz'] }],
    ['cup', 0.2365882365, 'cup'],
    ['pt', 0.473176473, 'pint'],
    ['qt', 0.946352946, 'quart'],
    ['gal', 3.785411784, 'gallon'],
  ],
  speed: [
    ['m/s', 1, 'metre per second', { plural: 'metres per second' }],
    [
      'km/h',
      1 / 3.6,
      'kilometre per hour',
      { plural: 'kilometres per hour', also: ['kmh', 'kph'] },
    ],
    ['mph', 0.44704, 'mile per hour', { plural: 'miles per hour', also: ['mi/h'] }],
    ['ft/s', 0.3048, 'foot per second', { plural: 'feet per second', also: ['fps'] }],
    ['kn', 1852 / 3600, 'knot', { also: ['kt'] }],
  ],
  area: [
    ['cm²', 0.0001, 'square centimetre'],
    ['m²', 1, 'square metre'],
    ['ha', 10_000, 'hectare'],
    ['km²', 1_000_000, 'square kilometre'],
    ['in²', 0.00064516, 'square inch', { plural: 'square inches' }],
    ['ft²', 0.09290304, 'square foot', { plural: 'square feet' }],
    ['ac', 4046.8564224, 'acre'],
    ['mi²', 2_589_988.110336, 'square mile'],
  ],
  data: [
    ['b', 1, 'bit'],
    ['B', 8, 'byte'],
    ['kB', 8e3, 'kilobyte'],
    ['MB', 8e6, 'megabyte'],
    ['GB', 8e9, 'gigabyte'],
    ['TB', 8e12, 'terabyte'],
    ['KiB', 8 * 2 ** 10, 'kibibyte'],
    ['MiB', 8 * 2 ** 20, 'mebibyte'],
    ['GiB', 8 * 2 ** 30, 'gibibyte'],
    ['TiB', 8 * 2 ** 40, 'tebibyte'],
    ['kbit', 1e3, 'kilobit'],
    ['Mbit', 1e6, 'megabit', { also: ['Mb'] }],
    ['Gbit', 1e9, 'gigabit', { also: ['Gb'] }],
  ],
  time: [
    ['ms', 0.001, 'millisecond'],
    ['s', 1, 'second', { also: ['sec', 'secs'] }],
    ['min', 60, 'minute', { also: ['mins'] }],
    ['h', 3600, 'hour', { also: ['hr', 'hrs'] }],
    ['d', 86_400, 'day'],
    ['wk', 604_800, 'week'],
    ['mo', 2_629_800, 'month'],
    ['yr', 31_557_600, 'year', { also: ['y'] }],
  ],
};

const clean = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').replaceAll('²', '2').replaceAll('³', '3');

function unitOf(kind: Kind, [short, factor, name, more = {}]: Row): Unit {
  const { plural = `${name}s`, offset = 0, also = [] } = more;
  const american = [name, plural].map((word) =>
    word.replace('metre', 'meter').replace('litre', 'liter'),
  );
  // m², m2, sq m and sqm are the same.
  const [, base] = /^(\w+)²$/.exec(short) ?? [];
  const square = base === undefined ? [] : [`sq ${base}`, `sq${base}`];
  return { kind, short, name, plural, factor, offset, aliases: [...also, ...american, ...square] };
}

export const KINDS = Object.fromEntries(
  Object.entries(TABLE).map(([kind, rows]) => [kind, rows.map((row) => unitOf(kind as Kind, row))]),
) as unknown as Readonly<Record<Kind, readonly Unit[]>>;

const exact = new Map<string, Unit>();
const relaxed = new Map<string, Unit>();
for (const unit of Object.values(KINDS).flat()) {
  for (const name of [unit.short, unit.name, unit.plural, ...unit.aliases].map(clean)) {
    exact.set(name, unit);
    // MB comes before Mb, and is what people mean by mb.
    if (!relaxed.has(name.toLowerCase())) relaxed.set(name.toLowerCase(), unit);
  }
}

/** Capital letters only matter where two units differ in nothing else. */
export const findUnit = (name: string): Unit | undefined =>
  exact.get(clean(name)) ?? relaxed.get(clean(name).toLowerCase());

export const unitNames: readonly string[] = [...exact.keys()];

/** Above the real zero of its kind. Below it, there is nothing. */
export const inBasics = (amount: number, { factor, offset }: Unit): number =>
  (amount + offset) * factor;

export function convert(amount: number, from: Unit, to: Unit): number {
  const result = inBasics(amount, from) / to.factor - to.offset;
  // Adding and taking away 273.15 leaves dust behind.
  return to.offset === 0 && from.offset === 0 ? result : Math.round(result * 1e9) / 1e9 + 0;
}

/** Six digits after the first one, but never less than the whole number. */
export function formatAmount(value: number): string {
  const size = Math.floor(Math.log10(Math.abs(value)));
  return (value + 0).toLocaleString(
    'en-US',
    size >= 0 ? { maximumFractionDigits: Math.max(0, 6 - size) } : { maximumSignificantDigits: 6 },
  );
}
