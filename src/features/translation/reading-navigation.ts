/** Reading order follows token order, independent of visual wrapping or layout. */
export function isWord(part: string): boolean {
  return /^[\p{L}\p{M}]+(?:[’'][\p{L}\p{M}]+)*$/u.test(part);
}

export function adjacentWordIndex(parts: readonly string[], current: number, direction: -1 | 1): number | null {
  if (!Number.isInteger(current) || current < 0 || current >= parts.length || !isWord(parts[current])) return null;
  for (let index = current + direction; index >= 0 && index < parts.length; index += direction) {
    if (isWord(parts[index])) return index;
  }
  return null;
}

export function readingArrowDirection(event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "isComposing">): -1 | 1 | null {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return null;
  return event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : null;
}
