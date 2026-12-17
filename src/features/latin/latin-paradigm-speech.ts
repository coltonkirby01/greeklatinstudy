type LatinAudioRow = { cells: readonly string[] };

function spokenCell(cell: string) {
  // Read full alternatives, but not shorthand such as "(a, um)".
  return cell
    .replace(/\(([^)]*)\)/gu, (_, group: string) => /^\s*[\p{L}-]+\s*$/u.test(group) ? `, ${group.trim()}` : "")
    .replace(/(\p{L})\s*[-‐‑]\s*(?=\p{L})/gu, "$1")
    .replace(/\s*\/\s*/gu, ", ")
    .replace(/\s+,/gu, ",")
    .replace(/\s{2,}/gu, " ")
    .trim();
}

/** Match the visible chart, reading down each column before moving right. */
export function latinParadigmSpokenText(columns: number, rows: readonly LatinAudioRow[]): string {
  return Array.from({ length: columns }, (_, col) => rows
    .map(row => spokenCell(row.cells[col] ?? ""))
    .filter(Boolean)
    .join(", "))
    .filter(Boolean)
    .join(". ");
}

/** Read only the Latin example, not the English instruction or formula. */
export function latinExampleSpokenText(example: string) {
  return spokenCell(example.replace(/\s*→\s*/gu, ", "));
}
