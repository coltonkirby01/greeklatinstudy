import type { DeckDefinition, StudyCard } from "../features/study/types";
import { classicalGreekPronunciation } from "../features/greek/greek-pronunciation";
import { formatDickinsonLatinHeadword } from "./dickinson-latin-headwords";
import { dickinsonDisplayPartOfSpeech, dickinsonNounGenderNote, dickinsonOtherGrammarNote } from "./dickinson-other-headwords";

type GreekSourceCard = { id: string; category: string; front: string; back_title: string; back: string; source_ref?: string; audio_disabled?: boolean };
type GreekVocabularySourceCard = { id: string; greek: string; meaning: string; part_of_speech: string; lesson: number; source_ref?: string; accent_note?: string; third_principal_part?: string; fourth_principal_part?: string };
type GreekGrammarChartRow = { label: string; cells: string[] };
type GreekGrammarSourceCard = { id: string; category: string; prompt: string; columns: string[]; rows: GreekGrammarChartRow[]; source_ref?: string; accent_note?: string };
type LatinSourceCard = { id: string; headword: string; definition: string; partOfSpeech: string; semanticGroup: string; frequencyRank: number; deckPosition: number };
const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
async function fetchText(path: string, cache: RequestCache = "force-cache") { const response = await fetch(assetUrl(path), { cache }); if (!response.ok) throw new Error(`Could not load ${path}.`); return response.text(); }

// Groton's paradigms are displayed as complete accented forms. Keep this export
// for compatibility with existing tests/imports, but do not insert artificial
// stem-ending hyphens into source-faithful Greek forms.
export function formatGreekLesson3ParadigmCell(value: string) {
  return value;
}

export function greekLesson3ParadigmSpeechText(rows: readonly { cells: readonly string[] }[]) {
  const width = rows.reduce((max, row) => Math.max(max, row.cells.length), 0);
  const ordered: string[] = [];
  for (let column = 0; column < width; column += 1) {
    for (const row of rows) {
      const value = row.cells[column];
      if (value) ordered.push(value);
    }
  }
  return ordered
    .map((value) => value.replace(/-/g, "").replace(/\([^)]*\)/g, "").trim())
    .filter(Boolean)
    .join(", ");
}

export function parseCsv(text: string) {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) { const char = text[index]; if (quoted) { if (char === '"') { if (text[index + 1] === '"') { field += '"'; index += 1; } else quoted = false; } else field += char; } else if (char === '"') quoted = true; else if (char === ",") { row.push(field); field = ""; } else if (char === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; } else field += char; }
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); } return rows;
}

export function latinRowsToCards(rows: string[][]): LatinSourceCard[] {
  if (!rows.length) return []; const headers = rows[0].map((header) => header.trim()), column = (name: string) => headers.indexOf(name);
  const headword = column("Headword"), definition = column("Definition"), partOfSpeech = column("Part of Speech"), semanticGroup = column("Semantic Group"), frequencyRank = column("Frequency Rank");
  if ([headword, definition, partOfSpeech, semanticGroup, frequencyRank].some((index) => index < 0)) throw new Error("The Dickinson vocabulary columns could not be read.");
  return rows.slice(1).map((row, originalIndex) => ({ headword: (row[headword] || "").trim(), definition: (row[definition] || "").trim().replace(/\s+/g, " "), partOfSpeech: (row[partOfSpeech] || "").trim(), semanticGroup: (row[semanticGroup] || "").trim(), frequencyRank: Number((row[frequencyRank] || "").trim()), originalIndex })).filter((card) => card.headword && Number.isFinite(card.frequencyRank)).sort((a, b) => a.frequencyRank - b.frequencyRank || a.originalIndex - b.originalIndex).slice(0, 1_000).map((card, index) => ({ id: `${index + 1}|${card.frequencyRank}|${card.headword}`, headword: card.headword, definition: card.definition, partOfSpeech: card.partOfSpeech, semanticGroup: card.semanticGroup, frequencyRank: card.frequencyRank, deckPosition: index + 1 }));
}

let greekPromise: Promise<DeckDefinition> | null = null;
let greekLesson3VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson3GrammarPromise: Promise<DeckDefinition> | null = null;
let greekLesson4VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson4GrammarPromise: Promise<DeckDefinition> | null = null;
let greekLesson5VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson5GrammarPromise: Promise<DeckDefinition> | null = null;
let greekLesson6VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson6GrammarPromise: Promise<DeckDefinition> | null = null;
let greekLesson7VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson7GrammarPromise: Promise<DeckDefinition> | null = null;
let greekLesson8VocabularyPromise: Promise<DeckDefinition> | null = null;
let greekLesson8GrammarPromise: Promise<DeckDefinition> | null = null;
let latinPromise: Promise<DeckDefinition> | null = null;

export function loadGreekDeck() {
  greekPromise ??= fetchText("data/greek-cards.json", "no-store").then((text) => { const source = JSON.parse(text) as GreekSourceCard[]; const cards: StudyCard[] = source.map((card, index) => { const letterCase = card.category.includes("uppercase") ? "uppercase" : card.category.includes("lowercase") ? "lowercase" : null; const studySource = card.category.startsWith("Alphabet") ? "alphabet" : (card.category === "Accent marks" || card.category === "Accent rules") ? "grammar-mechanics" : "lesson-mechanics"; const letterType = card.category === "Letter types"; const sourceRef = card.source_ref ?? (letterType ? "Classical Attic Greek — supplemental letter classification" : card.category.startsWith("Alphabet") ? "Groton 1.3" : card.category === "Punctuation" ? "Groton 1.9" : "Groton 2.12"); return { id: card.id, deckId: "greek-i", front: card.front, back: `${card.back_title}\n${card.back}`, reverseFront: letterCase ? `${card.back_title} — ${letterCase}` : card.back_title, reverseBack: `${card.front}\n${card.back}`, category: card.category, rank: index + 1, metadata: { backTitle: card.back_title, lesson: (card.category === "Accent marks" || card.category === "Accent rules") ? 2 : 1, studySource, sourceRef, ...(letterType ? {audioDisabled:true} : {}), ...(card.audio_disabled ? {audioDisabled:true, textRule:true} : {}) } }; }); return { id: "greek-i", slug: "greek", title: "Greek I — Lessons 1–2", eyebrow: "Alphabet · letter types · punctuation · breathings · accents", description: "Uppercase and lowercase letters, letter classifications, punctuation, breathings, and accent rules.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton, From Alpha to Omega, Lessons 1–2." } satisfies DeckDefinition; }); return greekPromise;
}

export function loadGreekLesson3VocabularyDeck() {
  greekLesson3VocabularyPromise ??= fetchText("data/greek-lesson3-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 3.24";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson3-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 3 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 3",
        notes: [card.part_of_speech, card.accent_note ? `Accent: ${card.accent_note}` : "", `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: card.lesson, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, accentNote: card.accent_note, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson3-vocab", slug: "greek", title: "Greek Lesson 3 Vocabulary", eyebrow: "Lesson 3 vocabulary", description: "Eleven vocabulary entries supplied for Lesson 3, tracked separately from grammar forms.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 3.24." } satisfies DeckDefinition;
  });
  return greekLesson3VocabularyPromise;
}

export function loadGreekLesson3GrammarDeck() {
  greekLesson3GrammarPromise ??= fetchText("data/greek-lesson3-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: row.cells.map(formatGreekLesson3ParadigmCell) }));
      const sourceRef = card.category === "Present Active Indicative" ? "Groton 3.20" : card.category === "Present Active Infinitive" ? "Groton 3.21" : "Groton 3.22";
      const chartKind = card.category.endsWith("Endings") ? "Ending chart" : "Whole-paradigm chart · model verb παιδεύω";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson3-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 3",
        notes: [chartKind, card.accent_note].filter(Boolean).join(" · "),
        metadata: {
          lesson: 3,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
          accentNote: card.accent_note,
          sourceRef: card.source_ref ?? sourceRef,
        },
      };
    });
    return { id: "alpha-omega-lesson3-grammar", slug: "greek", title: "Greek Lesson 3 Grammar", eyebrow: "Present active paradigms", description: "Six Lesson 3 grammar cards: three ending charts and three model-verb paradigms.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 3.20–3.22; model verb παιδεύω." } satisfies DeckDefinition;
  });
  return greekLesson3GrammarPromise;
}

export function loadGreekLesson4VocabularyDeck() {
  greekLesson4VocabularyPromise ??= fetchText("data/greek-lesson4-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 4.32";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson4-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 4 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 4",
        notes: [card.part_of_speech, card.accent_note ? `Accent: ${card.accent_note}` : "", `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: 4, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, accentNote: card.accent_note, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson4-vocab", slug: "greek", title: "Greek Lesson 4 Vocabulary", eyebrow: "Lesson 4 vocabulary", description: "Lesson 4 vocabulary from Groton §4.32.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 4.32." } satisfies DeckDefinition;
  });
  return greekLesson4VocabularyPromise;
}

export function loadGreekLesson4GrammarDeck() {
  greekLesson4GrammarPromise ??= fetchText("data/greek-lesson4-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
      const chartKind = card.category.endsWith("Endings") ? "Ending chart" : "Whole-paradigm chart";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson4-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 4",
        notes: [chartKind, card.accent_note].filter(Boolean).join(" · "),
        metadata: {
          lesson: 4,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
          accentNote: card.accent_note,
          sourceRef: card.source_ref ?? "Groton 4.29",
        },
      };
    });
    return { id: "alpha-omega-lesson4-grammar", slug: "greek", title: "Greek Lesson 4 Grammar", eyebrow: "First-declension feminine nouns · definite article", description: "Eight Lesson 4 grammar cards: two first-declension ending charts, four model-noun paradigms, and two feminine definite-article cards.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 4.29–4.30." } satisfies DeckDefinition;
  });
  return greekLesson4GrammarPromise;
}

export function loadGreekLesson5VocabularyDeck() {
  greekLesson5VocabularyPromise ??= fetchText("data/greek-lesson5-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 5.36";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson5-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 5 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 5",
        notes: [card.part_of_speech, `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: 5, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson5-vocab", slug: "greek", title: "Greek Lesson 5 Vocabulary", eyebrow: "Lesson 5 vocabulary", description: "Ten vocabulary entries from Groton §5.36.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 5.36." } satisfies DeckDefinition;
  });
  return greekLesson5VocabularyPromise;
}

export function loadGreekLesson5GrammarDeck() {
  greekLesson5GrammarPromise ??= fetchText("data/greek-lesson5-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
      const chartKind = card.category.includes("Endings") ? "Ending chart" : "Whole-paradigm chart";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson5-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 5",
        notes: chartKind,
        metadata: {
          lesson: 5,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
          sourceRef: card.source_ref ?? "Groton 5.34",
        },
      };
    });
    return { id: "alpha-omega-lesson5-grammar", slug: "greek", title: "Greek Lesson 5 Grammar", eyebrow: "First-declension feminine nouns · short-alpha subcategories", description: "Four Lesson 5 grammar cards: two short-alpha ending charts and the μοῖρα and θάλαττα paradigms.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 5.34." } satisfies DeckDefinition;
  });
  return greekLesson5GrammarPromise;
}


export function loadGreekLesson6VocabularyDeck() {
  greekLesson6VocabularyPromise ??= fetchText("data/greek-lesson6-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 6.40";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson6-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 6 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 6",
        notes: [card.part_of_speech, `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: 6, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson6-vocab", slug: "greek", title: "Greek Lesson 6 Vocabulary", eyebrow: "Lesson 6 vocabulary", description: "Eleven vocabulary entries from Groton §6.40, including second principal parts for verbs.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 6.40." } satisfies DeckDefinition;
  });
  return greekLesson6VocabularyPromise;
}

/** Group the existing Groton §38 reference chart by the right-hand result. */
export function lesson6LetterChangeCards(source: GreekGrammarSourceCard[]): StudyCard[] {
  const chart = source.find(card => card.id === "lesson6-chart-letter-changes");
  if (!chart) return [];
  const groups = new Map<string, string[]>();
  for (const row of chart.rows) {
    const [letters, suffix, result] = row.cells;
    if (!letters || !suffix || !result) continue;
    const answers = groups.get(result) ?? [];
    const label = row.label.toLowerCase();
    const stemGroup = letters.includes(",") ? `(${letters})` : letters;
    // Groton §38, p. 32 gives the intermediate combinations explicitly.
    const explanation = label === "πτ" ? " = πτσ (τ drops out); π + σ" : label === "dental" ? " = σσ (one σ drops out)" : "";
    const heading = ["labial", "palatal", "dental"].includes(label) ? `a ${label}` : label;
    answers.push(`Stem ending in ${heading}\n${stemGroup} ${suffix}${explanation}`);
    groups.set(result, answers);
  }
  return [...groups].map(([result, answers], index) => ({
    id: `lesson6-letter-change-${({"ψ":"psi","ξ":"xi","σ":"sigma"} as Record<string,string>)[result] ?? result}`,
    deckId: "alpha-omega-lesson6-grammar",
    front: result,
    back: [...new Set(answers)].join("\n\n"),
    category: "Letter Change Results",
    rank: source.length + index + 1,
    source: "From Alpha to Omega, Lesson 6",
    metadata: { lesson: 6, studySource: "letter-change-rule", grammarGroup: "Letter Change Results", sourceRef: chart.source_ref ?? "Groton 6.38, p. 32", audioDisabled: true },
  }));
}

export function loadGreekLesson6GrammarDeck() {
  greekLesson6GrammarPromise ??= fetchText("data/greek-lesson6-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
      const isLetterChanges = card.category === "Letter Changes";
      const chartKind = isLetterChanges ? "Reference chart" : card.category.includes("Endings") ? "Ending chart" : "Whole-paradigm chart · model verb παιδεύω";
      const rowHeaderLabel = isLetterChanges ? "Type" : card.columns.length === 1 ? "Form" : "Person";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson6-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 6",
        notes: [chartKind, card.accent_note].filter(Boolean).join(" · "),
        metadata: {
          lesson: 6,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          rowHeaderLabel,
          pronunciationText: isLetterChanges ? undefined : greekLesson3ParadigmSpeechText(chartRows),
          accentNote: card.accent_note,
          sourceRef: card.source_ref ?? "Groton 6.38–6.39",
        },
      };
    });
    cards.push(...lesson6LetterChangeCards(source));
    return { id: "alpha-omega-lesson6-grammar", slug: "greek", title: "Greek Lesson 6 Grammar", eyebrow: "Future active · second principal parts · euphonic changes", description: "Future active indicative and infinitive endings/paradigms, the p. 32 reference chart, and three result-to-source Letter Changes cards.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 6.38–6.39 and p. 32." } satisfies DeckDefinition;
  });
  return greekLesson6GrammarPromise;
}

export function loadGreekLesson7VocabularyDeck() {
  greekLesson7VocabularyPromise ??= fetchText("data/greek-lesson7-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 7.47";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson7-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 7 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 7",
        notes: [card.part_of_speech, `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: 7, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson7-vocab", slug: "greek", title: "Greek Lesson 7 Vocabulary", eyebrow: "Lesson 7 vocabulary", description: "Twelve vocabulary entries from Groton §7.47.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 7.47." } satisfies DeckDefinition;
  });
  return greekLesson7VocabularyPromise;
}

export function loadGreekLesson7GrammarDeck() {
  greekLesson7GrammarPromise ??= fetchText("data/greek-lesson7-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
      const chartKind = card.category.includes("Endings") ? "Ending chart" : "Whole-paradigm chart";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson7-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 7",
        notes: [chartKind, card.accent_note].filter(Boolean).join(" · "),
        metadata: {
          lesson: 7,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          rowHeaderLabel: "Case",
          pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
          accentNote: card.accent_note,
          sourceRef: card.source_ref ?? "Groton 7.43–7.44",
        },
      };
    });
    return { id: "alpha-omega-lesson7-grammar", slug: "greek", title: "Greek Lesson 7 Grammar", eyebrow: "Second-declension masculine nouns · definite article", description: "Five Lesson 7 grammar cards: second-declension endings, two model-noun paradigms, and masculine definite-article singular/plural.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 7.43–7.44." } satisfies DeckDefinition;
  });
  return greekLesson7GrammarPromise;
}

export function loadGreekLesson8VocabularyDeck() {
  greekLesson8VocabularyPromise ??= fetchText("data/greek-lesson8-vocab.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekVocabularySourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const pronunciation = classicalGreekPronunciation(card.greek);
      const sourceRef = card.source_ref ?? "Groton 8.56";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson8-vocab",
        front: card.greek,
        back: card.meaning,
        reverseFront: card.meaning,
        reverseBack: card.greek,
        category: "Lesson 8 Vocabulary",
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 8",
        notes: [card.part_of_speech, `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
        metadata: { lesson: 8, studySource: "vocabulary", partOfSpeech: card.part_of_speech, pronunciation, thirdPrincipalPart: card.third_principal_part, fourthPrincipalPart: card.fourth_principal_part, sourceRef },
      };
    });
    return { id: "alpha-omega-lesson8-vocab", slug: "greek", title: "Greek Lesson 8 Vocabulary", eyebrow: "Lesson 8 vocabulary", description: "Eleven vocabulary entries from Groton §8.56.", language: "greek", cards, supportsReverse: true, sourceNote: "Groton 8.56." } satisfies DeckDefinition;
  });
  return greekLesson8VocabularyPromise;
}

export function loadGreekLesson8GrammarDeck() {
  greekLesson8GrammarPromise ??= fetchText("data/greek-lesson8-grammar.json", "no-store").then((text) => {
    const source = JSON.parse(text) as GreekGrammarSourceCard[];
    const cards: StudyCard[] = source.map((card, index) => {
      const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
      const chartKind = card.category.includes("Definite Article") ? "Definite-article chart" : "Ending chart";
      return {
        id: card.id,
        deckId: "alpha-omega-lesson8-grammar",
        front: card.prompt,
        back: card.category,
        category: card.category,
        rank: index + 1,
        source: "From Alpha to Omega, Lesson 8",
        notes: [chartKind, card.accent_note].filter(Boolean).join(" · "),
        metadata: {
          lesson: 8,
          studySource: "grammar-chart",
          grammarGroup: card.category,
          chartColumns: card.columns,
          chartRows,
          rowHeaderLabel: "Case",
          pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
          accentNote: card.accent_note,
          sourceRef: card.source_ref ?? "Groton 8.49–8.52",
        },
      };
    });
    return { id: "alpha-omega-lesson8-grammar", slug: "greek", title: "Greek Lesson 8 Grammar", eyebrow: "Second-declension neuter nouns · definite article · first/second-declension adjectives", description: "Six Lesson 8 grammar cards: neuter noun endings, neuter definite article singular/plural, and adjective endings on separate masculine, feminine, and neuter cards.", language: "greek", cards, supportsReverse: false, sourceNote: "Groton 8.49–8.52." } satisfies DeckDefinition;
  });
  return greekLesson8GrammarPromise;
}

export function loadLatinDeck() {
  latinPromise ??= fetchText("data/dickinson-latin-core.csv").then((text) => { const source = latinRowsToCards(parseCsv(text)); const cards: StudyCard[] = source.map((card) => { const definition = card.definition || (card.headword.trim() === "fore" ? "to be; to be going to be (future infinitive of sum)" : "No English gloss is supplied in the source."); const displayPart = dickinsonDisplayPartOfSpeech(card.headword, card.partOfSpeech); const displayedHeadword = formatDickinsonLatinHeadword(card.headword, displayPart); return { id: card.id, deckId: "dickinson-latin-core", front: displayedHeadword, back: definition, reverseFront: definition, reverseBack: displayedHeadword, category: displayPart || "Vocabulary", rank: card.frequencyRank, source: "Dickinson College Commentaries Latin Core Vocabulary", notes: [displayPart, dickinsonNounGenderNote(card.headword, displayPart), dickinsonOtherGrammarNote(card.headword, displayPart), card.semanticGroup].filter(Boolean).join(" · "), metadata: { partOfSpeech: displayPart, sourcePartOfSpeech: card.partOfSpeech, semanticGroup: card.semanticGroup, frequencyRank: card.frequencyRank, deckPosition: card.deckPosition } }; }); return { id: "dickinson-latin-core", slug: "latin", title: "Dickinson Latin Core Vocabulary", eyebrow: "Frequency-ranked adaptive review", description: "Study any selected Dickinson entry immediately, with no staged unlocking or mastery gate.", language: "latin", cards, supportsReverse: true, sourceNote: `All ${cards.length} supplied Dickinson entries are included.` } satisfies DeckDefinition; }); return latinPromise;
}
