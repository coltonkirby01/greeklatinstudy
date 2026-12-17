import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { latinRowsToCards, parseCsv } from "../src/data/builtin-decks";
import { formatDickinsonLatinHeadword } from "../src/data/dickinson-latin-headwords";
import { dickinsonDisplayPartOfSpeech } from "../src/data/dickinson-other-headwords";
import { latinVocabularySpokenForms } from "../src/data/dickinson-latin-speech";
import { latinExampleSpokenText, latinParadigmSpokenText } from "../src/features/latin/latin-paradigm-speech";
import { latinToElevenLabsIpa } from "../supabase/functions/course-audio/medieval-latin-ipa";

function ipaGroups(text: string) {
  return text.split(". ").map(column => column.split(",").map(form => latinToElevenLabsIpa(form.trim())).filter(Boolean)).filter(column => column.length);
}

const catalog: Record<string, string[][]> = {};
for (const card of latinRowsToCards(parseCsv(readFileSync("public/data/dickinson-latin-core.csv", "utf8")))) {
  const part = dickinsonDisplayPartOfSpeech(card.headword, card.partOfSpeech);
  const shown = formatDickinsonLatinHeadword(card.headword, part);
  catalog[card.id] = ipaGroups(latinVocabularySpokenForms(shown, part));
}
for (const file of readdirSync("public/data").filter(file => /^latin-.*-paradigms\.json$/u.test(file)).sort()) {
  for (const card of JSON.parse(readFileSync(`public/data/${file}`, "utf8"))) {
    catalog[card.id] = ipaGroups(latinParadigmSpokenText(card.columns.length, card.rows));
  }
}
for (const card of JSON.parse(readFileSync("public/data/latin-participles.json", "utf8"))) {
  catalog[card.id] = ipaGroups(latinExampleSpokenText(card.example));
}
if (Object.keys(catalog).length !== 1063 || Object.values(catalog).some(group => !group.length || group.flat().length > 36)) {
  throw new Error("The Latin audio catalog must cover 997 words, 62 charts, and four examples.");
}
writeFileSync("supabase/functions/latin-audio/catalog.json", JSON.stringify(catalog) + "\n");
