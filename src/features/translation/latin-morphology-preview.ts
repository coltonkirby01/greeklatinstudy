/** Format the source's individual Latin analyses for compact dictionary choice previews.
 * Do not combine fields across ambiguous Whitaker analyses or infer morphology. */
const nounCases: Record<string, string> = {
  nominative: "Nom", genitive: "Gen", dative: "Dat", accusative: "Acc",
  ablative: "Abl", vocative: "Voc", locative: "Loc",
};
const genders: Record<string, string> = {
  masculine: "M", feminine: "F", neuter: "N", "common gender": "M/F",
};
const tenses: Record<string, string> = {
  present: "Pres", imperfect: "Impf", future: "Fut", perfect: "Perf",
  pluperfect: "Plup", "future perfect": "Fut Perf",
};
const persons: Record<string, string> = {
  "first person": "1", "second person": "2", "third person": "3",
  "1st person": "1", "2nd person": "2", "3rd person": "3",
};
const voices: Record<string, string> = { active: "Act", passive: "Pass" };
const moods: Record<string, string> = {
  indicative: "Ind", subjunctive: "Sub", imperative: "Imp", infinitive: "Inf",
};

function formattedLatinForm(form: string, expectedPartOfSpeech?: string): string | null {
  const fields = form.toLocaleLowerCase().split(/\s*·\s*/u).map((field) => field.trim());
  const partOfSpeech = fields[0];
  const expected = expectedPartOfSpeech?.trim().toLocaleLowerCase();
  // Whitaker gives participles and supines their parent verb's lexical header.
  // Keep those verbal analyses, while still excluding unrelated noun/adjective
  // analyses from a verb preview (and vice versa).
  if (expected && partOfSpeech !== expected && !(expected === "verb" && ["participle", "supine"].includes(partOfSpeech))) return null;

  if (["noun", "adjective", "pronoun", "participle", "numeral", "supine"].includes(partOfSpeech)) {
    const grammaticalCase = fields.find((field) => nounCases[field]);
    const number = fields.includes("singular") ? "S" : fields.includes("plural") ? "P" : null;
    const gender = fields.find((field) => genders[field]);
    const pieces = [grammaticalCase ? nounCases[grammaticalCase] : null, number, gender ? genders[gender] : null].filter(Boolean);
    if (partOfSpeech === "participle") {
      const tense = fields.find(field => tenses[field]);
      const voice = fields.find(field => voices[field]);
      if (voice) pieces.unshift(voices[voice]);
      if (tense) pieces.unshift(tenses[tense]);
    }
    if (partOfSpeech === "supine" && pieces.length) pieces.unshift("Sup");
    return pieces.length ? pieces.join(" ") : null;
  }
  if (partOfSpeech === "verb") {
    const tense = fields.find((field) => tenses[field]);
    const person = fields.find((field) => persons[field]);
    const number = fields.includes("singular") ? "S" : fields.includes("plural") ? "P" : null;
    const voice = fields.find((field) => voices[field]);
    const mood = fields.find((field) => moods[field]);
    const pieces = [
      tense ? tenses[tense] : null,
      person && number ? persons[person] + number : null,
      voice ? voices[voice] : null,
      mood ? moods[mood] : null,
    ].filter(Boolean);
    return pieces.length ? pieces.join(" ") : null;
  }
  return null;
}

/** Label the clicked form, rather than its lexical parent. The dictionary
 * metadata remains the source of the lemma's conjugation and other details. */
export function latinSurfacePartOfSpeech(forms?: readonly string[], lexicalPartOfSpeech?: string): string | undefined {
  const lexical = lexicalPartOfSpeech?.trim().toLocaleLowerCase();
  if (lexical !== "verb") return lexicalPartOfSpeech;
  const recognized = new Set((forms ?? []).map(form=>form.split("·")[0].trim().toLocaleLowerCase()).filter(pos=>["verb","participle","supine"].includes(pos)));
  if (!recognized.size) return lexicalPartOfSpeech;
  return ["verb","participle","supine"].filter(pos=>recognized.has(pos)).join(" / ");
}

/** Abbreviations: noun case / number / gender; verb tense / person-number / voice / mood;
 * participle tense / voice / case / number / gender. */
export function latinGrammaticalPreview(forms?: readonly string[], partOfSpeech?: string): string | null {
  if (!forms?.length) return null;
  const candidates = [...new Set(forms.map((form) => formattedLatinForm(form, partOfSpeech)).filter((value): value is string => Boolean(value)))];
  if (!candidates.length) return null;
  const shown = candidates.slice(0, 3);
  return shown.join(" / ") + (candidates.length > shown.length ? " / +" + (candidates.length - shown.length) + " more" : "");
}
