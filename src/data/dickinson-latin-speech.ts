/**
 * Spoken versions of displayed Dickinson Latin headwords.
 * The visible dictionary entry may abbreviate predictable endings; audio
 * should always say complete words rather than a hyphen or isolated suffix.
 */
export function latinVocabularySpokenForms(displayed: string, partOfSpeech: string): string {
  const words = displayed.split(", ");
  const isAdjective = partOfSpeech.startsWith("Adjective") || partOfSpeech.startsWith("Pronoun");
  if (isAdjective && words.length === 3) {
    const [first, second, third] = words;
    if (first.endsWith("us") && second === "-a" && (third === "-um" || third === "-ud")) {
      const stem = first.slice(0, -2);
      return [first, stem + "a", stem + third.slice(1)].join(", ");
    }
    if (first.endsWith("ī") && second === "-ae" && third === "-a") {
      const stem = first.slice(0, -1);
      return [first, stem + "ae", stem + "a"].join(", ");
    }
  }
  if (isAdjective && words.length === 2 && words[1] === "-e" && words[0].endsWith("is")) {
    return words[0] + ", " + words[0].slice(0, -2) + "e";
  }
  return displayed.replace(/:\s*$/, "").trim();
}
