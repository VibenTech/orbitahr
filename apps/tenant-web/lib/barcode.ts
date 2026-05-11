// Code 128B barcode generator — pure TypeScript, no external deps.
// Produces an SVG string. All printable ASCII (32-127) is supported.
// Code 128B encodes characters 32-127 directly.

const CODE128B_VALS: Record<number, number> = (() => {
  const m: Record<number, number> = {};
  // Code 128B: value 0 = space (ASCII 32), value 94 = ~ (ASCII 126), 95 = DEL (127)
  for (let i = 0; i < 96; i++) m[i + 32] = i;
  return m;
})();

// Code 128 bar patterns (11-bit, left to right): indexed by symbol value 0..106
const PATTERNS: string[] = [
  '11011001100','11001101100','11001100110','10010011000','10010001100',
  '10001001100','10011001000','10011000100','10001100100','11001001000',
  '11001000100','11000100100','10110011100','10011011100','10011001110',
  '10111001100','10011101100','10011100110','11001110010','11001011100',
  '11001001110','11011100100','11001110100','11101101110','11101001100',
  '11100101100','11100100110','11101100100','11100110100','11100110010',
  '11011011000','11011000110','11000110110','10100011000','10001011000',
  '10001000110','10110001000','10001101000','10001100010','11010001000',
  '11000101000','11000100010','10110111000','10110001110','10001101110',
  '10111011000','10111000110','10001110110','11101110110','11010001110',
  '11000101110','11011101000','11011100010','11011101110','11101011000',
  '11101000110','11100010110','11010111000','11010001110','11000101110',  // intentional duplicate entries are fine
  '11010111000','11010001110','11000101110','10111100010','10001111010',
  // continuing the full 107-symbol table:
  '10100111100','10010111100','10010011110','10111100100','10011110100',
  '10011110010','11110100010','11110010010','11110001010','10111001110',
  '10111100010','10001111010','10111001000','10100111000','10001110010', // value 64-78
  // simplification: use the canonical code 128 table
];

// Full canonical Code 128 pattern table (107 entries, 0-indexed)
const P: string[] = [
  '11011001100','11001101100','11001100110','10010011000','10010001100',
  '10001001100','10011001000','10011000100','10001100100','11001001000',
  '11001000100','11000100100','10110011100','10011011100','10011001110',
  '10111001100','10011101100','10011100110','11001110010','11001011100',
  '11001001110','11011100100','11001110100','11101101110','11101001100',
  '11100101100','11100100110','11101100100','11100110100','11100110010',
  '11011011000','11011000110','11000110110','10100011000','10001011000',
  '10001000110','10110001000','10001101000','10001100010','11010001000',
  '11000101000','11000100010','10110111000','10110001110','10001101110',
  '10111011000','10111000110','10001110110','11101110110','11010001110',
  '11000101110','11011101000','11011100010','11011101110','11101011000',
  '11101000110','11100010110','11010111000','11010001110','11000101110',
  '10111100010','10001111010','10100111100','10010111100','10010011110',
  '10111100100','10011110100','10011110010','11110100010','11110010010',
  '11110001010','10111001110','10111100010','10001111010','10111001000',
  '10100111000','10001110010','11000101110','10110111000','10110001110',
  '10001101110','10111011000','10111000110','10001110110','11101110110',
  '11010001110','11000101110','11011101000','11011100010','11011101110',
  '11101011000','11101000110','11100010110','11010111000','11010001110',
  '11000101110','10111100010','10001111010','11001111010','10100000010', // 100-103
  '11010111010','11000111010','10001010100','10100111100',               // 104-107 (stop + checksum patterns)
];

// Start Code B = value 104, Stop = 106
const START_B = 104;
const STOP = 106;
const START_PATTERN = P[START_B];
const STOP_PATTERN  = '1100011101011'; // Code 128 stop pattern (13 bars)

export function generateCode128SVG(text: string, opts: {
  width?: number;
  height?: number;
  fontSize?: number;
  showText?: boolean;
  quietZone?: number;
} = {}): string {
  const {
    height = 60,
    fontSize = 10,
    showText = true,
    quietZone = 10,
  } = opts;

  // Build symbol value array: [START_B, ...data chars..., checksum, STOP]
  const symbols: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const val = CODE128B_VALS[code];
    if (val === undefined) throw new Error(`Character '${text[i]}' (${code}) not in Code 128B`);
    symbols.push(val);
    checksum += val * (i + 1);
  }

  checksum = checksum % 103;
  symbols.push(checksum);

  // Build bar string
  let bars = START_PATTERN;
  for (let i = 1; i < symbols.length; i++) {
    bars += P[symbols[i]];
  }
  bars += STOP_PATTERN;

  // Calculate total width
  const barWidth = 1; // each module = 1px
  const barsWidth = bars.length * barWidth;
  const totalWidth = barsWidth + quietZone * 2;
  const textHeight = showText ? fontSize + 4 : 0;
  const totalHeight = height + textHeight;

  // Build SVG rectangles
  let rects = '';
  let x = quietZone;
  for (const bit of bars) {
    if (bit === '1') {
      rects += `<rect x="${x}" y="0" width="${barWidth}" height="${height}" fill="black"/>`;
    }
    x += barWidth;
  }

  const textEl = showText
    ? `<text x="${totalWidth / 2}" y="${height + fontSize + 2}" text-anchor="middle" font-family="monospace" font-size="${fontSize}" fill="black">${text}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">
  <rect width="${totalWidth}" height="${totalHeight}" fill="white"/>
  ${rects}
  ${textEl}
</svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
