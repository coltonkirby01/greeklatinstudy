import { DICKINSON_EXPANDED_VERBS } from "./dickinson-expanded-verbs";

/**
 * Format Dickinson headwords for study without modifying the published CSV or
 * the stable source headword used to construct card IDs.
 *
 * Dickinson abbreviates predictable principal parts for many regular verbs.
 * Expand only the regular short entries below and two independently attested
 * fourth forms; do not manufacture forms for defective or other verbs.
 */
function punctuateVerbParts(headword: string): string {
  const trimmed = headword.replace(/:\s*$/, "").trim();
  if (trimmed.includes(", ")) return trimmed;

  const parts: string[] = [];
  const words = trimmed.split(/\s+/);
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if ((word === "sum" || word === "est") && parts.length) {
      parts[parts.length - 1] += ` ${word}`;
    } else if (word === "or" && parts.length && index + 1 < words.length) {
      parts[parts.length - 1] += ` or ${words[++index]}`;
    } else {
      parts.push(word);
    }
  }
  return parts.join(", ");
}

export function formatDickinsonLatinHeadword(headword: string, partOfSpeech: string): string {
  const original = headword.trim();

  if (partOfSpeech.startsWith("Verb")) {
    const expanded = DICKINSON_EXPANDED_VERBS[original];
    if (expanded) return expanded;

    const parts = original.split(/\s+/);

    // Standard first-conjugation entries (including full or abbreviated
    // second infinitives) are regular only when Dickinson supplied two parts.
    if (partOfSpeech === "Verb: 1st Conjugation" && parts.length === 2 &&
        (parts[1] === "-āre" || parts[1] === "-pellāre" || parts[1] === "vacāre") &&
        parts[0].endsWith("ō")) {
      const stem = parts[0].slice(0, -1);
      return [parts[0], `${stem}āre`, `${stem}āvī`, `${stem}ātum`].join(", ");
    }

    // These three fourth-conjugation verbs have attested regular perfects
    // and supines, omitted as predictable by the core vocabulary list.
    if (partOfSpeech === "Verb: 4th Conjugation" && parts.length === 2 &&
        (parts[1] === "-īre" || parts[1] === "-scīre") &&
        parts[0].endsWith("iō")) {
      const stem = parts[0].slice(0, -2);
      return [parts[0], `${stem}īre`, `${stem}īvī`, `${stem}ītum`].join(", ");
    }

    if (original === "precor -ārī") {
      return "precor, precārī, precātus sum";
    }

    // Fourth forms attested outside Dickinson's abbreviated core headwords.
    if (original === "pāreō pārēre pāruī") {
      return "pāreō, pārēre, pāruī, pāritum";
    }
    if (original === "revertō -vertere -vertī") {
      return "revertō, revertere, revertī, reversum";
    }

    return punctuateVerbParts(original);
  }

  // Adjectives and pronouns list distinct inflected forms, not ordinary prose.
  if (partOfSpeech.startsWith("Adjective") || partOfSpeech.startsWith("Pronoun")) {
    return original.includes(", ") ? original : original.split(/\s+/).join(", ");
  }

  // Retain gender, number, and dictionary labels with the noun's genitive.
  // Handle entries pairing two distinct nouns with a semicolon.
  if (partOfSpeech.startsWith("Noun")) {
    return original.split(/;\s*/).map((group) =>
      group.replace(/^(\S+)\s+(\S+)/, "$1, $2")
    ).join("; ");
  }

  // Multiple spellings of the same preposition are separate alternatives.
  if (partOfSpeech.startsWith("Preposition")) {
    return original.includes(", ") ? original : original.split(/\s+/).join(", ");
  }

  return original;
}
