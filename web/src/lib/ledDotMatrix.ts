/**
 * Matrice LED 5x7 a pallini rossi ispirata al celebre contatore della farmacia
 * di Campo San Bortolo a Venezia. Usata sia nell'embed HTML (/embed/residenti)
 * sia nell'immagine PNG dinamica (/api/widget/residenti).
 */

const GLYPHS: Record<string, string[]> = {
  '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
  '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
  '2': ['.XXX.', 'X...X', '....X', '..XX.', '.X...', 'X....', 'XXXXX'],
  '3': ['.XXX.', 'X...X', '....X', '..XX.', '....X', 'X...X', '.XXX.'],
  '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
  '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
  '6': ['.XXX.', 'X....', 'XXXX.', 'X...X', 'X...X', 'X...X', '.XXX.'],
  '7': ['XXXXX', '....X', '...X.', '..X..', '.X...', '.X...', '.X...'],
  '8': ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'],
  '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '...X.', '.XX..'],
  '.': ['..', '..', '..', '..', '..', 'XX', 'XX'],
  ',': ['..', '..', '..', '..', '..', '.X', 'X.'],
  '~': ['.....', '.....', '.XX.X', 'X..X.', '.....', '.....', '.....'],
  '-': ['....', '....', '....', 'XXXX', '....', '....', '....'],
  '+': ['.....', '..X..', '..X..', 'XXXXX', '..X..', '..X..', '.....'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

export interface LedCell {
  col: number;
  row: number;
  on: boolean;
}

export interface LedMatrixData {
  cols: number;
  rows: number;
  cells: LedCell[];
}

/**
 * Converte una stringa numerica (es. "~47.082" o "47.117") in una griglia completa
 * di LED accesi e spenti con margine laterale e verticale realistico.
 */
export function buildLedMatrix(text: string, padX = 2, padY = 1): LedMatrixData {
  const chars = Array.from(text).map((ch) => GLYPHS[ch] ?? GLYPHS[' ']);
  const glyphHeight = 7;
  const gap = 1;

  const contentCols = chars.reduce((acc, g, idx) => acc + g[0].length + (idx > 0 ? gap : 0), 0);
  const cols = contentCols + padX * 2;
  const rows = glyphHeight + padY * 2;

  const litSet = new Set<number>();
  let cursorX = padX;

  for (const glyph of chars) {
    const gw = glyph[0].length;
    for (let r = 0; r < glyphHeight; r++) {
      const rowStr = glyph[r];
      for (let c = 0; c < gw; c++) {
        if (rowStr[c] === 'X') {
          const col = cursorX + c;
          const row = padY + r;
          litSet.add(row * cols + col);
        }
      }
    }
    cursorX += gw + gap;
  }

  const cells: LedCell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({
        col,
        row,
        on: litSet.has(row * cols + col),
      });
    }
  }

  return { cols, rows, cells };
}
