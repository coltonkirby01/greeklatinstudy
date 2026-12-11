/** Compact display only. Preserve the full stored citation and provenance. */
export function grotonSourceReference(raw: string, lesson: number) {
  if (!/^Groton\b/i.test(raw)) return null;
  const direct = raw.match(/^Groton\s+(\d+\.\d+(?:[–-](?:\d+\.)?\d+)?(?:,\s*\d+\.\d+)*)/u);
  const sections = raw.match(/§{1,2}\s*(\d+(?:[–-]\d+)?)/u);
  const lessonInRef = raw.match(/Lesson\s+(\d+)/i);
  const number = lessonInRef ? Number(lessonInRef[1]) : lesson;
  const label = direct ? `Groton ${direct[1]}` : sections && number > 0 ? `Groton ${number}.${sections[1]}` : raw;
  const qualifier = /supplementary classification/i.test(raw) ? "Supplementary classification" : /reconstructed|verify against print/i.test(raw) ? "Section confirmed; Greek transcription not fully checked against print" : undefined;
  return { label, qualifier, full:raw };
}
