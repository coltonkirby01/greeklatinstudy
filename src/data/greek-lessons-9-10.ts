import type { DeckDefinition, StudyCard } from "../features/study/types";
import { classicalGreekPronunciation } from "../features/greek/greek-pronunciation";
import { greekLesson3ParadigmSpeechText } from "./builtin-decks";

type GrotonLesson = 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24;

type GreekVocabularySourceCard = {
  id: string;
  greek: string;
  meaning: string;
  part_of_speech: string;
  lesson: number;
  source_ref?: string;
  accent_note?: string;
  third_principal_part?: string;
  fourth_principal_part?: string;
  fifth_principal_part?: string;
};

type GreekContractionSourceCard = {
  id: string;
  result: string;
  combinations: string[];
  note?: string;
  source_ref: string;
};

type GreekTemporalAugmentSourceCard = {
  id: string;
  result: string;
  inputs: string[];
  note?: string;
  source_ref: string;
};

type GreekGrammarSourceCard = {
  id: string;
  category: string;
  prompt: string;
  columns: string[];
  rows: Array<{ label: string; cells: string[] }>;
  source_ref?: string;
  accent_note?: string;
  usage_note?: string;
};

const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
async function fetchText(path: string) {
  const response = await fetch(assetUrl(path), { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load ${path}.`);
  return response.text();
}

function vocabularySourceNote(lesson: GrotonLesson) {
  if (lesson === 9) return "Groton 9.63.";
  if (lesson === 10) return "Groton 10.69.";
  if (lesson === 11) return "Groton 11.77.";
  if (lesson === 12) return "Groton 12.81.";
  if (lesson === 13) return "Groton 13.85.";
  if (lesson === 14) return "Groton 14.89.";
  if (lesson === 15) return "Groton 15.95.";
  if (lesson === 16) return "Groton 16.100.";
  if (lesson === 17) return "Groton 17.106.";
  if (lesson === 18) return "Groton 18.112.";
  if (lesson === 19) return "Groton 19.118.";
  if (lesson === 20) return "Groton 20.124.";
  if (lesson === 23) return "Groton 23.143 (reconstructed; verify against print).";
  if (lesson === 24) return "Groton 24.152 (reconstructed; verify against print).";
  return lesson === 21 ? "Groton 21.130 (reconstructed; verify against print)." : "Groton 22.138 (reconstructed; verify against print).";
}

function vocabularyDeck(lesson: GrotonLesson, source: GreekVocabularySourceCard[]): DeckDefinition {
  const id = `alpha-omega-lesson${lesson}-vocab`;
  const cards: StudyCard[] = source.map((card, index) => {
    const pronunciation = classicalGreekPronunciation(card.greek);
    return {
      id: card.id,
      deckId: id,
      front: card.greek,
      back: card.meaning,
      reverseFront: card.meaning,
      reverseBack: card.greek,
      category: `Lesson ${lesson} Vocabulary`,
      rank: index + 1,
      source: `From Alpha to Omega, Lesson ${lesson}`,
      notes: [card.part_of_speech, card.accent_note ? `Accent: ${card.accent_note}` : "", `Pronunciation: ${pronunciation}`].filter(Boolean).join(" · "),
      metadata: {
        lesson,
        studySource: "vocabulary",
        partOfSpeech: card.part_of_speech,
        pronunciation,
        accentNote: card.accent_note,
        thirdPrincipalPart: card.third_principal_part,
        fourthPrincipalPart: card.fourth_principal_part,
        fifthPrincipalPart: card.fifth_principal_part,
        sourceRef: card.source_ref ?? `Groton Lesson ${lesson}`,
      },
    };
  });
  return {
    id,
    slug: "greek",
    title: `Greek Lesson ${lesson} Vocabulary`,
    eyebrow: `Lesson ${lesson} vocabulary`,
    description: `Lesson ${lesson} vocabulary from Groton, From Alpha to Omega.`,
    language: "greek",
    cards,
    supportsReverse: true,
    sourceNote: vocabularySourceNote(lesson),
  };
}

/**
 * Reverse of Groton §92: each DISTINCT resulting vowel/diphthong is a card,
 * with all of its source combinations on the answer face. These are not
 * vocabulary entries or lesson endings, so they use a separate study deck.
 */
function lesson15ContractionsDeck(source: GreekContractionSourceCard[]): DeckDefinition {
  const id = "alpha-omega-lesson15-contractions";
  const cards: StudyCard[] = source.map((entry, index) => ({
    id: entry.id,
    deckId: id,
    front: entry.result,
    back: entry.combinations.join("\n"),
    category: "Contractions Found in Contract Verbs",
    notes: entry.note,
    rank: index + 1,
    source: "From Alpha to Omega, Lesson 15",
    metadata: {
      lesson: 15,
      studySource: "contraction-rule",
      sourceRef: entry.source_ref,
      combinations: entry.combinations,
      audioDisabled: true, // Isolated contraction symbols are written rules, not spoken words.
    },
  }));
  return {
    id,
    slug: "greek",
    title: "Greek Lesson 15 Contractions",
    eyebrow: "Groton §92",
    description: "Each contracted result, followed by all source vowel combinations that produce it.",
    language: "greek",
    cards,
    supportsReverse: false,
    sourceNote: "Groton §92 — Contractions Found in Contract Verbs.",
  };
}

function grammarDeck(lesson: GrotonLesson, source: GreekGrammarSourceCard[]): DeckDefinition {
  const id = `alpha-omega-lesson${lesson}-grammar`;
  const cards: StudyCard[] = source.map((card, index) => {
    const chartRows = card.rows.map((row) => ({ ...row, cells: [...row.cells] }));
    const isEndingChart = lesson >= 17 || card.category.endsWith("Endings") || card.category.includes("Endings —");
    return {
      id: card.id,
      deckId: id,
      front: card.prompt,
      back: card.category,
      category: card.category,
      rank: index + 1,
      source: `From Alpha to Omega, Lesson ${lesson}`,
      notes: [lesson === 12 ? "Irregular-form chart" : lesson === 13 || lesson === 14 || lesson === 21 || lesson === 23 || (lesson === 19 && card.category.includes("Reflexive Pronoun")) ? "Pronoun-form chart" : isEndingChart ? "Ending chart" : "Whole-paradigm chart", card.accent_note].filter(Boolean).join(" · "),
      metadata: {
        lesson,
        studySource: "grammar-chart",
        grammarGroup: card.category,
        chartColumns: card.columns,
        chartRows,
        rowHeaderLabel: (lesson === 18 || lesson === 20 || lesson === 22 || (lesson === 19 && card.category.startsWith("Second Aorist"))) ? (card.columns.length === 1 ? "Form" : "Person") : lesson === 9 || lesson >= 13 ? "Case" : card.columns.length === 1 ? "Form" : "Person",
        pronunciationText: greekLesson3ParadigmSpeechText(chartRows),
        accentNote: card.accent_note,
        usageNote: card.usage_note,
        sourceRef: card.source_ref ?? `Groton Lesson ${lesson}`,
      },
    };
  });

  const lessonDetails = lesson === 9
    ? {
        eyebrow: "First-declension masculine nouns",
        description: "Three Lesson 9 grammar cards: first-declension masculine endings and the μαθητής / νεᾱνίᾱς model paradigms.",
        sourceNote: "Groton 9.58.",
      }
    : lesson === 10
      ? {
          eyebrow: "Imperfect active indicative",
          description: "Imperfect active indicative endings, the παιδεύω model paradigm, and seven temporal-augment rules from §67.",
          sourceNote: "Groton Lesson 10, pp. 57–59.",
        }
      : lesson === 11
        ? {
            eyebrow: "Middle/passive endings",
            description: "Six Lesson 11 ending charts covering present middle/passive, future middle, imperfect middle/passive, and present middle/passive imperative and infinitive forms.",
            sourceNote: "Groton Lesson 11, §§71–73, pp. 63–66.",
          }
        : lesson === 12
          ? {
              eyebrow: "εἰμί forms",
              description: "Six Lesson 12 morphology charts for the irregular verb εἰμί: present, future, imperfect, imperative, and infinitive forms.",
              sourceNote: "Groton Lesson 12, §79, pp. 71–72.",
            }
          : lesson === 13
            ? {
                eyebrow: "Demonstratives",
                description: "Six singular/plural form charts for ὅδε, οὗτος, and ἐκεῖνος.",
                sourceNote: "Groton Lesson 13, pp. 77–80.",
              }
            : lesson === 14
        ? {
            eyebrow: "Personal pronouns",
            description: "Three pronoun form charts: first person, second person, and combined singular/plural αὐτός.",
            sourceNote: "Groton Lesson 14, §§87–88, pp. 83–84.",
          }
      : lesson === 17
        ? {
            eyebrow: "Sigma-stem nouns and third-declension adjectives",
            description: "Four sigma-stem noun ending charts and four adjective ending charts with full cases, singular and plural.",
            sourceNote: "Groton Lesson 17, §§103 and 105, pp. 102–104.",
          }
      : lesson === 18
        ? {
            eyebrow: "First-aorist active and middle",
            description: "Six first-aorist ending charts: indicative, infinitive, imperative, each in active and middle voice.",
            sourceNote: "Groton Lesson 18, §109, pp. 108–110.",
          }
      : lesson === 19
        ? {
            eyebrow: "Second aorist and reflexive pronouns",
            description: "Six second-aorist active/middle ending charts plus six reflexive-pronoun form charts, split by person and by singular/plural, with cases and gender columns.",
            sourceNote: "Groton Lesson 19, §§115–116, pp. 116–119.",
          }
      : lesson === 20
        ? {
            eyebrow: "Perfect and pluperfect active",
            description: "Three ending charts: perfect active indicative, perfect active infinitive, and pluperfect active indicative.",
            sourceNote: "Groton Lesson 20, §122, p. 125, Summary of Perfect and Pluperfect Active Endings.",
          }
        : lesson === 21 ? { eyebrow: "Interrogative and indefinite pronouns", description: "Two comparative pronoun-form charts, singular and plural, each showing both pronouns.", sourceNote: "Groton Lesson 21, §§126–127." }
        : lesson === 22 ? { eyebrow: "Perfect and pluperfect middle/passive", description: "Three ending charts, with consonant-stem notes.", sourceNote: "Groton Lesson 22, §§132–135." }
        : lesson === 23 ? { eyebrow: "Relative pronouns and πᾶς", description: "Singular and plural forms of the relative pronoun and πᾶς.", sourceNote: "Groton Lesson 23, §§140–141." }
        : lesson === 24 ? { eyebrow: "Active participles", description: "Active participle ending charts and εἰμί forms, split by number.", sourceNote: "Groton Lesson 24, §§146–148." }
        : {
            eyebrow: "Third-declension endings",
            description: "Masculine/feminine and neuter third-declension endings, with singular and plural on each chart.",
            sourceNote: "Groton Lesson 16, §§97–99, pp. 95–97.",
          };

  return {
    id,
    slug: "greek",
    title: `Greek Lesson ${lesson} Grammar`,
    eyebrow: lessonDetails.eyebrow,
    description: lessonDetails.description,
    language: "greek",
    cards,
    supportsReverse: false,
    sourceNote: lessonDetails.sourceNote,
  };
}

let lesson9VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson9GrammarPromise: Promise<DeckDefinition> | null = null;
let lesson10VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson10GrammarPromise: Promise<DeckDefinition> | null = null;
let lesson11VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson11GrammarPromise: Promise<DeckDefinition> | null = null;
let lesson12VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson12GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson9VocabularyDeck() {
  lesson9VocabularyPromise ??= fetchText("data/greek-lesson9-vocab.json").then((text) => vocabularyDeck(9, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson9VocabularyPromise;
}

export function loadGreekLesson9GrammarDeck() {
  lesson9GrammarPromise ??= fetchText("data/greek-lesson9-grammar.json").then((text) => grammarDeck(9, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson9GrammarPromise;
}

export function loadGreekLesson10VocabularyDeck() {
  lesson10VocabularyPromise ??= fetchText("data/greek-lesson10-vocab.json").then((text) => vocabularyDeck(10, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson10VocabularyPromise;
}

export function loadGreekLesson10GrammarDeck() {
  lesson10GrammarPromise ??= Promise.all([
    fetchText("data/greek-lesson10-grammar.json"),
    fetchText("data/greek-lesson10-temporal-augments.json"),
  ]).then(([grammarText, augmentText]) => {
    const deck = grammarDeck(10, JSON.parse(grammarText) as GreekGrammarSourceCard[]);
    const augments: GreekTemporalAugmentSourceCard[] = JSON.parse(augmentText);
    const cards: StudyCard[] = augments.map((entry, index) => ({
      id: entry.id,
      deckId: deck.id,
      front: entry.result,
      back: entry.inputs.join("\n"),
      category: "Temporal Augments",
      notes: entry.note,
      rank: deck.cards.length + index + 1,
      source: "From Alpha to Omega, Lesson 10",
      metadata: {
        lesson: 10,
        studySource: "temporal-augment-rule",
        sourceRef: entry.source_ref,
        audioDisabled: true,
      },
    }));
    return { ...deck, cards: [...deck.cards, ...cards] };
  });
  return lesson10GrammarPromise;
}

export function loadGreekLesson11VocabularyDeck() {
  lesson11VocabularyPromise ??= fetchText("data/greek-lesson11-vocab.json").then((text) => vocabularyDeck(11, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson11VocabularyPromise;
}

export function loadGreekLesson11GrammarDeck() {
  lesson11GrammarPromise ??= fetchText("data/greek-lesson11-grammar.json").then((text) => grammarDeck(11, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson11GrammarPromise;
}

export function loadGreekLesson12VocabularyDeck() {
  lesson12VocabularyPromise ??= fetchText("data/greek-lesson12-vocab.json").then((text) => vocabularyDeck(12, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson12VocabularyPromise;
}

export function loadGreekLesson12GrammarDeck() {
  lesson12GrammarPromise ??= fetchText("data/greek-lesson12-grammar.json").then((text) => grammarDeck(12, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson12GrammarPromise;
}

let lesson13VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson13GrammarPromise: Promise<DeckDefinition> | null = null;
let lesson14VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson14GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson13VocabularyDeck() {
  lesson13VocabularyPromise ??= fetchText("data/greek-lesson13-vocab.json").then(text => vocabularyDeck(13, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson13VocabularyPromise;
}
export function loadGreekLesson13GrammarDeck() {
  lesson13GrammarPromise ??= fetchText("data/greek-lesson13-grammar.json").then(text => grammarDeck(13, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson13GrammarPromise;
}
export function loadGreekLesson14VocabularyDeck() {
  lesson14VocabularyPromise ??= fetchText("data/greek-lesson14-vocab.json").then(text => vocabularyDeck(14, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson14VocabularyPromise;
}
export function loadGreekLesson14GrammarDeck() {
  lesson14GrammarPromise ??= fetchText("data/greek-lesson14-grammar.json").then(text => grammarDeck(14, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson14GrammarPromise;
}

let lesson15VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson15ContractionsPromise: Promise<DeckDefinition> | null = null;
let lesson16VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson16GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson15VocabularyDeck() {
  lesson15VocabularyPromise ??= fetchText("data/greek-lesson15-vocab.json").then(text => vocabularyDeck(15, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson15VocabularyPromise;
}
export function loadGreekLesson15ContractionsDeck() {
  lesson15ContractionsPromise ??= fetchText("data/greek-lesson15-contractions.json").then(text => lesson15ContractionsDeck(JSON.parse(text) as GreekContractionSourceCard[]));
  return lesson15ContractionsPromise;
}
export function loadGreekLesson16VocabularyDeck() {
  lesson16VocabularyPromise ??= fetchText("data/greek-lesson16-vocab.json").then(text => vocabularyDeck(16, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson16VocabularyPromise;
}
export function loadGreekLesson16GrammarDeck() {
  lesson16GrammarPromise ??= fetchText("data/greek-lesson16-grammar.json").then(text => grammarDeck(16, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson16GrammarPromise;
}

let lesson17VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson17GrammarPromise: Promise<DeckDefinition> | null = null;
let lesson18VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson18GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson17VocabularyDeck() {
  lesson17VocabularyPromise ??= fetchText("data/greek-lesson17-vocab.json").then(text => vocabularyDeck(17, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson17VocabularyPromise;
}
export function loadGreekLesson17GrammarDeck() {
  lesson17GrammarPromise ??= fetchText("data/greek-lesson17-grammar.json").then(text => grammarDeck(17, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson17GrammarPromise;
}
export function loadGreekLesson18VocabularyDeck() {
  lesson18VocabularyPromise ??= fetchText("data/greek-lesson18-vocab.json").then(text => vocabularyDeck(18, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson18VocabularyPromise;
}
export function loadGreekLesson18GrammarDeck() {
  lesson18GrammarPromise ??= fetchText("data/greek-lesson18-grammar.json").then(text => grammarDeck(18, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson18GrammarPromise;
}

let lesson19VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson19GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson19VocabularyDeck() {
  lesson19VocabularyPromise ??= fetchText("data/greek-lesson19-vocab.json").then(text => vocabularyDeck(19, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson19VocabularyPromise;
}
export function loadGreekLesson19GrammarDeck() {
  lesson19GrammarPromise ??= fetchText("data/greek-lesson19-grammar.json").then(text => grammarDeck(19, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson19GrammarPromise;
}

let lesson20VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson20GrammarPromise: Promise<DeckDefinition> | null = null;

export function loadGreekLesson20VocabularyDeck() {
  lesson20VocabularyPromise ??= fetchText("data/greek-lesson20-vocab.json").then(text => vocabularyDeck(20, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson20VocabularyPromise;
}
export function loadGreekLesson20GrammarDeck() {
  lesson20GrammarPromise ??= fetchText("data/greek-lesson20-grammar.json").then(text => grammarDeck(20, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson20GrammarPromise;
}

let lesson21VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson21GrammarPromise: Promise<DeckDefinition> | null = null;
export function loadGreekLesson21VocabularyDeck() {
  lesson21VocabularyPromise ??= fetchText("data/greek-lesson21-vocab.json").then(text => vocabularyDeck(21, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson21VocabularyPromise;
}
export function loadGreekLesson21GrammarDeck() {
  lesson21GrammarPromise ??= fetchText("data/greek-lesson21-grammar.json").then(text => grammarDeck(21, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson21GrammarPromise;
}

let lesson22VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson22GrammarPromise: Promise<DeckDefinition> | null = null;
export function loadGreekLesson22VocabularyDeck() {
  lesson22VocabularyPromise ??= fetchText("data/greek-lesson22-vocab.json").then(text => vocabularyDeck(22, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson22VocabularyPromise;
}
export function loadGreekLesson22GrammarDeck() {
  lesson22GrammarPromise ??= fetchText("data/greek-lesson22-grammar.json").then(text => grammarDeck(22, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson22GrammarPromise;
}

let lesson23VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson23GrammarPromise: Promise<DeckDefinition> | null = null;
export function loadGreekLesson23VocabularyDeck() {
  lesson23VocabularyPromise ??= fetchText("data/greek-lesson23-vocab.json").then(text => vocabularyDeck(23, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson23VocabularyPromise;
}
export function loadGreekLesson23GrammarDeck() {
  lesson23GrammarPromise ??= fetchText("data/greek-lesson23-grammar.json").then(text => grammarDeck(23, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson23GrammarPromise;
}

let lesson24VocabularyPromise: Promise<DeckDefinition> | null = null;
let lesson24GrammarPromise: Promise<DeckDefinition> | null = null;
export function loadGreekLesson24VocabularyDeck() {
  lesson24VocabularyPromise ??= fetchText("data/greek-lesson24-vocab.json").then(text => vocabularyDeck(24, JSON.parse(text) as GreekVocabularySourceCard[]));
  return lesson24VocabularyPromise;
}
export function loadGreekLesson24GrammarDeck() {
  lesson24GrammarPromise ??= fetchText("data/greek-lesson24-grammar.json").then(text => grammarDeck(24, JSON.parse(text) as GreekGrammarSourceCard[]));
  return lesson24GrammarPromise;
}
