import { BUILTIN_STUDY_DECKS, type BuiltinDeckRegistration } from "../study/builtin-study-catalog";
import type { DeckDefinition, StudyCard } from "../study/types";
import { lesson20Vocabulary, lesson20Perfects, lesson20NounForms } from "./groton-lesson20";

export type TranslationHelperLanguage = "greek" | "latin";

export type WhitakerMetadata = {
  partOfSpeech?: string;
  dictionaryDetails?: string;
  code?: string;
  age?: string;
  area?: string;
  geography?: string;
  frequency?: string;
  dictionarySource?: string;
  rawEntry?: string;
  rawAnalyses?: string[];
};

export type DictionaryMatch = {
  headword: string;
  definition: string;
  source: string;
  sourceRef?: string;
  externalUrl?: string;
  morphology?: string[];
  whitaker?: WhitakerMetadata;
  greek?: { partOfSpeech?: string; gender?: string; conjugation?: string };
};

const ignoredHeadwordTokens = new Set([
  "m", "f", "n", "nt", "sg", "pl", "adj", "adv", "prep", "pron", "conj", "interj", "v", "tr", "intr",
]);

const grotonDeckPattern = /^alpha-omega-lesson(\d+)-(vocab|grammar)$/u;
const greekTokenPattern = /[\p{Script=Greek}\p{M}]+/gu;

export function normalizeDictionaryKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLocaleLowerCase()
    .replace(/ς/g, "σ")
    .replace(/[‐‑‒–—-]/g, "")
    .replace(/[^\p{L}]/gu, "");
}

export function tokenizeTranslationText(text: string) {
  return text.split(/([\p{L}\p{M}]+(?:[’'][\p{L}\p{M}]+)*)/gu).filter((part) => part.length > 0);
}

function greekTokens(value: string) {
  return value.match(greekTokenPattern) ?? [];
}

function headwordForms(headword: string) {
  return headword
    .split(",")
    .map((part) => greekTokens(part)[0] ?? "")
    .filter(Boolean);
}

function lexicalAliases(headword: string) {
  const aliases = new Set<string>();
  const whole = normalizeDictionaryKey(headword);
  if (whole) aliases.add(whole);

  const tokens = headword.match(/[\p{L}\p{M}]+/gu) ?? [];
  for (const token of tokens) {
    const normalized = normalizeDictionaryKey(token);
    if (!normalized || ignoredHeadwordTokens.has(normalized)) continue;
    aliases.add(normalized);
  }
  return [...aliases];
}

function sourceRef(card: StudyCard) {
  return typeof card.metadata?.sourceRef === "string" ? card.metadata.sourceRef : undefined;
}

function sourceName(card: StudyCard, fallback: string) {
  return card.source || fallback;
}

function partOfSpeech(card: StudyCard) {
  return typeof card.metadata?.partOfSpeech === "string" ? card.metadata.partOfSpeech.toLocaleLowerCase() : "";
}

function vocabularyMatch(card: StudyCard, fallbackSource: string): DictionaryMatch {
  const pos = partOfSpeech(card);
  const segments = card.front.split(",").map(segment => segment.trim().normalize("NFC"));
  const articleGenders = segments.slice(1).flatMap(segment => segment === "ὁ" ? ["masculine"] : segment === "ἡ" ? ["feminine"] : segment === "τό" ? ["neuter"] : []);
  const lemma = normalizeDictionaryKey(headwordForms(card.front)[0] ?? "");
  // Greek uses thematic/athematic (ω/μι) conjugations, not numbered Latin classes.
  // Only classify vocabulary explicitly labelled a verb.
  const conjugation = pos.includes("verb") && !pos.includes("adverb")
    ? lemma === "ειμι" ? "μι-verb (irregular)"
      : lemma.endsWith("μι") ? "μι-verb (athematic)"
      : /[αεο]ω$/u.test(lemma) ? `${lemma.at(-2)}-contract ω-verb`
      : lemma.endsWith("ω") || lemma.endsWith("ομαι") ? "ω-verb (thematic)" : undefined
    : undefined;
  return {
    headword: card.front,
    definition: card.back,
    source: sourceName(card, fallbackSource),
    sourceRef: sourceRef(card),
    greek: { ...(pos ? {partOfSpeech: pos} : {}), ...(pos.includes("noun") && articleGenders.length ? {gender: [...new Set(articleGenders)].join("/")} : {}), ...(conjugation ? {conjugation} : {}) },
  };
}

function addMatch(index: Map<string, DictionaryMatch[]>, alias: string, match: DictionaryMatch, prepend = false) {
  const key = normalizeDictionaryKey(alias);
  if (!key) return;
  const existing = index.get(key) ?? [];
  if (existing.some((item) => item.headword === match.headword && item.definition === match.definition && item.source === match.source && item.sourceRef === match.sourceRef && item.morphology?.join("|") === match.morphology?.join("|"))) return;
  if (prepend) existing.unshift(match);
  else existing.push(match);
  index.set(key, existing);
}

function addElisionAlias(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch) {
  const pos = partOfSpeech(card);
  if (!/(particle|conjunction|preposition|adverb)/u.test(pos)) return;
  const lemma = headwordForms(card.front)[0];
  const key = lemma ? normalizeDictionaryKey(lemma) : "";
  if (!key || !/[αεηιουω]$/u.test(key)) return;
  const elided = key.slice(0, -1);
  if (elided) addMatch(index, elided, match);
}

function addVocabularyDeck(index: Map<string, DictionaryMatch[]>, deck: DeckDefinition, fallbackSource: string) {
  for (const card of deck.cards) {
    if (!card.front || !card.back) continue;
    const match = vocabularyMatch(card, fallbackSource);
    for (const alias of lexicalAliases(card.front)) addMatch(index, alias, match);
    addElisionAlias(index, card, match);
  }
}

type ChartRow = { label: string; cells: string[] };

function chartRows(card: StudyCard): ChartRow[] {
  const rows = card.metadata?.chartRows;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const candidate = row as { label?: unknown; cells?: unknown };
    if (typeof candidate.label !== "string" || !Array.isArray(candidate.cells) || candidate.cells.some((cell) => typeof cell !== "string")) return [];
    return [{ label: candidate.label, cells: candidate.cells as string[] }];
  });
}

function chartColumns(card: StudyCard) {
  const columns = card.metadata?.chartColumns;
  return Array.isArray(columns) && columns.every((column) => typeof column === "string") ? columns as string[] : [];
}

function grammarLemma(card: StudyCard) {
  return greekTokens(card.front)[0] ?? null;
}

function grammarGroup(card: StudyCard) {
  return typeof card.metadata?.grammarGroup === "string" ? card.metadata.grammarGroup : card.category || card.back;
}

function expandOptionalForm(form: string) {
  const optionalEnding = form.match(/^([\p{L}\p{M}]+)\(([\p{L}\p{M}]+)\)$/u);
  if (!optionalEnding) return [form];
  return [optionalEnding[1], `${optionalEnding[1]}${optionalEnding[2]}`];
}

function expandKnownForms(cell: string) {
  return cell.split(/\s*\/\s*/u).flatMap((rawForm) => {
    const form = rawForm.trim();
    if (!form || /^[‐‑‒–—-]/u.test(form)) return [];
    return expandOptionalForm(form);
  });
}

function endingVariants(cell: string) {
  return cell.split(/\s*\/\s*/u).flatMap((rawEnding) => {
    const ending = rawEnding.trim().replace(/^[‐‑‒–—-]\s*/u, "");
    if (!ending) return [];
    return expandOptionalForm(ending).map(normalizeDictionaryKey).filter(Boolean);
  });
}

function rowNamed(card: StudyCard, name: string) {
  return chartRows(card).find((row) => row.label.toLocaleLowerCase().startsWith(name.toLocaleLowerCase())) ?? null;
}

function columnIndexes(card: StudyCard, type: "singular" | "plural") {
  return chartColumns(card)
    .map((column, index) => column.toLocaleLowerCase().includes(type) ? index : -1)
    .filter((index) => index >= 0);
}

function morphologyLabel(card: StudyCard, row: ChartRow, columnIndex: number) {
  const column = chartColumns(card)[columnIndex];
  return [grammarGroup(card), row.label, column].filter(Boolean).join(" · ");
}

function combinedSourceRef(lexical: DictionaryMatch, grammarCard: StudyCard) {
  const grammarRef = sourceRef(grammarCard);
  if (!grammarRef) return lexical.sourceRef;
  if (!lexical.sourceRef || lexical.sourceRef === grammarRef) return grammarRef;
  return `${lexical.sourceRef}; form: ${grammarRef}`;
}

function addStemmedChartForms(index: Map<string, DictionaryMatch[]>, stem: string, match: DictionaryMatch, grammarCard: StudyCard, columns: number[]) {
  for (const row of chartRows(grammarCard)) {
    for (const columnIndex of columns) {
      const cell = row.cells[columnIndex];
      if (!cell) continue;
      for (const ending of endingVariants(cell)) {
        addMatch(index, `${stem}${ending}`, {
          ...match,
          sourceRef: combinedSourceRef(match, grammarCard),
          morphology: [morphologyLabel(grammarCard, row, columnIndex)],
        });
      }
    }
  }
}

function nounChartMatch(card: StudyCard, grammarCard: StudyCard) {
  const group = grammarGroup(grammarCard);
  if (!group.includes("Declension") || !group.includes("Endings") || group.includes("Adjective") || group.startsWith("Third Declension")) return null;

  const forms = headwordForms(card.front);
  const lemma = forms[0] ? normalizeDictionaryKey(forms[0]) : "";
  const genitive = forms[1] ? normalizeDictionaryKey(forms[1]) : "";
  if (!lemma || !genitive) return null;

  const nominativeRow = rowNamed(grammarCard, "Nominative");
  const genitiveRow = rowNamed(grammarCard, "Genitive");
  if (!nominativeRow || !genitiveRow) return null;

  for (const singularColumn of columnIndexes(grammarCard, "singular")) {
    const nominatives = endingVariants(nominativeRow.cells[singularColumn] ?? "");
    const genitives = endingVariants(genitiveRow.cells[singularColumn] ?? "");
    for (const nominative of nominatives) {
      if (!nominative || !lemma.endsWith(nominative)) continue;
      for (const genitiveEnding of genitives) {
        if (!genitiveEnding || !genitive.endsWith(genitiveEnding)) continue;
        return { stem: lemma.slice(0, -nominative.length), singularColumn };
      }
    }
  }
  return null;
}

function addNounInflections(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch, grammarCards: StudyCard[]) {
  for (const grammarCard of grammarCards) {
    const resolved = nounChartMatch(card, grammarCard);
    if (!resolved) continue;
    addStemmedChartForms(index, resolved.stem, match, grammarCard, [resolved.singularColumn, ...columnIndexes(grammarCard, "plural")]);
    return;
  }
}

function adjectiveGender(group: string) {
  if (group.includes("Masculine")) return "masculine" as const;
  if (group.includes("Feminine")) return "feminine" as const;
  if (group.includes("Neuter")) return "neuter" as const;
  return null;
}

function adjectiveSingularColumn(grammarCard: StudyCard, descriptor: string) {
  const nominativeRow = rowNamed(grammarCard, "Nominative");
  if (!nominativeRow) return null;
  for (const singularColumn of columnIndexes(grammarCard, "singular")) {
    for (const ending of endingVariants(nominativeRow.cells[singularColumn] ?? "")) {
      if (ending && descriptor.endsWith(ending)) return { singularColumn, ending };
    }
  }
  return null;
}

function addAdjectiveInflections(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch, grammarCards: StudyCard[]) {
  const forms = headwordForms(card.front);
  const masculine = forms[0] ? normalizeDictionaryKey(forms[0]) : "";
  const feminine = forms[1] ? normalizeDictionaryKey(forms[1]) : "";
  const neuter = forms[2] ? normalizeDictionaryKey(forms[2]) : "";
  if (!masculine || !feminine || !neuter) return;

  const adjectiveCharts = grammarCards.filter((grammarCard) => {
    const group = grammarGroup(grammarCard);
    return group.includes("Adjective Endings") && adjectiveGender(group);
  });
  const masculineChart = adjectiveCharts.find((grammarCard) => adjectiveGender(grammarGroup(grammarCard)) === "masculine");
  if (!masculineChart) return;
  const masculineVariant = adjectiveSingularColumn(masculineChart, masculine);
  if (!masculineVariant) return;
  const stem = masculine.slice(0, -masculineVariant.ending.length);

  const seen = new Set<string>();
  for (const grammarCard of adjectiveCharts) {
    const gender = adjectiveGender(grammarGroup(grammarCard));
    if (!gender || seen.has(gender)) continue;
    const descriptor = gender === "masculine" ? masculine : gender === "feminine" ? feminine : neuter;
    const variant = adjectiveSingularColumn(grammarCard, descriptor);
    if (!variant) continue;
    addStemmedChartForms(index, stem, match, grammarCard, [variant.singularColumn, ...columnIndexes(grammarCard, "plural")]);
    seen.add(gender);
  }
}

function thematicStem(form: string | undefined) {
  if (!form) return null;
  const key = normalizeDictionaryKey(form);
  if (key.endsWith("ομαι")) return key.slice(0, -4);
  if (key.endsWith("ω")) return key.slice(0, -1);
  return null;
}

function augmentedStem(stem: string | null) {
  if (!stem) return null;
  if (/^[αεηιουω]/u.test(stem)) return null;
  return `ε${stem}`;
}

function verbEndingChart(card: StudyCard) {
  const group = grammarGroup(card);
  return group.includes("Endings") && /(Indicative|Infinitive|Imperative)/u.test(group) && /(Present|Future|Imperfect)/u.test(group);
}

function addVerbInflections(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch, grammarCards: StudyCard[]) {
  const forms = headwordForms(card.front);
  const presentStem = thematicStem(forms[0]);
  const futureStem = thematicStem(forms[1]);
  if (!presentStem && !futureStem) return;

  for (const grammarCard of grammarCards) {
    if (!verbEndingChart(grammarCard)) continue;
    const group = grammarGroup(grammarCard);
    const isFuture = group.includes("Future");
    const isImperfect = group.includes("Imperfect");
    const base = isFuture ? futureStem : isImperfect ? augmentedStem(presentStem) : presentStem;
    if (!base) continue;

    for (const row of chartRows(grammarCard)) {
      row.cells.forEach((cell, columnIndex) => {
        for (const rawEnding of endingVariants(cell)) {
          let ending = rawEnding;
          if (isFuture && /[σξψ]$/u.test(base) && ending.startsWith("σ")) ending = ending.slice(1);
          addMatch(index, `${base}${ending}`, {
            ...match,
            sourceRef: combinedSourceRef(match, grammarCard),
            morphology: [morphologyLabel(grammarCard, row, columnIndex)],
          });
        }
      });
    }
  }
}

/**
 * Aorists have their own principal part and cannot be derived from the
 * present/future stems used by the earlier productive-form builder.
 */
function aoristPrincipalParts(card: StudyCard): string[] {
  const supplied = typeof card.metadata?.thirdPrincipalPart === "string"
    ? card.metadata.thirdPrincipalPart
    : card.front.split(",").slice(2).join(",");
  return supplied ? (supplied.match(greekTokenPattern) ?? []) : [];
}

/** An explanation such as -ου (-εσο) is a variant, not *-ουεσο*. */
function aoristEndingVariants(cell: string): string[] {
  return endingVariants(cell.replace(/\s+\((-[\p{Script=Greek}\p{M}]+)\)/gu, " / $1"));
}

function unaugmentedAoristStem(card: StudyCard, principalPart: string, augmented: string): string {
  const special: Record<string, string> = {
    "lesson6-v3": "σχ",       // ἔσχον → σχεῖν (initial ε is the augment)
    "lesson8-v1": "ευρ",      // εὗρον → εὑρεῖν
    "lesson10-v1": "ειπ",    // εἶπον → εἰπεῖν
    "lesson14-v2": "ενεγκ", // ἤνεγκον → ἐνεγκεῖν
  };
  if (special[card.id] && /ον$/u.test(normalizeDictionaryKey(principalPart))) return special[card.id];
  const lemma = normalizeDictionaryKey(headwordForms(card.front)[0] ?? "");
  if (augmented.startsWith("ε") && !lemma.startsWith("ε")) return augmented.slice(1);
  if (augmented.startsWith("η") && /^[αε]/u.test(lemma)) return lemma[0] + augmented.slice(1);
  return augmented;
}

/** Generates keys only when a third principal part is explicitly supplied. */
function addAoristInflections(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch, grammarCards: StudyCard[]) {
  for (const principalPart of aoristPrincipalParts(card)) {
    const aorist = normalizeDictionaryKey(principalPart);
    const isSecond = aorist.endsWith("ον");
    if (!isSecond && !aorist.endsWith("α")) continue;
    const hasSeparateSigma = !isSecond && aorist.endsWith("σα");
    const augmentedBase = isSecond ? aorist.slice(0, -2)
      : hasSeparateSigma ? aorist.slice(0, -2) : aorist.slice(0, -1);
    if (!augmentedBase) continue;
    const plainBase = unaugmentedAoristStem(card, principalPart, augmentedBase);

    for (const chart of grammarCards) {
      const group = grammarGroup(chart);
      if (!group.startsWith(isSecond ? "Second Aorist " : "First Aorist ") || !group.includes("Endings")) continue;
      // Avoid guessing middle forms of unsigmatic first aorists.
      if (!isSecond && !hasSeparateSigma && !/[ξψ]α$/u.test(aorist) && group.includes("Middle")) continue;
      const base = group.includes("Indicative") ? augmentedBase : plainBase;
      for (const row of chartRows(chart)) {
        row.cells.forEach((cell, columnIndex) => {
          for (let ending of aoristEndingVariants(cell)) {
            // -ψα/-ξα and unsigmatic -α already have no separate σ.
            if (!isSecond && !hasSeparateSigma && ending.startsWith("σ")) ending = ending.slice(1);
            if (!ending) continue;
            addMatch(index, base + ending, {
              ...match,
              sourceRef: combinedSourceRef(match, chart),
              morphology: [morphologyLabel(chart, row, columnIndex)],
            });
          }
        });
      }
    }
  }
}

/**
 * Some Groton vocabulary glosses explicitly introduce compound verbs, e.g.
 * ἐπιπλήττω "rebuke" in Lesson 14's πλήττω entry. Index the source-attested
 * lemma and generate only its regular present/imperfect forms from Groton's
 * existing ending tables, without guessing unlisted principal parts.
 */
function addGrotonGlossedVerbCompounds(index: Map<string, DictionaryMatch[]>, card: StudyCard, grammarCards: StudyCard[]) {
  const compound = card.back.match(/([\p{Script=Greek}\p{M}]+)\s*\(\+\s*dative\)\s*means\s*rebuke/u)?.[1];
  if (!compound) return;
  const match: DictionaryMatch = {
    ...vocabularyMatch(card, "Groton, From Alpha to Omega"),
    headword: compound,
    definition: "rebuke (+ dative)",
  };
  addMatch(index, compound, match);
  addVerbInflections(index, { ...card, front: compound }, match, grammarCards);
}


// Third-declension consonant stems are not formed by simply appending endings
// to the nominative (e.g. ὄνομα has genitive ὀνόματος). Keep the source-
 // attested Lesson 16 paradigms separate from the 1st/2nd declension builder.
// Each row lists singular then plural; each half has Nom., Gen., Dat., Acc., Voc.
const lesson16NounParadigms: Record<string, string[]> = {
  "lesson16-v2": ["ἀγών", "ἀγῶνος", "ἀγῶνι", "ἀγῶνα", "ἀγών", "ἀγῶνες", "ἀγώνων", "ἀγῶσι(ν)", "ἀγῶνας", "ἀγῶνες"],
  "lesson16-v3": ["ἀσπίς", "ἀσπίδος", "ἀσπίδι", "ἀσπίδα", "ἀσπί", "ἀσπίδες", "ἀσπίδων", "ἀσπίσι(ν)", "ἀσπίδας", "ἀσπίδες"],
  "lesson16-v4": ["κλώψ", "κλωπός", "κλωπί", "κλῶπα", "κλώψ", "κλῶπες", "κλωπῶν", "κλωψί(ν)", "κλῶπας", "κλῶπες"],
  "lesson16-v5": ["λέων", "λέοντος", "λέοντι", "λέοντα", "λέον", "λέοντες", "λεόντων", "λέουσι(ν)", "λέοντας", "λέοντες"],
  "lesson16-v6": ["ὄνομα", "ὀνόματος", "ὀνόματι", "ὄνομα", "ὄνομα", "ὀνόματα", "ὀνομάτων", "ὀνόμασι(ν)", "ὀνόματα", "ὀνόματα"],
  "lesson16-v7": ["ῥήτωρ", "ῥήτορος", "ῥήτορι", "ῥήτορα", "ῥῆτορ", "ῥήτορες", "ῥητόρων", "ῥήτορσι(ν)", "ῥήτορας", "ῥήτορες"],
  "lesson16-v8": ["φύλαξ", "φύλακος", "φύλακι", "φύλακα", "φύλαξ", "φύλακες", "φυλάκων", "φύλαξι(ν)", "φύλακας", "φύλακες"],
  "lesson16-v9": ["χάρις", "χάριτος", "χάριτι", "χάριν", "χάρι", "χάριτες", "χαρίτων", "χάρισι(ν)", "χάριτας", "χάριτες"],
};
function addLesson16NounForms(index: Map<string, DictionaryMatch[]>, vocabularyDecks: DeckDefinition[]) {
  const cases = ["Nominative", "Genitive", "Dative", "Accusative", "Vocative"];
  for (const deck of vocabularyDecks) {
    if (deck.id !== "alpha-omega-lesson16-vocab") continue;
    for (const card of deck.cards) {
      const forms = lesson16NounParadigms[card.id];
      if (!forms) continue;
      const lexical = vocabularyMatch(card, "Groton, From Alpha to Omega");
      for (let i = 0; i < forms.length; i += 1) {
        const number = i < 5 ? "Singular" : "Plural";
        const grammaticalCase = cases[i % 5];
        const form = forms[i];
        for (const variant of form.includes("(ν)") ? [form.replace("(ν)", ""), form.replace("(ν)", "ν")] : [form]) {
          addMatch(index, variant, {
            ...lexical,
            morphology: [`Third Declension · ${grammaticalCase} · ${number}`],
          }, true);
        }
      }
    }
  }
}

/**
 * Lesson 17 adds sigma-stem and nasal-stem models not covered by the
 * first/second-declension builders. Index their forms from the actual charts.
 */
function addLesson17StemForms(index: Map<string, DictionaryMatch[]>, card: StudyCard, match: DictionaryMatch, grammarCards: StudyCard[]) {
  const patternById: Record<string, { ending: string; groups: string[] }> = {
    "lesson17-v1": { ending: "ως", groups: ["3rd Declension οσ-stem (f.)"] },
    "lesson17-v2": { ending: "ας", groups: ["3rd Declension ασ-stem (n.)"] },
    "lesson17-v3": { ending: "ων", groups: ["3rd Declension Adjective — nasal stem (m./f.)"] },
    "lesson17-v4": { ending: "ης", groups: ["3rd Declension εσ-stem (m./f.)"] },
    "lesson17-v5": { ending: "ος", groups: ["3rd Declension εσ-stem (n.)"] },
    "lesson17-v6": { ending: "ης", groups: ["3rd Declension εσ-stem (m./f.)"] },
    "lesson17-v7": { ending: "ης", groups: ["3rd Declension Adjective — εσ-stem (m./f.)", "3rd Declension Adjective — εσ-stem (n.)"] },
    "lesson17-v8": { ending: "ων", groups: ["3rd Declension Adjective — nasal stem (m./f.)", "3rd Declension Adjective — nasal stem (n.)"] },
  };
  const model = patternById[card.id];
  if (!model || card.deckId !== "alpha-omega-lesson17-vocab") return;
  const lemma = normalizeDictionaryKey(headwordForms(card.front)[0] ?? "");
  const suffix = normalizeDictionaryKey(model.ending);
  if (!lemma.endsWith(suffix)) return;
  const stem = lemma.slice(0, -suffix.length);
  for (const group of model.groups) {
    const chart = grammarCards.find((candidate) => grammarGroup(candidate) === group);
    if (!chart) continue;
    addStemmedChartForms(index, stem, match, chart,
      [...columnIndexes(chart, "singular"), ...columnIndexes(chart, "plural")]);
  }
}

function addProductiveGrotonForms(index: Map<string, DictionaryMatch[]>, vocabularyDecks: DeckDefinition[], grammarDecks: DeckDefinition[]) {
  const grammarCards = grammarDecks.flatMap((deck) => deck.cards);
  for (const deck of vocabularyDecks) {
    for (const card of deck.cards) {
      if (!card.front || !card.back) continue;
      const pos = partOfSpeech(card);
      const match = vocabularyMatch(card, "Groton, From Alpha to Omega");
      if (pos.includes("noun")) addNounInflections(index, card, match, grammarCards);
      if (pos.includes("adjective")) addAdjectiveInflections(index, card, match, grammarCards);
      addLesson17StemForms(index, card, match, grammarCards);
      if (pos.includes("verb")) {
        addVerbInflections(index, card, match, grammarCards);
        addAoristInflections(index, card, match, grammarCards);
        addGrotonGlossedVerbCompounds(index, card, grammarCards);
      }
    }
  }
}

function addStandaloneArticleForms(index: Map<string, DictionaryMatch[]>, card: StudyCard) {
  if (!grammarGroup(card).includes("Definite Article")) return;
  for (const row of chartRows(card)) {
    row.cells.forEach((cell, columnIndex) => {
      for (const form of expandKnownForms(cell)) {

        addMatch(index, form, {
          headword: "ὁ, ἡ, τό",
          definition: "the (definite article)",
          source: sourceName(card, "Groton, From Alpha to Omega"),
          sourceRef: sourceRef(card),
          greek: {partOfSpeech: "article"},
          morphology: [[grammarGroup(card), row.label, chartColumns(card)[columnIndex]].filter(Boolean).join(" · ")].filter(Boolean),
        }, true);
      }
    });
  }
}

/**
 * Groton's Lesson 14 personal-pronoun charts use English chart titles, not
 * Greek headwords. Link each column to the correct *lexical* singular/plural
 * pronoun, rather than treating the whole chart as a single lemma.
 */
function personalPronounColumnLemma(card: StudyCard, columnIndex: number): string | null {
  const group = grammarGroup(card);
  const columns = chartColumns(card);
  const number = columns[columnIndex]?.toLocaleLowerCase();
  if (number !== "singular" && number !== "plural") return null;
  if (group === "First-Person Personal Pronoun Forms") return number === "singular" ? "ἐγώ" : "ἡμεῖς";
  if (group === "Second-Person Personal Pronoun Forms") return number === "singular" ? "σύ" : "ὑμεῖς";
  return null;
}

function groupIsFirstPersonDative(card: StudyCard, rowLabel: string, column: string, form: string) {
  return grammarGroup(card) === "First-Person Personal Pronoun Forms" &&
    rowLabel === "Dative" && column === "Singular" && normalizeDictionaryKey(form) === "εμοι";
}

function addPersonalPronounChartForms(index: Map<string, DictionaryMatch[]>, card: StudyCard) {
  const columns = chartColumns(card);
  for (const [columnIndex, column] of columns.entries()) {
    const lemma = personalPronounColumnLemma(card, columnIndex);
    if (!lemma) continue;
    const lexical = index.get(normalizeDictionaryKey(lemma))?.find((match) =>
      normalizeDictionaryKey(headwordForms(match.headword)[0] ?? "") === normalizeDictionaryKey(lemma));
    if (!lexical) continue;
    for (const row of chartRows(card)) {
      for (const form of expandKnownForms(row.cells[columnIndex] ?? "")) {
        const match: DictionaryMatch = {
          ...lexical,
          sourceRef: combinedSourceRef(lexical, card),
          morphology: [[grammarGroup(card), row.label, column].filter(Boolean).join(" · ")],
        };
        addMatch(index, form, match, true);
        // Groton Lesson 14 exercise 10 contracts ἐμοί + γε to ἔμοιγ᾽.
        // The added suffix is an emphatic particle, not a new pronoun case.
        if (groupIsFirstPersonDative(card, row.label, column, form)) {
          for (const suffix of ["γ", "γε"]) {
            addMatch(index, `${form}${suffix}`, {
              ...match,
              morphology: [`${match.morphology?.[0]} · with emphatic γε`],
            }, true);
          }
        }
      }
    }
  }
}

/**
 * Lesson 19 gives complete reflexive forms. The chart titles are in English,
 * and each number of first-/second-person reflexives has a different lemma.
 * Index each source-attested cell under its appropriate vocabulary headword.
 */
function addReflexivePronounChartForms(index: Map<string, DictionaryMatch[]>, card: StudyCard) {
  const group = grammarGroup(card);
  const columns = chartColumns(card);
  const first = group.startsWith("First-Person");
  const second = group.startsWith("Second-Person");
  // Lessons 13 and 19 present number as one chart per card. Retain the
  // original singular/plural morphological labels for dictionary lookups.
  const chartNumber = group.endsWith("— Singular") ? "Singular"
    : group.endsWith("— Plural") ? "Plural" : "";
  for (const row of chartRows(card)) {
    const singular = chartNumber ? chartNumber === "Singular" : row.label.startsWith("Singular");
    const caseLabel = chartNumber ? chartNumber + " · " + row.label : row.label;
    const lemma = first
      ? singular ? "ἐμαυτοῦ" : "ἡμῶν"
      : second
        ? singular ? "σεαυτοῦ" : "ὑμῶν"
        : "ἑαυτοῦ";
    const lexical = index.get(normalizeDictionaryKey(lemma))?.find((match) =>
      normalizeDictionaryKey(headwordForms(match.headword)[0] ?? "") === normalizeDictionaryKey(lemma));
    if (!lexical) continue;
    row.cells.forEach((cell, columnIndex) => {
      for (const form of expandKnownForms(cell)) {
        const formMatch: DictionaryMatch = {
          ...lexical,
          sourceRef: combinedSourceRef(lexical, card),
          morphology: [[group, caseLabel, columns[columnIndex]].filter(Boolean).join(" · ")],
        };
        addMatch(index, form, formMatch, true);
        // The reader selects individual words, including inside plural
        // reflexive expressions. Offer the full phrase on either component.
        const words = greekTokens(form);
        if (words.length > 1) for (const word of words) {
          addMatch(index, word, {
            ...formMatch,
            morphology: [...(formMatch.morphology ?? []), "Part of " + form],
          }, true);
        }
      }
    });
  }
}

function addGrammarForms(index: Map<string, DictionaryMatch[]>, deck: DeckDefinition) {
  for (const card of deck.cards) {
    if (/^lesson21-chart-interrogative-pronoun(?:-plural)?$/u.test(card.id)) {
      for (const row of chartRows(card)) row.cells.forEach((cell, col) => {
        for (const headword of ["τίς", "τις"]) {
          const match = index.get(normalizeDictionaryKey(headword))?.find(item => item.headword.startsWith(headword + ","));
          if (!match) continue;
          for (const form of expandKnownForms(cell)) {
            if (headword === "τίς" && normalizeDictionaryKey(form) === normalizeDictionaryKey("ἄττα")) continue;
            addMatch(index, form, {
              ...match, sourceRef: sourceRef(card), morphology: [(headword === "τίς" ? "Interrogative" : "Indefinite") + " · " + (card.id.endsWith("-plural") ? "Plural" : "Singular") + " · " + row.label + " · " + chartColumns(card)[col]],
            }, true);
          }
        }
      });
      continue;
    }
    if (grammarGroup(card).includes("Reflexive Pronoun Forms")) {
      addReflexivePronounChartForms(index, card);
      continue;
    }
    if (grammarGroup(card) === "First-Person Personal Pronoun Forms" || grammarGroup(card) === "Second-Person Personal Pronoun Forms") {
      addPersonalPronounChartForms(index, card);
      continue;
    }
    const lemma = grammarLemma(card);
    const lexicalMatch = lemma ? index.get(normalizeDictionaryKey(lemma))?.find(match =>
      normalizeDictionaryKey(headwordForms(match.headword)[0] ?? "") === normalizeDictionaryKey(lemma)
      && (grammarGroup(card).includes("Relative Pronoun") ? match.greek?.partOfSpeech === "pronoun" : true)
    ) : null;
    if (!lexicalMatch) {
      addStandaloneArticleForms(index, card);
      continue;
    }

    const columns = chartColumns(card);
    for (const row of chartRows(card)) {
      row.cells.forEach((cell, columnIndex) => {
        const column = columns[columnIndex];
        const morphology = [grammarGroup(card), row.label, column].filter(Boolean).join(" · ");
        for (const form of expandKnownForms(cell)) {
          addMatch(index, form, {
            ...lexicalMatch,
            sourceRef: sourceRef(card) ?? lexicalMatch.sourceRef,
            morphology: morphology ? [morphology] : undefined,
          }, true);
        }
      });
    }
  }
}

function grotonLessonNumber(registration: BuiltinDeckRegistration) {
  const match = registration.id.match(grotonDeckPattern);
  return match ? Number(match[1]) : -1;
}

export function translationGreekRegistrations(registrations: readonly BuiltinDeckRegistration[] = BUILTIN_STUDY_DECKS) {
  const groton = registrations
    .filter((registration) => registration.language === "Greek" && grotonDeckPattern.test(registration.id))
    .slice()
    .sort((a, b) => grotonLessonNumber(b) - grotonLessonNumber(a));
  return {
    grotonVocabulary: groton.filter((registration) => registration.id.endsWith("-vocab")),
    grotonGrammar: groton.filter((registration) => registration.id.endsWith("-grammar")),
    kubo: registrations.find((registration) => registration.id === "kubo-new-testament-vocab") ?? null,
  };
}


/**
 * Groton Lesson 20 is available to the reading helper independently of the
 * flashcard deck; no account review state or card IDs are changed.
 */
function lesson20HelperVocabularyDeck(): DeckDefinition {
  const id = "alpha-omega-lesson20-helper-vocab";
  return {
    id, slug: "greek", language: "greek",
    title: "Groton Lesson 20 vocabulary", eyebrow: "Lesson 20",
    description: "Vocabulary for translation lookup, without adding study cards",
    supportsReverse: false,
    cards: lesson20Vocabulary.map((entry): StudyCard => ({
      id: entry.id, deckId: id, front: entry.greek, back: entry.meaning,
      source: "Groton, From Alpha to Omega, Lesson 20",
      metadata: {
        partOfSpeech: entry.part_of_speech,
        sourceRef: entry.source_ref,
        thirdPrincipalPart: entry.part_of_speech === "verb" ? entry.greek.split(",")[2]?.trim() : undefined,
      },
    })),
  };
}

function addLesson20NounInflections(index: Map<string, DictionaryMatch[]>) {
  for (const item of lesson20NounForms) {
    const vocabulary = lesson20Vocabulary.find((entry) => entry.id === item.id);
    if (!vocabulary) continue;
    addMatch(index, item.form, {
      headword: vocabulary.greek,
      definition: vocabulary.meaning,
      source: "Groton, From Alpha to Omega, Lesson 20",
      sourceRef: vocabulary.source_ref,
      greek: vocabularyMatch({id:vocabulary.id, deckId:"alpha-omega-lesson20-vocab", front:vocabulary.greek, back:vocabulary.meaning, metadata:{partOfSpeech:vocabulary.part_of_speech}} as StudyCard, "Groton").greek,
      morphology: [item.morphology],
    }, true);
  }
}

const perfectActiveEndings = [
  ["α", "1st person singular"],
  ["ας", "2nd person singular"],
  ["ε", "3rd person singular"],
  ["εν", "3rd person singular, movable nu"],
  ["αμεν", "1st person plural"],
  ["ατε", "2nd person plural"],
  ["ασι", "3rd person plural"],
  ["ασιν", "3rd person plural, movable nu"],
] as const;

const pluperfectActiveEndings = [
  ["η", "1st person singular"],
  ["ειν", "1st person singular (alternative)"],
  ["ης", "2nd person singular"],
  ["εις", "2nd person singular (alternative)"],
  ["ει", "3rd person singular"],
  ["ειν", "3rd person singular (alternative)"],
  ["εμεν", "1st person plural"],
  ["ετε", "2nd person plural"],
  ["εσαν", "3rd person plural"],
] as const;

/** Forms come from an attested fourth principal part, never from the present stem. */
function addGrotonLesson20PerfectForms(index: Map<string, DictionaryMatch[]>) {
  for (const entry of lesson20Perfects) {
    const lemmaKey = normalizeDictionaryKey(entry.lemma);
    const matching = index.get(lemmaKey)?.find((match) =>
      normalizeDictionaryKey(headwordForms(match.headword)[0] ?? "") === lemmaKey);
    if (!matching) continue;
    const perfect = normalizeDictionaryKey(entry.perfect);
    if (!perfect.endsWith("α")) continue;
    const perfectBase = perfect.slice(0, -1);
    const ref = entry.source_ref + "; Groton Lesson 20 perfect active";
    for (const [ending, label] of perfectActiveEndings) {
      addMatch(index, perfectBase + ending, {
        ...matching, sourceRef: ref,
        morphology: ["Perfect Active Indicative · " + label],
      }, true);
    }
    addMatch(index, perfectBase + "εναι", {
      ...matching, sourceRef: ref,
      morphology: ["Perfect Active Infinitive"],
    }, true);

    // Consonant-initial perfect stems take an epsilon augment; vowel-initial
    // and irregular bases are retained as written unless the textbook
    // exercises supply the distinct pluperfect base explicitly.
    const plainBase = entry.pluperfectBase
      ? normalizeDictionaryKey(entry.pluperfectBase)
      : /^[αεηιουω]/u.test(perfectBase)
        ? perfectBase
        : "ε" + perfectBase;
    for (const [ending, label] of pluperfectActiveEndings) {
      addMatch(index, plainBase + ending, {
        ...matching, sourceRef: ref,
        morphology: ["Pluperfect Active Indicative · " + label],
      }, true);
    }
  }
}

function addLesson22MiddlePassiveForms(index: Map<string, DictionaryMatch[]>) {
  const paradigms = [
    { lemma: "παιδεύω", perfect: "πεπαιδευ", pluperfect: "επεπαιδευ" },
    { lemma: "φοβέω", perfect: "πεφοβη", pluperfect: "επεφοβη" },
    { lemma: "λῡ́ω", perfect: "λελυ", pluperfect: "ελελυ" },
    { lemma: "ποιέω", perfect: "πεποιη", pluperfect: "επεποιη" },
    { lemma: "ζητέω", perfect: "εζητη", pluperfect: "εζητη" },
    { lemma: "φιλέω", perfect: "πεφιλη", pluperfect: "επεφιλη" },
    { lemma: "τῑμάω", perfect: "τετιμη", pluperfect: "ετετιμη" },
    { lemma: "δηλόω", perfect: "δεδηλω", pluperfect: "εδεδηλω" },
    { lemma: "πωλέω", perfect: "πεπωλη", pluperfect: "επεπωλη" },
  ];
  const persons = ["1st singular","2nd singular","3rd singular","1st plural","2nd plural","3rd plural"];
  const endings = ["μαι","σαι","ται","μεθα","σθε","νται"];
  const pastEndings = ["μην","σο","το","μεθα","σθε","ντο"];
  const add = (lemma: string, perfect: string[], past: string[], infinitive: string) => {
    const match = index.get(normalizeDictionaryKey(lemma))?.find(item => normalizeDictionaryKey(headwordForms(item.headword)[0] ?? "") === normalizeDictionaryKey(lemma));
    if (!match) return;
    const ref = "Groton Lesson 22, §§132–135; independently reconstructed morphology";
    perfect.forEach((form,i) => addMatch(index, form, {...match, sourceRef: ref, morphology: ["Perfect Middle/Passive Indicative · " + persons[i]]}, true));
    past.forEach((form,i) => addMatch(index, form, {...match, sourceRef: ref, morphology: ["Pluperfect Middle/Passive Indicative · " + persons[i]]}, true));
    addMatch(index, infinitive, {...match, sourceRef: ref, morphology: ["Perfect Middle/Passive Infinitive"]}, true);
  };
  for (const p of paradigms) add(p.lemma, endings.map(e=>p.perfect+e), pastEndings.map(e=>p.pluperfect+e), p.perfect+"σθαι");
  add("ἄγω", ["ἦγμαι","ἦξαι","ἦκται","ἤγμεθα","ἦχθε"], ["ἤγμην","ἦξο","ἦκτο","ἤγμεθα","ἦχθε"], "ἦχθαι");
}

function addLesson24ActiveParticiples(index: Map<string, DictionaryMatch[]>, vocabularyDecks: DeckDefinition[], grammarDecks: DeckDefinition[]) {
  const charts = grammarDecks.filter(deck => deck.id === "alpha-omega-lesson24-grammar").flatMap(deck => deck.cards);
  const sets = [
    { tense: "Present", slot: 0, terminal: "ω", chart: "Present / Second Aorist Active Participle Endings" },
    { tense: "Future", slot: 1, terminal: "ω", chart: "Present / Second Aorist Active Participle Endings" },
    { tense: "Perfect", slot: 3, terminal: "α", chart: "Perfect Active Participle Endings" },
  ];
  for (const deck of vocabularyDecks) for (const card of deck.cards) {
    if (partOfSpeech(card) !== "verb") continue;
    const parts = card.front.split(",").map(x=>x.trim());
    const match = vocabularyMatch(card, "Groton, From Alpha to Omega");
    for (const set of sets) {
      const raw = parts[set.slot];
      if (!raw || raw.includes("/") || raw.includes("(")) continue;
      const key = normalizeDictionaryKey(raw);
      if (!key.endsWith(set.terminal) || (set.slot < 2 && /[αεο]ω$/u.test(key))) continue;
      const stem = key.slice(0,-1);
      for (const chart of charts.filter(chart => grammarGroup(chart).startsWith(set.chart))) {
        const number = grammarGroup(chart).endsWith("Plural") ? "Plural" : "Singular";
        for (const row of chartRows(chart)) row.cells.forEach((cell,col) => {
          // Perfect stems retain their actual κ (if any); the chart brackets κ.
          const cleaned = set.slot === 3 ? cell.replace(/\[κ\]/gu,"") : cell;
          for (const ending of endingVariants(cleaned)) addMatch(index, stem + ending, {
            ...match, sourceRef: combinedSourceRef(match,chart),
            morphology: [`${set.tense} Active Participle · ${row.label} · ${number} · ${chartColumns(chart)[col]}`],
          },true);
        });
      }
    }
  }
}

export function buildGreekTranslationIndex(grotonVocabularyDecks: DeckDefinition[], grotonGrammarDecks: DeckDefinition[], kuboDeck?: DeckDefinition | null) {
  const index = new Map<string, DictionaryMatch[]>();
  const hasLesson20Deck = grotonVocabularyDecks.some((deck) => deck.id === "alpha-omega-lesson20-vocab");
  const vocabularyIncludingLesson20 = hasLesson20Deck ? grotonVocabularyDecks : [...grotonVocabularyDecks, lesson20HelperVocabularyDeck()];
  for (const deck of vocabularyIncludingLesson20) addVocabularyDeck(index, deck, "Groton, From Alpha to Omega");
  addProductiveGrotonForms(index, vocabularyIncludingLesson20, grotonGrammarDecks);
  addLesson16NounForms(index, vocabularyIncludingLesson20);
  addLesson20NounInflections(index);
  for (const deck of grotonGrammarDecks) addGrammarForms(index, deck);
  addGrotonLesson20PerfectForms(index);
  if (grotonGrammarDecks.some(deck => deck.id === "alpha-omega-lesson22-grammar")) addLesson22MiddlePassiveForms(index);
  if (grotonGrammarDecks.some(deck => deck.id === "alpha-omega-lesson24-grammar")) addLesson24ActiveParticiples(index, vocabularyIncludingLesson20, grotonGrammarDecks);
  // Contracted present form in the user's Lesson 20 exercise, sentence 9.
  const zeteo = lesson20Vocabulary[0];
  addMatch(index, "ζητῶ", {
    headword: zeteo.greek, definition: zeteo.meaning,
    source: "Groton, From Alpha to Omega, Lesson 20",
    sourceRef: zeteo.source_ref,
    greek: {partOfSpeech:"verb",conjugation:"ε-contract ω-verb"},
    morphology: ["Present Active Indicative · 1st person singular (contract)"],
  }, true);
  if (kuboDeck) addVocabularyDeck(index, kuboDeck, "Kubo New Testament Vocabulary");
  return index;
}

let greekIndexPromise: Promise<Map<string, DictionaryMatch[]>> | null = null;

export function loadTranslationDictionary(language: TranslationHelperLanguage) {
  if (language === "latin") return Promise.resolve(new Map<string, DictionaryMatch[]>());

  if (!greekIndexPromise) {
    const { grotonVocabulary, grotonGrammar, kubo } = translationGreekRegistrations();
    greekIndexPromise = Promise.all([
      Promise.all(grotonVocabulary.map((registration) => registration.load())),
      Promise.all(grotonGrammar.map((registration) => registration.load())),
      kubo?.load() ?? Promise.resolve(null),
    ]).then(([vocabularyDecks, grammarDecks, kuboDeck]) => buildGreekTranslationIndex(vocabularyDecks, grammarDecks, kuboDeck));
  }
  return greekIndexPromise;
}

export function lookupDictionaryWord(index: Map<string, DictionaryMatch[]>, surface: string) {
  return index.get(normalizeDictionaryKey(surface)) ?? [];
}
