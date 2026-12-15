import { StudyWorkspaces, workspaceScope, type StudyWorkspace, type WorkspaceStorage } from "../features/study/study-workspaces";
import type { ReactNode as WorkspaceReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  loadGreekDeck,
  loadGreekLesson3GrammarDeck,
  loadGreekLesson3VocabularyDeck,
  loadGreekLesson4GrammarDeck,
  loadGreekLesson4VocabularyDeck,
  loadGreekLesson5GrammarDeck,
  loadGreekLesson5VocabularyDeck,
  loadGreekLesson6GrammarDeck,
  loadGreekLesson6VocabularyDeck,
  loadGreekLesson7GrammarDeck,
  loadGreekLesson7VocabularyDeck,
  loadGreekLesson8GrammarDeck,
  loadGreekLesson8VocabularyDeck,
} from "../data/builtin-decks";
import {
  loadGreekLesson9GrammarDeck,
  loadGreekLesson9VocabularyDeck,
  loadGreekLesson10GrammarDeck,
  loadGreekLesson10VocabularyDeck,
  loadGreekLesson11GrammarDeck,
  loadGreekLesson11VocabularyDeck,
  loadGreekLesson12GrammarDeck,
  loadGreekLesson12VocabularyDeck,
  loadGreekLesson13GrammarDeck,
  loadGreekLesson13VocabularyDeck,
  loadGreekLesson14GrammarDeck,
  loadGreekLesson14VocabularyDeck,
  loadGreekLesson15VocabularyDeck,
  loadGreekLesson15ContractionsDeck,
  loadGreekLesson16VocabularyDeck,
  loadGreekLesson16GrammarDeck,
  loadGreekLesson17VocabularyDeck,
  loadGreekLesson17GrammarDeck,
  loadGreekLesson18VocabularyDeck,
  loadGreekLesson18GrammarDeck,
  loadGreekLesson19VocabularyDeck,
  loadGreekLesson19GrammarDeck,
  loadGreekLesson20VocabularyDeck,
  loadGreekLesson20GrammarDeck,
  loadGreekLesson21VocabularyDeck,
  loadGreekLesson21GrammarDeck,
  loadGreekLesson22VocabularyDeck,
  loadGreekLesson22GrammarDeck,
  loadGreekLesson23VocabularyDeck,
  loadGreekLesson23GrammarDeck,
  loadGreekLesson24VocabularyDeck,
  loadGreekLesson24GrammarDeck,
} from "../data/greek-lessons-9-10";
import { NEW_TESTAMENT_FREQUENCY_GROUPS, loadGreekNewTestamentVocabularyDeck, newTestamentFrequencyGroupForCard } from "../data/greek-new-testament-vocab";
import { useAuth } from "../features/auth/auth-context";
import { ClassicalGreekAudio } from "../features/greek/classical-greek-audio";
import { oneWordVocabularyGloss } from "../features/greek/vocabulary-selector-gloss";
import { grotonSourceReference } from "../features/greek/groton-source-reference";
import { greekGrammarMenuGroups } from "../features/greek/grammar-menu-groups";
import { TranslationVocabDeckFilter, useTranslationVocabStudy } from "../features/translation/translation-vocab-study";
import { useCardExclusions } from "../features/study/card-exclusions";
import { loadGreekFilterSelection, saveGreekFilterSelection, migrateGreekPronounSelection } from "../features/study/filter-preferences";
import { loadLocalStudyReviewSetup, normalizeStudyReviewSetup, restoreCardExclusions, saveLocalStudyReviewSetup, useSyncedStudySettings, validStringList } from "../features/study/synced-study-settings";
import { MultiSourceStudySession, type StudySourceDefinition } from "../features/study/multi-source-study-session";
import { loadIncludeSavedCards, saveIncludeSavedCards, savedCardRef, useSavedCards } from "../features/study/saved-cards";
import { SavedCardsFilter, savedCardCategory, type SavedCardFilterItem } from "../features/study/saved-cards-filter";
import { SelectedCardsProvider, type SelectedCardPanelItem } from "../features/study/selected-cards-context";
import { ExactCardGroup, FilterCheckbox, FilterDirectionControl, FilterDisclosure, FilterSection, StudyFilterMenu } from "../features/study/study-filter-menu";
import type { DeckDefinition, SelectionMode, StudyCard, StudyDirection } from "../features/study/types";
import { useAsync } from "../hooks/use-async";

const categories = {
  uppercase: "Alphabet — uppercase",
  lowercase: "Alphabet — lowercase",
  punctuation: "Punctuation",
  letterTypes: "Letter types",
  breathings: "Breathings",
  accents: "Accent marks",
  accentRules: "Accent rules",
} as const;

const keys = {
  uppercase: "lesson1-uppercase",
  lowercase: "lesson1-lowercase",
  punctuation: "lesson1-punctuation",
  letterTypes: "lesson1-letter-types",
  breathings: "lesson1-breathings",
  accents: "lesson2-accent-marks",
  accentRules: "lesson2-accent-rules",
  lesson3Vocabulary: "lesson3-vocabulary",
  presentActiveIndicativeEndings: "lesson3-present-active-indicative-endings",
  presentActiveInfinitiveEndings: "lesson3-present-active-infinitive-endings",
  presentActiveImperativeEndings: "lesson3-present-active-imperative-endings",
  lesson4Vocabulary: "lesson4-vocabulary",
  firstDeclensionEndingsAlpha: "lesson4-first-declension-endings-alpha",
  firstDeclensionEndingsEta: "lesson4-first-declension-endings-eta",
  feminineArticleSingular: "lesson4-feminine-article-singular",
  feminineArticlePlural: "lesson4-feminine-article-plural",
  lesson5Vocabulary: "lesson5-vocabulary",
  firstDeclensionEndingsShortAlphaAs: "lesson5-first-declension-endings-short-alpha-as",
  firstDeclensionEndingsShortAlphaEta: "lesson5-first-declension-endings-short-alpha-eta",
  lesson6Vocabulary: "lesson6-vocabulary",
  futureActiveIndicativeEndings: "lesson6-future-active-indicative-endings",
  futureActiveInfinitiveEndings: "lesson6-future-active-infinitive-endings",
  lesson6LetterChanges: "lesson6-letter-changes",
  lesson7Vocabulary: "lesson7-vocabulary",
  secondDeclensionMasculineEndings: "lesson7-second-declension-masculine-endings",
  masculineArticleSingular: "lesson7-masculine-article-singular",
  masculineArticlePlural: "lesson7-masculine-article-plural",
  lesson8Vocabulary: "lesson8-vocabulary",
  secondDeclensionNeuterEndings: "lesson8-second-declension-neuter-endings",
  neuterArticleSingular: "lesson8-neuter-article-singular",
  neuterArticlePlural: "lesson8-neuter-article-plural",
  adjectiveMasculineEndings: "lesson8-adjective-masculine-endings",
  adjectiveFeminineEndings: "lesson8-adjective-feminine-endings",
  adjectiveNeuterEndings: "lesson8-adjective-neuter-endings",
  lesson9Vocabulary: "lesson9-vocabulary",
  firstDeclensionMasculineEndings: "lesson9-first-declension-masculine-endings",
  lesson10Vocabulary: "lesson10-vocabulary",
  imperfectActiveIndicativeEndings: "lesson10-imperfect-active-indicative-endings",
  temporalAugments: "lesson10-temporal-augments",
  lesson11Vocabulary: "lesson11-vocabulary",
  presentMiddlePassiveIndicativeEndings: "lesson11-present-middle-passive-indicative-endings",
  presentMiddlePassiveInfinitiveEndings: "lesson11-present-middle-passive-infinitive-endings",
  futureMiddleIndicativeEndings: "lesson11-future-middle-indicative-endings",
  futureMiddleInfinitiveEndings: "lesson11-future-middle-infinitive-endings",
  imperfectMiddlePassiveIndicativeEndings: "lesson11-imperfect-middle-passive-indicative-endings",
  presentMiddlePassiveImperativeEndings: "lesson11-present-middle-passive-imperative-endings",
  lesson12Vocabulary: "lesson12-vocabulary",
  eimiPresentActiveIndicativeForms: "lesson12-eimi-present-active-indicative-forms",
  eimiFutureMiddleIndicativeForms: "lesson12-eimi-future-middle-indicative-forms",
  eimiImperfectActiveIndicativeForms: "lesson12-eimi-imperfect-active-indicative-forms",
  eimiPresentActiveImperativeForms: "lesson12-eimi-present-active-imperative-forms",
  eimiPresentActiveInfinitiveForm: "lesson12-eimi-present-active-infinitive-form",
  eimiFutureMiddleInfinitiveForm: "lesson12-eimi-future-middle-infinitive-form",
  lesson13Vocabulary: "lesson13-vocabulary",
  hodeSingularForms: "lesson13-hode-singular-forms",
  hodePluralForms: "lesson13-hode-plural-forms",
  houtosSingularForms: "lesson13-houtos-singular-forms",
  houtosPluralForms: "lesson13-houtos-plural-forms",
  ekeinosSingularForms: "lesson13-ekeinos-singular-forms",
  ekeinosPluralForms: "lesson13-ekeinos-plural-forms",
  lesson14Vocabulary: "lesson14-vocabulary",
  firstPersonForms: "lesson14-first-person-forms",
  secondPersonForms: "lesson14-second-person-forms",
  autosSingularForms: "lesson14-autos-singular-forms",
  autosPluralForms: "lesson14-autos-plural-forms",
  lesson15Vocabulary: "lesson15-vocabulary",
  lesson15Contractions: "lesson15-contractions",
  lesson16Vocabulary: "lesson16-vocabulary",
  thirdDeclensionMasculineFeminineEndings: "lesson16-third-declension-masculine-feminine-endings",
  thirdDeclensionNeuterEndings: "lesson16-third-declension-neuter-endings",
  lesson17Vocabulary: "lesson17-vocabulary",
  lesson17EpsilonSigmaMF: "lesson17-third-declension-epsilon-sigma-mf",
  lesson17EpsilonSigmaN: "lesson17-third-declension-epsilon-sigma-n",
  lesson17AlphaSigmaN: "lesson17-third-declension-alpha-sigma-n",
  lesson17OmicronSigmaF: "lesson17-third-declension-omicron-sigma-f",
  lesson17AdjectiveNasalMF: "lesson17-adjective-nasal-mf",
  lesson17AdjectiveNasalN: "lesson17-adjective-nasal-n",
  lesson17AdjectiveSigmaMF: "lesson17-adjective-sigma-mf",
  lesson17AdjectiveSigmaN: "lesson17-adjective-sigma-n",
  lesson18Vocabulary: "lesson18-vocabulary",
  lesson18AoristActiveIndicative: "lesson18-aorist-active-indicative",
  lesson18AoristMiddleIndicative: "lesson18-aorist-middle-indicative",
  lesson18AoristActiveInfinitive: "lesson18-aorist-active-infinitive",
  lesson18AoristMiddleInfinitive: "lesson18-aorist-middle-infinitive",
  lesson18AoristActiveImperative: "lesson18-aorist-active-imperative",
  lesson18AoristMiddleImperative: "lesson18-aorist-middle-imperative",
  lesson19Vocabulary: "lesson19-vocabulary",
  lesson19AoristActiveIndicative: "lesson19-second-aorist-active-indicative",
  lesson19AoristMiddleIndicative: "lesson19-second-aorist-middle-indicative",
  lesson19AoristActiveInfinitive: "lesson19-second-aorist-active-infinitive",
  lesson19AoristMiddleInfinitive: "lesson19-second-aorist-middle-infinitive",
  lesson19AoristActiveImperative: "lesson19-second-aorist-active-imperative",
  lesson19AoristMiddleImperative: "lesson19-second-aorist-middle-imperative",
  lesson19ReflexiveFirst: "lesson19-first-person-reflexive-pronouns",
  lesson19ReflexiveFirstPlural: "lesson19-first-person-reflexive-pronouns-plural",
  lesson19ReflexiveSecond: "lesson19-second-person-reflexive-pronouns",
  lesson19ReflexiveSecondPlural: "lesson19-second-person-reflexive-pronouns-plural",
  lesson19ReflexiveThird: "lesson19-third-person-reflexive-pronouns",
  lesson19ReflexiveThirdPlural: "lesson19-third-person-reflexive-pronouns-plural",
  lesson20Vocabulary: "lesson20-vocabulary",
  lesson20PerfectActiveIndicative: "lesson20-perfect-active-indicative",
  lesson20PerfectActiveInfinitive: "lesson20-perfect-active-infinitive",
  lesson20PluperfectActiveIndicative: "lesson20-pluperfect-active-indicative",
  lesson21Vocabulary: "lesson21-vocabulary",
  lesson21InterrogativePronoun: "lesson21-interrogative-pronoun",
  lesson21InterrogativePronounPlural: "lesson21-interrogative-pronoun-plural",
  lesson22Vocabulary: "lesson22-vocabulary",
  lesson24Vocabulary: "lesson24-vocabulary",
  lesson24Chart1: "lesson24-present-second-aorist-active-participle-singular",
  lesson24Chart2: "lesson24-present-second-aorist-active-participle-plural",
  lesson24Chart3: "lesson24-future-active-participle-singular",
  lesson24Chart4: "lesson24-future-active-participle-plural",
  lesson24Chart5: "lesson24-first-aorist-active-participle-singular",
  lesson24Chart6: "lesson24-first-aorist-active-participle-plural",
  lesson24Chart7: "lesson24-perfect-active-participle-singular",
  lesson24Chart8: "lesson24-perfect-active-participle-plural",
  lesson24Chart9: "lesson24-eimi-present-participle-singular",
  lesson24Chart10: "lesson24-eimi-present-participle-plural",
  lesson23Vocabulary: "lesson23-vocabulary",
  lesson23Chart1: "lesson23-relative-pronoun-masculine",
  lesson23Chart2: "lesson23-relative-pronoun-feminine",
  lesson23Chart3: "lesson23-relative-pronoun-neuter",
  lesson23Chart4: "lesson23-pas-masculine",
  lesson23Chart5: "lesson23-pas-feminine",
  lesson23Chart6: "lesson23-pas-neuter",
  lesson22PerfectMiddlePassiveIndicative: "lesson22-perfect-middle-passive-indicative",
  lesson22PerfectMiddlePassiveInfinitive: "lesson22-perfect-middle-passive-infinitive",
  lesson22PluperfectMiddlePassiveIndicative: "lesson22-pluperfect-middle-passive-indicative",
} as const;

type KeyValue = (typeof keys)[keyof typeof keys];
type GreekChartRow = { label: string; cells: string[] };

import { greekGrammarRuleLessons, greekGrammarRuleKey, loadGreekGrammarRulesDeck } from "../data/greek-grammar-rules";

type LoadedDecks = {
  grammarRules: DeckDefinition;
  foundation: DeckDefinition;
  lesson3Vocabulary: DeckDefinition;
  lesson3Grammar: DeckDefinition;
  lesson4Vocabulary: DeckDefinition;
  lesson4Grammar: DeckDefinition;
  lesson5Vocabulary: DeckDefinition;
  lesson5Grammar: DeckDefinition;
  lesson6Vocabulary: DeckDefinition;
  lesson6Grammar: DeckDefinition;
  lesson7Vocabulary: DeckDefinition;
  lesson7Grammar: DeckDefinition;
  lesson8Vocabulary: DeckDefinition;
  lesson8Grammar: DeckDefinition;
  lesson9Vocabulary: DeckDefinition;
  lesson9Grammar: DeckDefinition;
  lesson10Vocabulary: DeckDefinition;
  lesson10Grammar: DeckDefinition;
  lesson11Vocabulary: DeckDefinition;
  lesson11Grammar: DeckDefinition;
  lesson12Vocabulary: DeckDefinition;
  lesson12Grammar: DeckDefinition;
  lesson13Vocabulary: DeckDefinition;
  lesson13Grammar: DeckDefinition;
  lesson14Vocabulary: DeckDefinition;
  lesson14Grammar: DeckDefinition;
  lesson15Vocabulary: DeckDefinition;
  lesson15Contractions: DeckDefinition;
  lesson16Vocabulary: DeckDefinition;
  lesson16Grammar: DeckDefinition;
  lesson17Vocabulary: DeckDefinition;
  lesson17Grammar: DeckDefinition;
  lesson18Vocabulary: DeckDefinition;
  lesson18Grammar: DeckDefinition;
  lesson19Vocabulary: DeckDefinition;
  lesson19Grammar: DeckDefinition;
  lesson20Vocabulary: DeckDefinition;
  lesson20Grammar: DeckDefinition;
  lesson21Vocabulary: DeckDefinition;
  lesson21Grammar: DeckDefinition;
  lesson22Vocabulary: DeckDefinition;
  lesson22Grammar: DeckDefinition;
  lesson24Vocabulary: DeckDefinition;
  lesson24Grammar: DeckDefinition;
  lesson23Vocabulary: DeckDefinition;
  lesson23Grammar: DeckDefinition;
  newTestamentVocabulary: DeckDefinition;
};

type LessonConfig = {
  lesson: number;
  vocabularyKey: KeyValue;
  vocabularyDeck: keyof LoadedDecks;
  grammarDeck?: keyof LoadedDecks;
  contractionDeck?: keyof LoadedDecks;
  contractionKey?: KeyValue;
  endingKeys: readonly KeyValue[];
  categoryByKey: ReadonlyMap<string, string>;
};

const lesson1Keys = [keys.uppercase, keys.lowercase, keys.punctuation, keys.letterTypes, keys.breathings] as const;
const alphabetKeys = [keys.uppercase, keys.lowercase] as const;
const lesson2Keys = [keys.accents, keys.accentRules] as const;

const lesson3CategoryByKey = new Map<string, string>([
  [keys.presentActiveIndicativeEndings, "Present Active Indicative Endings"],
  [keys.presentActiveInfinitiveEndings, "Present Active Infinitive Endings"],
  [keys.presentActiveImperativeEndings, "Present Active Imperative Endings"],
]);
const lesson4CategoryByKey = new Map<string, string>([
  [keys.firstDeclensionEndingsAlpha, "First Declension Feminine Endings — α-type"],
  [keys.firstDeclensionEndingsEta, "First Declension Feminine Endings — η-type"],
  [keys.feminineArticleSingular, "Feminine Definite Article — Singular"],
  [keys.feminineArticlePlural, "Feminine Definite Article — Plural"],
]);
const lesson5CategoryByKey = new Map<string, string>([
  [keys.firstDeclensionEndingsShortAlphaAs, "First Declension Feminine Endings — short α, genitive -ᾱς"],
  [keys.firstDeclensionEndingsShortAlphaEta, "First Declension Feminine Endings — short α, genitive -ης"],
]);
const lesson6CategoryByKey = new Map<string, string>([
  [keys.futureActiveIndicativeEndings, "Future Active Indicative Endings"],
  [keys.futureActiveInfinitiveEndings, "Future Active Infinitive Endings"],
  [keys.lesson6LetterChanges, "Letter Change Results"],
]);
const lesson7CategoryByKey = new Map<string, string>([
  [keys.secondDeclensionMasculineEndings, "Second Declension Masculine Endings"],
  [keys.masculineArticleSingular, "Masculine Definite Article — Singular"],
  [keys.masculineArticlePlural, "Masculine Definite Article — Plural"],
]);
const lesson8CategoryByKey = new Map<string, string>([
  [keys.secondDeclensionNeuterEndings, "Second Declension Neuter Endings"],
  [keys.neuterArticleSingular, "Neuter Definite Article — Singular"],
  [keys.neuterArticlePlural, "Neuter Definite Article — Plural"],
  [keys.adjectiveMasculineEndings, "First/Second Declension Adjective Endings — Masculine"],
  [keys.adjectiveFeminineEndings, "First/Second Declension Adjective Endings — Feminine"],
  [keys.adjectiveNeuterEndings, "First/Second Declension Adjective Endings — Neuter"],
]);
const lesson9CategoryByKey = new Map<string, string>([
  [keys.firstDeclensionMasculineEndings, "First Declension Masculine Endings — η/ᾱ-stems"],
]);
const lesson10CategoryByKey = new Map<string, string>([
  [keys.imperfectActiveIndicativeEndings, "Imperfect Active Indicative Endings"],
  [keys.temporalAugments, "Temporal Augments"],
]);
const lesson11CategoryByKey = new Map<string, string>([
  [keys.presentMiddlePassiveIndicativeEndings, "Present Middle/Passive Indicative Endings"],
  [keys.presentMiddlePassiveInfinitiveEndings, "Present Middle/Passive Infinitive Endings"],
  [keys.futureMiddleIndicativeEndings, "Future Middle Indicative Endings"],
  [keys.futureMiddleInfinitiveEndings, "Future Middle Infinitive Endings"],
  [keys.imperfectMiddlePassiveIndicativeEndings, "Imperfect Middle/Passive Indicative Endings"],
  [keys.presentMiddlePassiveImperativeEndings, "Present Middle/Passive Imperative Endings"],
]);
const lesson12CategoryByKey = new Map<string, string>([
  [keys.eimiPresentActiveIndicativeForms, "εἰμί — Present Active Indicative Forms"],
  [keys.eimiFutureMiddleIndicativeForms, "εἰμί — Future Middle Indicative Forms"],
  [keys.eimiImperfectActiveIndicativeForms, "εἰμί — Imperfect Active Indicative Forms"],
  [keys.eimiPresentActiveImperativeForms, "εἰμί — Present Active Imperative Forms"],
  [keys.eimiPresentActiveInfinitiveForm, "εἰμί — Present Active Infinitive Form"],
  [keys.eimiFutureMiddleInfinitiveForm, "εἰμί — Future Middle Infinitive Form"],
]);

const lesson13CategoryByKey = new Map<string, string>([
  [keys.hodeSingularForms, "ὅδε — Singular Demonstrative Forms"],
  [keys.hodePluralForms, "ὅδε — Plural Demonstrative Forms"],
  [keys.houtosSingularForms, "οὗτος — Singular Demonstrative Forms"],
  [keys.houtosPluralForms, "οὗτος — Plural Demonstrative Forms"],
  [keys.ekeinosSingularForms, "ἐκεῖνος — Singular Demonstrative Forms"],
  [keys.ekeinosPluralForms, "ἐκεῖνος — Plural Demonstrative Forms"],
]);
const lesson14CategoryByKey = new Map<string, string>([
  [keys.firstPersonForms, "First-Person Personal Pronoun Forms"],
  [keys.secondPersonForms, "Second-Person Personal Pronoun Forms"],
  [keys.autosSingularForms, "αὐτός — Third-Person/Intensive Forms (Singular & Plural)"],
]);
const lesson16CategoryByKey = new Map<string, string>([
  [keys.thirdDeclensionMasculineFeminineEndings, "Third Declension Masculine/Feminine Endings"],
  [keys.thirdDeclensionNeuterEndings, "Third Declension Neuter Endings"],
]);

const lesson17CategoryByKey = new Map<string, string>([
  [keys.lesson17EpsilonSigmaMF, "3rd Declension εσ-stem (m./f.)"],
  [keys.lesson17EpsilonSigmaN, "3rd Declension εσ-stem (n.)"],
  [keys.lesson17AlphaSigmaN, "3rd Declension ασ-stem (n.)"],
  [keys.lesson17OmicronSigmaF, "3rd Declension οσ-stem (f.)"],
  [keys.lesson17AdjectiveNasalMF, "3rd Declension Adjective — nasal stem (m./f.)"],
  [keys.lesson17AdjectiveNasalN, "3rd Declension Adjective — nasal stem (n.)"],
  [keys.lesson17AdjectiveSigmaMF, "3rd Declension Adjective — εσ-stem (m./f.)"],
  [keys.lesson17AdjectiveSigmaN, "3rd Declension Adjective — εσ-stem (n.)"],
]);
const lesson18CategoryByKey = new Map<string, string>([
  [keys.lesson18AoristActiveIndicative, "First Aorist Active Indicative Endings"],
  [keys.lesson18AoristMiddleIndicative, "First Aorist Middle Indicative Endings"],
  [keys.lesson18AoristActiveInfinitive, "First Aorist Active Infinitive Endings"],
  [keys.lesson18AoristMiddleInfinitive, "First Aorist Middle Infinitive Endings"],
  [keys.lesson18AoristActiveImperative, "First Aorist Active Imperative Endings"],
  [keys.lesson18AoristMiddleImperative, "First Aorist Middle Imperative Endings"],
]);

const lesson19CategoryByKey = new Map<string, string>([
  [keys.lesson19AoristActiveIndicative, "Second Aorist Active Indicative Endings"],
  [keys.lesson19AoristMiddleIndicative, "Second Aorist Middle Indicative Endings"],
  [keys.lesson19AoristActiveInfinitive, "Second Aorist Active Infinitive Endings"],
  [keys.lesson19AoristMiddleInfinitive, "Second Aorist Middle Infinitive Endings"],
  [keys.lesson19AoristActiveImperative, "Second Aorist Active Imperative Endings"],
  [keys.lesson19AoristMiddleImperative, "Second Aorist Middle Imperative Endings"],
  [keys.lesson19ReflexiveFirst, "First-Person Reflexive Pronoun Forms — Singular"],
  [keys.lesson19ReflexiveFirstPlural, "First-Person Reflexive Pronoun Forms — Plural"],
  [keys.lesson19ReflexiveSecond, "Second-Person Reflexive Pronoun Forms — Singular"],
  [keys.lesson19ReflexiveSecondPlural, "Second-Person Reflexive Pronoun Forms — Plural"],
  [keys.lesson19ReflexiveThird, "Third-Person Reflexive Pronoun Forms — Singular"],
  [keys.lesson19ReflexiveThirdPlural, "Third-Person Reflexive Pronoun Forms — Plural"],
]);
const lesson20CategoryByKey = new Map<string, string>([
  [keys.lesson20PerfectActiveIndicative, "Perfect Active Indicative Endings"],
  [keys.lesson20PerfectActiveInfinitive, "Perfect Active Infinitive Endings"],
  [keys.lesson20PluperfectActiveIndicative, "Pluperfect Active Indicative Endings"],
]);
const lesson21CategoryByKey = new Map<string, string>([
  [keys.lesson21InterrogativePronoun, "Interrogative & Indefinite Pronoun Forms — Singular"],
  [keys.lesson21InterrogativePronounPlural, "Interrogative & Indefinite Pronoun Forms — Plural"],
]);
const lesson23CategoryByKey = new Map<string, string>([
  [keys.lesson23Chart1, "Relative Pronoun Forms — Masculine"],
  [keys.lesson23Chart2, "Relative Pronoun Forms — Feminine"],
  [keys.lesson23Chart3, "Relative Pronoun Forms — Neuter"],
  [keys.lesson23Chart4, "πᾶς Forms — Masculine"],
  [keys.lesson23Chart5, "πᾶς Forms — Feminine"],
  [keys.lesson23Chart6, "πᾶς Forms — Neuter"],
]);
const lesson24CategoryByKey = new Map<string, string>([
  [keys.lesson24Chart1, "Present / Second Aorist Active Participle Endings — Singular"],
  [keys.lesson24Chart2, "Present / Second Aorist Active Participle Endings — Plural"],
  [keys.lesson24Chart3, "Future Active Participle Endings — Singular"],
  [keys.lesson24Chart4, "Future Active Participle Endings — Plural"],
  [keys.lesson24Chart5, "First Aorist Active Participle Endings — Singular"],
  [keys.lesson24Chart6, "First Aorist Active Participle Endings — Plural"],
  [keys.lesson24Chart7, "Perfect Active Participle Endings — Singular"],
  [keys.lesson24Chart8, "Perfect Active Participle Endings — Plural"],
  [keys.lesson24Chart9, "Present Participle of εἰμί — Singular"],
  [keys.lesson24Chart10, "Present Participle of εἰμί — Plural"],
]);
const lesson22CategoryByKey = new Map<string, string>([
  [keys.lesson22PerfectMiddlePassiveIndicative, "Perfect Middle/Passive Indicative Endings"],
  [keys.lesson22PerfectMiddlePassiveInfinitive, "Perfect Middle/Passive Infinitive Endings"],
  [keys.lesson22PluperfectMiddlePassiveIndicative, "Pluperfect Middle/Passive Indicative Endings"],
]);
const lessonConfigs: LessonConfig[] = [
  { lesson: 3, vocabularyKey: keys.lesson3Vocabulary, vocabularyDeck: "lesson3Vocabulary", grammarDeck: "lesson3Grammar", endingKeys: [keys.presentActiveIndicativeEndings, keys.presentActiveInfinitiveEndings, keys.presentActiveImperativeEndings], categoryByKey: lesson3CategoryByKey },
  { lesson: 4, vocabularyKey: keys.lesson4Vocabulary, vocabularyDeck: "lesson4Vocabulary", grammarDeck: "lesson4Grammar", endingKeys: [keys.firstDeclensionEndingsAlpha, keys.firstDeclensionEndingsEta, keys.feminineArticleSingular, keys.feminineArticlePlural], categoryByKey: lesson4CategoryByKey },
  { lesson: 5, vocabularyKey: keys.lesson5Vocabulary, vocabularyDeck: "lesson5Vocabulary", grammarDeck: "lesson5Grammar", endingKeys: [keys.firstDeclensionEndingsShortAlphaAs, keys.firstDeclensionEndingsShortAlphaEta], categoryByKey: lesson5CategoryByKey },
  { lesson: 6, vocabularyKey: keys.lesson6Vocabulary, vocabularyDeck: "lesson6Vocabulary", grammarDeck: "lesson6Grammar", endingKeys: [keys.futureActiveIndicativeEndings, keys.futureActiveInfinitiveEndings], categoryByKey: lesson6CategoryByKey },
  { lesson: 7, vocabularyKey: keys.lesson7Vocabulary, vocabularyDeck: "lesson7Vocabulary", grammarDeck: "lesson7Grammar", endingKeys: [keys.secondDeclensionMasculineEndings, keys.masculineArticleSingular, keys.masculineArticlePlural], categoryByKey: lesson7CategoryByKey },
  { lesson: 8, vocabularyKey: keys.lesson8Vocabulary, vocabularyDeck: "lesson8Vocabulary", grammarDeck: "lesson8Grammar", endingKeys: [keys.secondDeclensionNeuterEndings, keys.neuterArticleSingular, keys.neuterArticlePlural, keys.adjectiveMasculineEndings, keys.adjectiveFeminineEndings, keys.adjectiveNeuterEndings], categoryByKey: lesson8CategoryByKey },
  { lesson: 9, vocabularyKey: keys.lesson9Vocabulary, vocabularyDeck: "lesson9Vocabulary", grammarDeck: "lesson9Grammar", endingKeys: [keys.firstDeclensionMasculineEndings], categoryByKey: lesson9CategoryByKey },
  { lesson: 10, vocabularyKey: keys.lesson10Vocabulary, vocabularyDeck: "lesson10Vocabulary", grammarDeck: "lesson10Grammar", endingKeys: [keys.imperfectActiveIndicativeEndings], categoryByKey: lesson10CategoryByKey },
  { lesson: 11, vocabularyKey: keys.lesson11Vocabulary, vocabularyDeck: "lesson11Vocabulary", grammarDeck: "lesson11Grammar", endingKeys: [keys.presentMiddlePassiveIndicativeEndings, keys.presentMiddlePassiveInfinitiveEndings, keys.futureMiddleIndicativeEndings, keys.futureMiddleInfinitiveEndings, keys.imperfectMiddlePassiveIndicativeEndings, keys.presentMiddlePassiveImperativeEndings], categoryByKey: lesson11CategoryByKey },
  { lesson: 12, vocabularyKey: keys.lesson12Vocabulary, vocabularyDeck: "lesson12Vocabulary", grammarDeck: "lesson12Grammar", endingKeys: [keys.eimiPresentActiveIndicativeForms, keys.eimiFutureMiddleIndicativeForms, keys.eimiImperfectActiveIndicativeForms, keys.eimiPresentActiveImperativeForms, keys.eimiPresentActiveInfinitiveForm, keys.eimiFutureMiddleInfinitiveForm], categoryByKey: lesson12CategoryByKey },
  { lesson: 13, vocabularyKey: keys.lesson13Vocabulary, vocabularyDeck: "lesson13Vocabulary", grammarDeck: "lesson13Grammar", endingKeys: [keys.hodeSingularForms, keys.hodePluralForms, keys.houtosSingularForms, keys.houtosPluralForms, keys.ekeinosSingularForms, keys.ekeinosPluralForms], categoryByKey: lesson13CategoryByKey },
  { lesson: 14, vocabularyKey: keys.lesson14Vocabulary, vocabularyDeck: "lesson14Vocabulary", grammarDeck: "lesson14Grammar", endingKeys: [keys.firstPersonForms, keys.secondPersonForms, keys.autosSingularForms], categoryByKey: lesson14CategoryByKey },
  { lesson: 15, vocabularyKey: keys.lesson15Vocabulary, vocabularyDeck: "lesson15Vocabulary", contractionDeck: "lesson15Contractions", contractionKey: keys.lesson15Contractions, endingKeys: [], categoryByKey: new Map() },
  { lesson: 16, vocabularyKey: keys.lesson16Vocabulary, vocabularyDeck: "lesson16Vocabulary", grammarDeck: "lesson16Grammar", endingKeys: [keys.thirdDeclensionMasculineFeminineEndings, keys.thirdDeclensionNeuterEndings], categoryByKey: lesson16CategoryByKey },
  { lesson: 17, vocabularyKey: keys.lesson17Vocabulary, vocabularyDeck: "lesson17Vocabulary", grammarDeck: "lesson17Grammar", endingKeys: [keys.lesson17EpsilonSigmaMF, keys.lesson17EpsilonSigmaN, keys.lesson17AlphaSigmaN, keys.lesson17OmicronSigmaF, keys.lesson17AdjectiveNasalMF, keys.lesson17AdjectiveNasalN, keys.lesson17AdjectiveSigmaMF, keys.lesson17AdjectiveSigmaN], categoryByKey: lesson17CategoryByKey },
  { lesson: 18, vocabularyKey: keys.lesson18Vocabulary, vocabularyDeck: "lesson18Vocabulary", grammarDeck: "lesson18Grammar", endingKeys: [keys.lesson18AoristActiveIndicative, keys.lesson18AoristMiddleIndicative, keys.lesson18AoristActiveInfinitive, keys.lesson18AoristMiddleInfinitive, keys.lesson18AoristActiveImperative, keys.lesson18AoristMiddleImperative], categoryByKey: lesson18CategoryByKey },
  { lesson: 19, vocabularyKey: keys.lesson19Vocabulary, vocabularyDeck: "lesson19Vocabulary", grammarDeck: "lesson19Grammar", endingKeys: [keys.lesson19AoristActiveIndicative, keys.lesson19AoristMiddleIndicative, keys.lesson19AoristActiveInfinitive, keys.lesson19AoristMiddleInfinitive, keys.lesson19AoristActiveImperative, keys.lesson19AoristMiddleImperative, keys.lesson19ReflexiveFirst, keys.lesson19ReflexiveFirstPlural, keys.lesson19ReflexiveSecond, keys.lesson19ReflexiveSecondPlural, keys.lesson19ReflexiveThird, keys.lesson19ReflexiveThirdPlural], categoryByKey: lesson19CategoryByKey },
  { lesson: 20, vocabularyKey: keys.lesson20Vocabulary, vocabularyDeck: "lesson20Vocabulary", grammarDeck: "lesson20Grammar", endingKeys: [keys.lesson20PerfectActiveIndicative, keys.lesson20PerfectActiveInfinitive, keys.lesson20PluperfectActiveIndicative], categoryByKey: lesson20CategoryByKey },
  { lesson: 21, vocabularyKey: keys.lesson21Vocabulary, vocabularyDeck: "lesson21Vocabulary", grammarDeck: "lesson21Grammar", endingKeys: [keys.lesson21InterrogativePronoun, keys.lesson21InterrogativePronounPlural], categoryByKey: lesson21CategoryByKey },
  { lesson: 22, vocabularyKey: keys.lesson22Vocabulary, vocabularyDeck: "lesson22Vocabulary", grammarDeck: "lesson22Grammar", endingKeys: [keys.lesson22PerfectMiddlePassiveIndicative, keys.lesson22PerfectMiddlePassiveInfinitive, keys.lesson22PluperfectMiddlePassiveIndicative], categoryByKey: lesson22CategoryByKey },
  { lesson: 23, vocabularyKey: keys.lesson23Vocabulary, vocabularyDeck: "lesson23Vocabulary", grammarDeck: "lesson23Grammar", endingKeys: [keys.lesson23Chart1, keys.lesson23Chart2, keys.lesson23Chart3, keys.lesson23Chart4, keys.lesson23Chart5, keys.lesson23Chart6], categoryByKey: lesson23CategoryByKey },
  { lesson: 24, vocabularyKey: keys.lesson24Vocabulary, vocabularyDeck: "lesson24Vocabulary", grammarDeck: "lesson24Grammar", endingKeys: [keys.lesson24Chart1, keys.lesson24Chart2, keys.lesson24Chart3, keys.lesson24Chart4, keys.lesson24Chart5, keys.lesson24Chart6, keys.lesson24Chart7, keys.lesson24Chart8, keys.lesson24Chart9, keys.lesson24Chart10], categoryByKey: lesson24CategoryByKey },
];

const lessonVocabularyKeys = lessonConfigs.map((config) => config.vocabularyKey);
const newTestamentVocabularyKeys = NEW_TESTAMENT_FREQUENCY_GROUPS.map((group) => group.key);
const allVocabularyKeys: string[] = [...lessonVocabularyKeys];
const allEndingKeys = lessonConfigs.flatMap((config) => [...config.endingKeys]);
const allGrammarRuleKeys = greekGrammarRuleLessons.map(greekGrammarRuleKey);
const allContractionKeys = lessonConfigs.flatMap((config) => config.contractionKey ? [config.contractionKey] : []);
const greekLessonKeys: string[] = [...lesson1Keys, ...lesson2Keys, ...lessonVocabularyKeys, ...allEndingKeys, ...allContractionKeys, keys.lesson6LetterChanges, keys.temporalAugments, ...greekGrammarRuleLessons.map(greekGrammarRuleKey)];
const defaultKeys: string[] = [...greekLessonKeys];
const allKeys: string[] = [...defaultKeys, ...newTestamentVocabularyKeys];

function updateSet(current: Set<string>, values: readonly string[], checked: boolean) {
  const next = new Set(current);
  for (const value of values) checked ? next.add(value) : next.delete(value);
  return next;
}

function groupState(selected: Set<string>, values: readonly string[]) {
  const selectedCount = values.filter((value) => selected.has(value)).length;
  return { checked: values.length > 0 && selectedCount === values.length, mixed: selectedCount > 0 && selectedCount < values.length, selectedCount };
}

function keyForCategory(map: ReadonlyMap<string, string>, category?: string) {
  if (!category) return null;
  return [...map.entries()].find(([, value]) => value === category)?.[0] ?? null;
}

function chartColumns(card: StudyCard) {
  const columns = card.metadata?.chartColumns;
  return Array.isArray(columns) ? columns.filter((value): value is string => typeof value === "string") : [];
}

function chartRows(card: StudyCard): GreekChartRow[] {
  const rows = card.metadata?.chartRows;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const value = row as { label?: unknown; cells?: unknown };
    if (typeof value.label !== "string" || !Array.isArray(value.cells) || !value.cells.every((cell) => typeof cell === "string")) return [];
    return [{ label: value.label, cells: value.cells as string[] }];
  });
}

function GreekSourceFooter({card}: {card:StudyCard}) {
  const raw = typeof card.metadata?.sourceRef === "string" ? card.metadata.sourceRef : "";
  const ref = grotonSourceReference(raw, Number(card.metadata?.lesson ?? 0));
  if (!raw) return (card.deckId === "greek-i" || card.deckId.startsWith("alpha-omega-")) ? <span className="answer-notes groton-source-footer">Groton section missing — verification needed</span> : null;
  return <span className="answer-notes groton-source-footer" style={{display:"block",textAlign:"center",fontSize:".78rem",marginTop:".4rem"}} title={raw}>
    {ref?.label ?? raw}{ref?.qualifier && ref.qualifier !== "Section confirmed; Greek transcription not fully checked against print" && <span style={{display:"block",fontSize:".72rem"}}>{ref.qualifier}</span>}
  </span>;
}

function GreekEndingChart({ card }: { card: StudyCard }) {
  const columns = chartColumns(card), rows = chartRows(card);
  const lesson = Number(card.metadata?.lesson ?? 0);
  const explicitRowHeader = typeof card.metadata?.rowHeaderLabel === "string" ? card.metadata.rowHeaderLabel : "";
  const firstColumnLabel = explicitRowHeader || (lesson === 3 || lesson === 6 || lesson === 10 || lesson === 11 || lesson === 12 ? (columns.length === 1 ? "Form" : "Person") : "Case");
  return <div className="chart-scroll">
    <table className="henle-chart">
      <thead><tr><th scope="col">{firstColumnLabel}</th>{columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th>{row.cells.map((cell, index) => <td key={`${row.label}-${columns[index] ?? index}`}><strong className="greek-front compact-greek">{cell}</strong></td>)}</tr>)}</tbody>
    </table>
    {card.metadata?.pronunciationText !== undefined && <ClassicalGreekAudio assetId={card.id} label={card.category ?? "Greek endings"} />}
    {typeof card.metadata?.usageNote === "string" && <span className="answer-notes" style={{whiteSpace:"pre-line"}}>{card.metadata.usageNote}</span>}
    <GreekSourceFooter card={card} />
  </div>;
}

function GreekCardAudio({ card }: { card: StudyCard }) {
  if (card.metadata?.audioDisabled) return null;
  return <ClassicalGreekAudio assetId={card.id} label={card.front} />;
}

function deckList(decks: LoadedDecks) {
  return [
    decks.foundation,
    decks.grammarRules,
    decks.newTestamentVocabulary,
    ...lessonConfigs.flatMap((config) => [decks[config.vocabularyDeck], ...(config.grammarDeck ? [decks[config.grammarDeck]] : []), ...(config.contractionDeck ? [decks[config.contractionDeck]] : [])]),
  ];
}

export function GreekPage() {
  return <StudyWorkspaces language="greek">{props => <GreekWorkspacePage {...props}/>}</StudyWorkspaces>;
}
function GreekWorkspacePage({workspace, storage, controls}: {workspace:StudyWorkspace;storage:WorkspaceStorage;controls:WorkspaceReactNode}) {
  const { value: decks, error } = useAsync(async () => {
    const [grammarRules, foundation, lesson3Vocabulary, lesson3Grammar, lesson4Vocabulary, lesson4Grammar, lesson5Vocabulary, lesson5Grammar, lesson6Vocabulary, lesson6Grammar, lesson7Vocabulary, lesson7Grammar, lesson8Vocabulary, lesson8Grammar, lesson9Vocabulary, lesson9Grammar, lesson10Vocabulary, lesson10Grammar, lesson11Vocabulary, lesson11Grammar, lesson12Vocabulary, lesson12Grammar, lesson13Vocabulary, lesson13Grammar, lesson14Vocabulary, lesson14Grammar, lesson15Vocabulary, lesson15Contractions, lesson16Vocabulary, lesson16Grammar, lesson17Vocabulary, lesson17Grammar, lesson18Vocabulary, lesson18Grammar, lesson19Vocabulary, lesson19Grammar, lesson20Vocabulary, lesson20Grammar, lesson21Vocabulary, lesson21Grammar, lesson22Vocabulary, lesson22Grammar, lesson23Vocabulary, lesson23Grammar, lesson24Vocabulary, lesson24Grammar, newTestamentVocabulary] = await Promise.all([
      loadGreekGrammarRulesDeck(),
      loadGreekDeck(),
      loadGreekLesson3VocabularyDeck(), loadGreekLesson3GrammarDeck(),
      loadGreekLesson4VocabularyDeck(), loadGreekLesson4GrammarDeck(),
      loadGreekLesson5VocabularyDeck(), loadGreekLesson5GrammarDeck(),
      loadGreekLesson6VocabularyDeck(), loadGreekLesson6GrammarDeck(),
      loadGreekLesson7VocabularyDeck(), loadGreekLesson7GrammarDeck(),
      loadGreekLesson8VocabularyDeck(), loadGreekLesson8GrammarDeck(),
      loadGreekLesson9VocabularyDeck(), loadGreekLesson9GrammarDeck(),
      loadGreekLesson10VocabularyDeck(), loadGreekLesson10GrammarDeck(),
      loadGreekLesson11VocabularyDeck(), loadGreekLesson11GrammarDeck(),
      loadGreekLesson12VocabularyDeck(), loadGreekLesson12GrammarDeck(),
      loadGreekLesson13VocabularyDeck(), loadGreekLesson13GrammarDeck(),
      loadGreekLesson14VocabularyDeck(), loadGreekLesson14GrammarDeck(),
      loadGreekLesson15VocabularyDeck(), loadGreekLesson15ContractionsDeck(),
      loadGreekLesson16VocabularyDeck(), loadGreekLesson16GrammarDeck(),
      loadGreekLesson17VocabularyDeck(), loadGreekLesson17GrammarDeck(),
      loadGreekLesson18VocabularyDeck(), loadGreekLesson18GrammarDeck(),
      loadGreekLesson19VocabularyDeck(), loadGreekLesson19GrammarDeck(),
      loadGreekLesson20VocabularyDeck(), loadGreekLesson20GrammarDeck(),
      loadGreekLesson21VocabularyDeck(), loadGreekLesson21GrammarDeck(),
      loadGreekLesson22VocabularyDeck(), loadGreekLesson22GrammarDeck(),
      loadGreekLesson23VocabularyDeck(), loadGreekLesson23GrammarDeck(),
      loadGreekLesson24VocabularyDeck(), loadGreekLesson24GrammarDeck(),
      loadGreekNewTestamentVocabularyDeck(),
    ]);
    return { grammarRules, foundation, lesson3Vocabulary, lesson3Grammar, lesson4Vocabulary, lesson4Grammar, lesson5Vocabulary, lesson5Grammar, lesson6Vocabulary, lesson6Grammar, lesson7Vocabulary, lesson7Grammar, lesson8Vocabulary, lesson8Grammar, lesson9Vocabulary, lesson9Grammar, lesson10Vocabulary, lesson10Grammar, lesson11Vocabulary, lesson11Grammar, lesson12Vocabulary, lesson12Grammar, lesson13Vocabulary, lesson13Grammar, lesson14Vocabulary, lesson14Grammar, lesson15Vocabulary, lesson15Contractions, lesson16Vocabulary, lesson16Grammar, lesson17Vocabulary, lesson17Grammar, lesson18Vocabulary, lesson18Grammar, lesson19Vocabulary, lesson19Grammar, lesson20Vocabulary, lesson20Grammar, lesson21Vocabulary, lesson21Grammar, lesson22Vocabulary, lesson22Grammar, lesson23Vocabulary, lesson23Grammar, lesson24Vocabulary, lesson24Grammar, newTestamentVocabulary } satisfies LoadedDecks;
  }, []);
  const { user } = useAuth();
  const savedCards = useSavedCards("greek", user);
  const excludedCards = useCardExclusions("greek", storage);
  const [searchParams] = useSearchParams();
  const [initialReviewSetup] = useState(() => loadLocalStudyReviewSetup("greek", storage));
  const [direction, setDirection] = useState<StudyDirection>(initialReviewSetup.direction);
  const [reviewMode, setReviewMode] = useState<SelectionMode>(initialReviewSetup.reviewMode);
  const [adaptiveStrength, setAdaptiveStrength] = useState<1 | 2 | 3>(initialReviewSetup.adaptiveStrength);
  const [selected, setSelected] = useState<Set<string>>(() => loadGreekFilterSelection(workspaceScope(workspace) ? [] : defaultKeys, storage, allKeys));
  const [includeSavedCards, setIncludeSavedCards] = useState(() => loadIncludeSavedCards("greek", storage));
  const translationVocab = useTranslationVocabStudy("greek", user, direction, excludedCards, storage);
  const resumeSession = useMemo(() => {
    const id = searchParams.get("session"), startedAt = Number(searchParams.get("sessionStartedAt"));
    return id && Number.isFinite(startedAt) && startedAt > 0 ? { id, startedAt } : null;
  }, [searchParams]);

  useEffect(() => { saveGreekFilterSelection(selected, storage); }, [selected]);
  useEffect(() => { saveIncludeSavedCards("greek", includeSavedCards, storage); }, [includeSavedCards]);
  useEffect(() => { saveLocalStudyReviewSetup("greek", { direction, reviewMode, adaptiveStrength }, storage); }, [direction, reviewMode, adaptiveStrength]);

  const cloudSettings = useSyncedStudySettings("greek", user, {
    version: 1,
    selectedKeys: [...selected].sort(),
    excludedCardRefs: [...excludedCards.refs].sort(),
    includeSavedCards,
    translationVocabEnabled: translationVocab.enabled,
    direction,
    reviewMode,
    adaptiveStrength,
  }, (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    const stored = value as Record<string, unknown>;
    const keysFromCloud = validStringList(stored.selectedKeys);
    if (keysFromCloud) setSelected(new Set(migrateGreekPronounSelection(keysFromCloud).filter((key) => allKeys.includes(key))));
    const exclusions = restoreCardExclusions(stored.excludedCardRefs);
    if (exclusions) excludedCards.replace(exclusions);
    if (typeof stored.includeSavedCards === "boolean") setIncludeSavedCards(stored.includeSavedCards);
    if (typeof stored.translationVocabEnabled === "boolean") translationVocab.setEnabled(stored.translationVocabEnabled);
    const setup = normalizeStudyReviewSetup(stored);
    setDirection(setup.direction);
    setReviewMode(setup.reviewMode);
    setAdaptiveStrength(setup.adaptiveStrength);
  }, workspaceScope(workspace));

  function groupKeyForCard(sourceDeck: DeckDefinition, card: StudyCard) {
    if (!decks) return null;
    if (sourceDeck.id === decks.grammarRules.id) return greekGrammarRuleKey(Number(card.metadata?.lesson));
    if (sourceDeck.id === decks.foundation.id) {
      if (card.category === categories.uppercase) return keys.uppercase;
      if (card.category === categories.lowercase) return keys.lowercase;
      if (card.category === categories.punctuation) return keys.punctuation;
      if (card.category === categories.letterTypes) return keys.letterTypes;
      if (card.category === categories.breathings) return keys.breathings;
      if (card.category === categories.accents) return keys.accents;
      if (card.category === categories.accentRules) return keys.accentRules;
      return null;
    }
    if (sourceDeck.id === decks.newTestamentVocabulary.id) return newTestamentFrequencyGroupForCard(card)?.key ?? null;
    for (const config of lessonConfigs) {
      if (sourceDeck.id === decks[config.vocabularyDeck].id) return config.vocabularyKey;
      if (config.grammarDeck && sourceDeck.id === decks[config.grammarDeck].id) return keyForCategory(config.categoryByKey, card.category);
      if (config.contractionDeck && sourceDeck.id === decks[config.contractionDeck].id) return config.contractionKey ?? null;
    }
    return null;
  }

  function cardsForGroupKeys(values: readonly string[]) {
    if (!decks) return [];
    const allowed = new Set(values);
    return deckList(decks).flatMap((sourceDeck) => sourceDeck.cards.flatMap((card) => {
      const key = groupKeyForCard(sourceDeck, card);
      return key && allowed.has(key) ? [{ deckId: sourceDeck.id, cardId: card.id }] : [];
    }));
  }

  function groupSelectionState(values: readonly string[]) {
    const base = groupState(selected, values);
    const allowed = new Set(values);
    const cards = decks ? deckList(decks).flatMap(sourceDeck => sourceDeck.cards.filter(card => allowed.has(groupKeyForCard(sourceDeck, card) ?? "")).map(card => ({sourceDeck,card}))) : [];
    const selectedCardCount = cards.filter(({sourceDeck,card}) => exactCardSelected(sourceDeck,card)).length;
    return cards.length ? { ...base, checked: selectedCardCount === cards.length, mixed: selectedCardCount > 0 && selectedCardCount < cards.length } : base;
  }

  function changeGroups(values: readonly string[], checked: boolean) {
    setSelected((current) => updateSet(current, values, checked));
    if (checked) excludedCards.setMany(cardsForGroupKeys(values), false);
  }

  function exactCardSelected(sourceDeck: DeckDefinition, card: StudyCard) {
    const key = groupKeyForCard(sourceDeck, card);
    return Boolean(key && selected.has(key) && !excludedCards.isExcluded(sourceDeck.id, card.id));
  }

  function changeExactCard(sourceDeck: DeckDefinition, card: StudyCard, checked: boolean) {
    const key = groupKeyForCard(sourceDeck, card);
    if (!key) return;
    if (!checked) {
      excludedCards.exclude(sourceDeck.id, card.id);
      return;
    }
    if (!selected.has(key)) {
      setSelected((current) => new Set(current).add(key));
      const groupCards = sourceDeck.cards.filter((item) => groupKeyForCard(sourceDeck, item) === key);
      excludedCards.setMany(groupCards.map((item) => ({ deckId: sourceDeck.id, cardId: item.id })), true);
    }
    excludedCards.restore(sourceDeck.id, card.id);
  }

  function changeSavedCards(checked: boolean) {
    setIncludeSavedCards(checked);
    if (!checked) return;
    excludedCards.setMany(savedCardEntries.map(({ sourceDeck, card }) => ({ deckId: sourceDeck.id, cardId: card.id })), false);
  }

  function changeSavedCardEntries(keys: readonly string[], checked: boolean) {
    const targets = new Set(keys);
    const entries = savedCardEntries.filter(item => targets.has(item.key));
    if (!entries.length) return;
    if (checked && !includeSavedCards) {
      setIncludeSavedCards(true);
      excludedCards.setMany(savedCardEntries.map(({ sourceDeck, card }) => ({ deckId: sourceDeck.id, cardId: card.id })), true);
    }
    excludedCards.setMany(entries.map(({ sourceDeck, card }) => ({ deckId: sourceDeck.id, cardId: card.id })), !checked);
  }

  function changeSavedCardEntry(key: string, checked: boolean) {
    changeSavedCardEntries([key], checked);
  }

  const foundationCards = useMemo(() => decks?.foundation.cards.filter((card) => {
    if (excludedCards.refs.has(savedCardRef(decks.foundation.id, card.id))) return false;
    const key = groupKeyForCard(decks.foundation, card);
    return Boolean(key && selected.has(key));
  }) ?? [], [decks, excludedCards.refs, selected]);

  const lessonCardSets = useMemo(() => {
    if (!decks) return [];
    return lessonConfigs.map((config) => {
      const vocabularyDeck = decks[config.vocabularyDeck];
      const grammarDeck = config.grammarDeck ? decks[config.grammarDeck] : null;
      const contractionDeck = config.contractionDeck ? decks[config.contractionDeck] : null;
      const vocabularyCards = selected.has(config.vocabularyKey)
        ? vocabularyDeck.cards.filter((card) => !excludedCards.refs.has(savedCardRef(vocabularyDeck.id, card.id)))
        : [];
      const endingCards = (grammarDeck?.cards ?? []).filter((card) => {
        const key = keyForCategory(config.categoryByKey, card.category);
        return Boolean(key && selected.has(key) && !excludedCards.refs.has(savedCardRef(grammarDeck!.id, card.id)));
      });
      const contractionCards = contractionDeck && config.contractionKey && selected.has(config.contractionKey)
        ? contractionDeck.cards.filter((card) => !excludedCards.refs.has(savedCardRef(contractionDeck.id, card.id)))
        : [];
      return { config, vocabularyDeck, grammarDeck, contractionDeck, vocabularyCards, endingCards, contractionCards };
    });
  }, [decks, excludedCards.refs, selected]);

  const newTestamentCards = useMemo(() => {
    if (!decks) return [];
    return decks.newTestamentVocabulary.cards.filter((card) => {
      const key = newTestamentFrequencyGroupForCard(card)?.key;
      return Boolean(key && selected.has(key) && !excludedCards.refs.has(savedCardRef(decks.newTestamentVocabulary.id, card.id)));
    });
  }, [decks, excludedCards.refs, selected]);

  const savedCardEntries = useMemo(() => {
    if (!decks) return [];
    const seen = new Set<string>();
    return [...deckList(decks), translationVocab.deck].flatMap((sourceDeck) => sourceDeck.cards.flatMap((card) => {
      const key = savedCardRef(sourceDeck.id, card.id);
      const available = sourceDeck.id === translationVocab.deck.id || Boolean(groupKeyForCard(sourceDeck, card));
      if (!available || !savedCards.refs.has(key) || seen.has(key)) return [];
      seen.add(key);
      return [{ key, sourceDeck, card }];
    }));
  }, [decks, savedCards.refs, translationVocab.deck]);
  const savedCardFilterItems = useMemo<SavedCardFilterItem[]>(() => savedCardEntries.map(({ key, card, sourceDeck }) => ({
    key,
    category: savedCardCategory(card),
    source: sourceDeck.title,
    label: (card.rank ? "#" + card.rank + " · " : "") + card.front,
    checked: includeSavedCards && !excludedCards.refs.has(key),
  })), [excludedCards.refs, includeSavedCards, savedCardEntries]);

  const sources = useMemo(() => {
    if (!decks) return [];
    const next: StudySourceDefinition[] = [];
    if (foundationCards.length) next.push({ id: "lessons-1-2", label: "Lessons 1–2 foundations", deck: decks.foundation, cards: foundationCards, studyKey: direction, direction });
    for (const { config, vocabularyDeck, grammarDeck, contractionDeck, vocabularyCards, endingCards, contractionCards } of lessonCardSets) {
      if (vocabularyCards.length) next.push({ id: `lesson${config.lesson}-vocabulary`, label: `Lesson ${config.lesson} vocabulary`, deck: vocabularyDeck, cards: vocabularyCards, studyKey: direction, direction });
      if (grammarDeck && endingCards.length) next.push({ id: `lesson${config.lesson}-endings`, label: `Lesson ${config.lesson} endings`, deck: grammarDeck, cards: endingCards, studyKey: "forward", direction: "forward" });
      if (contractionDeck && contractionCards.length) next.push({ id: `lesson${config.lesson}-contractions`, label: `Lesson ${config.lesson} contractions`, deck: contractionDeck, cards: contractionCards, studyKey: "forward", direction: "forward" });
    }
    const selectedRules = decks.grammarRules.cards.filter(card => selected.has(greekGrammarRuleKey(Number(card.metadata?.lesson))) && !excludedCards.refs.has(savedCardRef(decks.grammarRules.id, card.id)));
    if (selectedRules.length) next.push({ id: "quiz-grammar-rules", label: "Grammar rules", deck: decks.grammarRules, cards: selectedRules, studyKey: "forward", direction: "forward" });
    if (newTestamentCards.length) next.push({ id: "new-testament-vocabulary", label: "New Testament Vocab (Kubo)", deck: decks.newTestamentVocabulary, cards: newTestamentCards, studyKey: direction, direction });
    if (translationVocab.source) next.push(translationVocab.source);

    if (includeSavedCards) {
      const alreadySelected = new Set(next.flatMap((source) => source.cards.map((card) => savedCardRef(source.deck.id, card.id))));
      const appendSaved = (id: string, sourceDeck: DeckDefinition, studyKey: string, sourceDirection: StudyDirection, allowed: (card: StudyCard) => boolean) => {
        const cards = sourceDeck.cards.filter((card) => {
          const ref = savedCardRef(sourceDeck.id, card.id);
          return allowed(card) && savedCards.refs.has(ref) && !excludedCards.refs.has(ref) && !alreadySelected.has(ref);
        });
        if (!cards.length) return;
        next.push({ id, label: "Saved Cards", deck: sourceDeck, cards, studyKey, direction: sourceDirection });
        cards.forEach((card) => alreadySelected.add(savedCardRef(sourceDeck.id, card.id)));
      };
      appendSaved("saved-lessons-1-2", decks.foundation, direction, direction, (card) => Boolean(groupKeyForCard(decks.foundation, card)));
      for (const { config, vocabularyDeck, grammarDeck, contractionDeck } of lessonCardSets) {
        appendSaved(`saved-lesson${config.lesson}-vocabulary`, vocabularyDeck, direction, direction, () => true);
        if (grammarDeck) appendSaved(`saved-lesson${config.lesson}-endings`, grammarDeck, "forward", "forward", (card) => Boolean(keyForCategory(config.categoryByKey, card.category)));
        if (contractionDeck) appendSaved(`saved-lesson${config.lesson}-contractions`, contractionDeck, "forward", "forward", () => true);
      }
      appendSaved("saved-quiz-grammar-rules", decks.grammarRules, "forward", "forward", () => true);
      appendSaved("saved-new-testament-vocabulary", decks.newTestamentVocabulary, direction, direction, () => true);
      appendSaved("saved-translation-helper-vocab", translationVocab.deck, direction, direction, () => true);
    }
    return next;
  }, [decks, direction, excludedCards.refs, foundationCards, includeSavedCards, lessonCardSets, newTestamentCards, savedCards.refs, selected, translationVocab.deck, translationVocab.source]);

  const selectedCards = useMemo(() => sources.flatMap((source) => source.cards), [sources]);
  const currentlySelectedItems = useMemo<SelectedCardPanelItem[]>(() => {
    const seen = new Set<string>();
    return sources.flatMap((source) => source.cards.flatMap((card) => {
      const key = savedCardRef(source.deck.id, card.id);
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ key, deckId: source.deck.id, cardId: card.id, label: (card.rank ? "#" + card.rank + " · " : "") + card.front }];
    }));
  }, [sources]);
  const virtualDeck = useMemo<DeckDefinition>(() => ({
    id: "greek-study-app",
    slug: "greek",
    title: "Greek",
    eyebrow: "Endings · vocabulary",
    description: "Greek vocabulary and ending charts while preserving each source's progress.",
    language: "greek",
    cards: selectedCards,
    supportsReverse: true,
  }), [selectedCards]);
  const savedSelectionKey = includeSavedCards ? [...savedCards.refs].sort().join(",") : "off";
  const resetKey = `${direction}|${[...selected].sort().join("|")}|saved:${savedSelectionKey}|translation:${translationVocab.signature}|excluded:${excludedCards.signature}`;

  const vocabularyState = groupSelectionState(allVocabularyKeys);
  const newTestamentState = groupSelectionState(newTestamentVocabularyKeys);
  const selectedNewTestamentCount = decks?.newTestamentVocabulary.cards.filter((card) => exactCardSelected(decks.newTestamentVocabulary, card)).length ?? 0;
  const endingsState = groupSelectionState(allEndingKeys);
  const grammarRulesState = groupSelectionState(allGrammarRuleKeys);
  const lesson1State = groupSelectionState(lesson1Keys);
  const alphabetState = groupSelectionState(alphabetKeys);
  const lesson2State = groupSelectionState(lesson2Keys);
  const greekLessonsState = groupSelectionState(greekLessonKeys);
  const countFoundation = (category: string) => decks?.foundation.cards.filter((card) => card.category === category).length ?? 0;
  function exactGroup(sourceDeck: DeckDefinition, title:string, key:string, cards:readonly StudyCard[], labelForCard?:(card:StudyCard,index:number)=>string) {
    return <ExactCardGroup key={key} title={title} cards={cards} isSelected={card=>exactCardSelected(sourceDeck,card)} onCardChange={(card,checked)=>changeExactCard(sourceDeck,card,checked)} onGroupChange={checked=>changeGroups([key],checked)} labelForCard={labelForCard}/>;
  }

  function renderGrammarGroups(config: LessonConfig, grammarDeck: DeckDefinition) {
    const groups = greekGrammarMenuGroups(config.lesson, config.endingKeys.map(key => ({ key, category: config.categoryByKey.get(key)! })));
    return groups.map(group => {
      if (!group.family) {
        const {key,category}=group.entries[0];
        const cards=grammarDeck.cards.filter(card=>card.category===category);
        return exactGroup(grammarDeck,category,key,cards,card=>card.front);
      }
      const groupKeys=group.entries.map(entry=>entry.key);
      const entries=group.entries.flatMap(entry=>{
        const cards=grammarDeck.cards.filter(card=>card.category===entry.category);
        return cards.map(card=>({card,label:cards.length===1?entry.label:card.front}));
      });
      const selectedCount=entries.filter(({card})=>exactCardSelected(grammarDeck,card)).length;
      return <FilterDisclosure key={groupKeys.join("|")} title={group.title} nested count={entries.length} summary={`${selectedCount} of ${entries.length} selected`} checked={entries.length>0&&selectedCount===entries.length} mixed={selectedCount>0&&selectedCount<entries.length} onCheckedChange={checked=>changeGroups(groupKeys,checked)}>
        {entries.map(({card,label})=><FilterCheckbox key={card.id} label={label} checked={exactCardSelected(grammarDeck,card)} onChange={checked=>changeExactCard(grammarDeck,card,checked)}/>)}
      </FilterDisclosure>;
    });
  }

  return <main className="page-shell study-page">
    <div className="study-page-heading"><div><h1>Greek</h1></div></div>
    {controls}
    {!user && <div className="guest-banner"><span>You are studying as a guest. Progress stays on this device.</span><Link to="/account">Sign in to sync</Link></div>}
    {(error || savedCards.error || translationVocab.error) && <div className="inline-alert">{error ?? savedCards.error ?? translationVocab.error}</div>}

    {decks && <StudyFilterMenu summary={`${selectedCards.length} cards in the current pool`}>
      <FilterSection title="Study direction" description="Forward and Reverse keep separate review histories, mastery, timing, and scheduling.">
        <FilterDirectionControl direction={direction} onChange={setDirection} />
      </FilterSection>
      <FilterSection title="Quick select" onAll={() => { setSelected(new Set(allKeys)); excludedCards.clear(); setIncludeSavedCards(true); translationVocab.selectAll(); }} onNone={() => { setSelected(new Set()); setIncludeSavedCards(false); translationVocab.selectNone(); }}>
        <SavedCardsFilter items={savedCardFilterItems} ready={savedCards.ready} onAllChange={changeSavedCards} onItemChange={changeSavedCardEntry} onItemsChange={changeSavedCardEntries} />
        <FilterDisclosure title="All Lesson Vocabulary" checked={vocabularyState.checked} mixed={vocabularyState.mixed} onCheckedChange={checked=>changeGroups(allVocabularyKeys,checked)}>
          {lessonConfigs.map(config=>{const sourceDeck=decks[config.vocabularyDeck];return exactGroup(sourceDeck,`Lesson ${config.lesson} Vocabulary`,config.vocabularyKey,sourceDeck.cards);})}
        </FilterDisclosure>
        <FilterDisclosure title="All Endings" checked={endingsState.checked} mixed={endingsState.mixed} onCheckedChange={checked=>changeGroups(allEndingKeys,checked)}>
          {lessonConfigs.filter(config=>config.grammarDeck&&config.endingKeys.length).map(config=>{const sourceDeck=decks[config.grammarDeck!],state=groupSelectionState(config.endingKeys);return <FilterDisclosure key={config.lesson} title={`Lesson ${config.lesson}`} nested checked={state.checked} mixed={state.mixed} onCheckedChange={checked=>changeGroups(config.endingKeys,checked)}>{renderGrammarGroups(config,sourceDeck)}</FilterDisclosure>;})}
        </FilterDisclosure>
        <FilterDisclosure title="All Grammar Rules" count={decks.grammarRules.cards.length} checked={grammarRulesState.checked} mixed={grammarRulesState.mixed} onCheckedChange={checked=>changeGroups(allGrammarRuleKeys,checked)}>
          {greekGrammarRuleLessons.map(lesson=>exactGroup(decks.grammarRules, `Lesson ${lesson}`, greekGrammarRuleKey(lesson), decks.grammarRules.cards.filter(card=>card.metadata?.lesson===lesson), card=>card.front))}
        </FilterDisclosure>
      </FilterSection>

      <TranslationVocabDeckFilter study={translationVocab} />

      <FilterDisclosure title="New Testament Vocab (Kubo)" expansionControls summary={`${selectedNewTestamentCount} of ${decks.newTestamentVocabulary.cards.length} words selected`} count={decks.newTestamentVocabulary.cards.length} checked={newTestamentState.checked} mixed={newTestamentState.mixed} onCheckedChange={(checked) => changeGroups(newTestamentVocabularyKeys, checked)}>
        {NEW_TESTAMENT_FREQUENCY_GROUPS.map((group) => {
          const cards = decks.newTestamentVocabulary.cards.filter((card) => card.metadata?.frequencyGroupKey === group.key);
          const state = groupSelectionState([group.key]);
          const selectedCount = cards.filter((card) => exactCardSelected(decks.newTestamentVocabulary, card)).length;
          return <FilterDisclosure key={group.key} title={group.label} summary={`${selectedCount} of ${cards.length} selected`} count={cards.length} nested checked={state.checked} mixed={state.mixed} onCheckedChange={(checked) => changeGroups([group.key], checked)}>
            {cards.map((card) => <FilterCheckbox key={card.id} label={`#${card.rank} · ${card.front} — ${oneWordVocabularyGloss(card.back)}`} checked={exactCardSelected(decks.newTestamentVocabulary, card)} onChange={(checked) => changeExactCard(decks.newTestamentVocabulary, card, checked)} />)}
          </FilterDisclosure>;
        })}
      </FilterDisclosure>

      <FilterDisclosure title="Greek Lessons (Groton)" expansionControls summary={`${greekLessonsState.selectedCount} of ${greekLessonKeys.length} groups selected`} checked={greekLessonsState.checked} mixed={greekLessonsState.mixed} onCheckedChange={(checked) => changeGroups(greekLessonKeys, checked)}>
      <FilterDisclosure title="Lesson 1" nested summary={`${lesson1State.selectedCount} of ${lesson1Keys.length} groups selected`} checked={lesson1State.checked} mixed={lesson1State.mixed} onCheckedChange={(checked) => changeGroups(lesson1Keys, checked)}>
        <FilterDisclosure title="Alphabet" summary={`${alphabetState.selectedCount} of ${alphabetKeys.length} cases selected`} count={countFoundation(categories.uppercase) + countFoundation(categories.lowercase)} nested checked={alphabetState.checked} mixed={alphabetState.mixed} onCheckedChange={(checked) => changeGroups(alphabetKeys, checked)}>
          <FilterSection title="Letter case">
            {exactGroup(decks.foundation,"Uppercase",keys.uppercase,decks.foundation.cards.filter(card=>card.category===categories.uppercase),card=>`${card.front} — ${card.metadata?.backTitle ?? ""}`)}
            {exactGroup(decks.foundation,"Lowercase",keys.lowercase,decks.foundation.cards.filter(card=>card.category===categories.lowercase),card=>`${card.front} — ${card.metadata?.backTitle ?? ""}`)}
          </FilterSection>
        </FilterDisclosure>
        <FilterDisclosure title="Letter types" nested count={countFoundation(categories.letterTypes)} summary={`${decks.foundation.cards.filter(card=>card.category===categories.letterTypes&&exactCardSelected(decks.foundation,card)).length} of ${countFoundation(categories.letterTypes)} selected`} checked={groupSelectionState([keys.letterTypes]).checked} mixed={groupSelectionState([keys.letterTypes]).mixed} onCheckedChange={checked=>changeGroups([keys.letterTypes],checked)}>
          {decks.foundation.cards.filter(card=>card.category===categories.letterTypes).map(card=><FilterCheckbox key={card.id} label={card.front} checked={exactCardSelected(decks.foundation,card)} onChange={checked=>changeExactCard(decks.foundation,card,checked)} />)}
        </FilterDisclosure>
        <FilterDisclosure title="Breathings" nested count={countFoundation(categories.breathings)} summary={`${decks.foundation.cards.filter(card=>card.category===categories.breathings&&exactCardSelected(decks.foundation,card)).length} of ${countFoundation(categories.breathings)} selected`} checked={groupSelectionState([keys.breathings]).checked} mixed={groupSelectionState([keys.breathings]).mixed} onCheckedChange={checked=>changeGroups([keys.breathings],checked)}>
          {decks.foundation.cards.filter(card=>card.category===categories.breathings).map(card=><FilterCheckbox key={card.id} label={card.id === "breathing-rough" || card.id === "breathing-smooth" ? `${card.front} — ${card.metadata?.backTitle}` : card.front} checked={exactCardSelected(decks.foundation,card)} onChange={checked=>changeExactCard(decks.foundation,card,checked)} />)}
        </FilterDisclosure>
        {exactGroup(decks.foundation,"Punctuation",keys.punctuation,decks.foundation.cards.filter(card=>card.category===categories.punctuation),card=>`${card.front} — ${card.metadata?.backTitle ?? ""}`)}
      </FilterDisclosure>

      <FilterDisclosure title="Lesson 2" nested summary={`${lesson2State.selectedCount} of ${lesson2Keys.length} groups selected`} checked={lesson2State.checked} mixed={lesson2State.mixed} onCheckedChange={(checked) => changeGroups(lesson2Keys, checked)}>
        <FilterDisclosure title="Accent marks" nested count={countFoundation(categories.accents)} summary={`${decks.foundation.cards.filter(card=>card.category===categories.accents&&exactCardSelected(decks.foundation,card)).length} of ${countFoundation(categories.accents)} selected`} checked={groupSelectionState([keys.accents]).checked} mixed={groupSelectionState([keys.accents]).mixed} onCheckedChange={checked=>changeGroups([keys.accents],checked)}>
          {decks.foundation.cards.filter(card=>card.category===categories.accents).map(card=><FilterCheckbox key={card.id} label={/^accent-[123]$/.test(card.id) ? `${card.front} — ${card.metadata?.backTitle}` : card.front} checked={exactCardSelected(decks.foundation,card)} onChange={checked=>changeExactCard(decks.foundation,card,checked)} />)}
        </FilterDisclosure>
        <FilterDisclosure title="Accent rules" nested count={countFoundation(categories.accentRules)} summary={`${decks.foundation.cards.filter(card=>card.category===categories.accentRules&&exactCardSelected(decks.foundation,card)).length} of ${countFoundation(categories.accentRules)} selected`} checked={groupSelectionState([keys.accentRules]).checked} mixed={groupSelectionState([keys.accentRules]).mixed} onCheckedChange={checked=>changeGroups([keys.accentRules],checked)}>
          {decks.foundation.cards.filter(card=>card.category===categories.accentRules).map(card=><FilterCheckbox key={card.id} label={card.front} checked={exactCardSelected(decks.foundation,card)} onChange={checked=>changeExactCard(decks.foundation,card,checked)} />)}
        </FilterDisclosure>
      </FilterDisclosure>

      {lessonCardSets.map(({ config, vocabularyDeck, grammarDeck, contractionDeck }) => {
        const ruleCards = decks.grammarRules.cards.filter(card => card.metadata?.lesson === config.lesson);
        const ruleKey = greekGrammarRuleKey(config.lesson);
        const lessonKeys = [config.vocabularyKey, ...(ruleCards.length ? [ruleKey] : []), ...config.endingKeys, ...(config.contractionKey ? [config.contractionKey] : []), ...(config.lesson === 6 ? [keys.lesson6LetterChanges] : []), ...(config.lesson === 10 ? [keys.temporalAugments] : [])];
        const lessonState = groupSelectionState(lessonKeys);
        const vocabularySelection = groupSelectionState([config.vocabularyKey]);
        const endingState = groupSelectionState(config.endingKeys);
        const contractionState = config.contractionKey ? groupSelectionState([config.contractionKey]) : null;
        const selectedContractionsCount = contractionDeck?.cards.filter((card) => exactCardSelected(contractionDeck, card)).length ?? 0;
        const selectedVocabularyCount = vocabularyDeck.cards.filter((card) => exactCardSelected(vocabularyDeck, card)).length;
        return <FilterDisclosure key={config.lesson} title={`Lesson ${config.lesson}`} nested summary={`${lessonState.selectedCount} of ${lessonKeys.length} groups selected`} checked={lessonState.checked} mixed={lessonState.mixed} onCheckedChange={(checked) => changeGroups(lessonKeys, checked)}>
          <FilterDisclosure title="Vocabulary" summary={`${selectedVocabularyCount} of ${vocabularyDeck.cards.length} words selected`} count={vocabularyDeck.cards.length} nested checked={vocabularySelection.checked} mixed={vocabularySelection.mixed} onCheckedChange={(checked) => changeGroups([config.vocabularyKey], checked)}>
            {vocabularyDeck.cards.map((card) => <FilterCheckbox key={card.id} label={`#${card.rank} · ${card.front} — ${oneWordVocabularyGloss(card.back)}`} checked={exactCardSelected(vocabularyDeck, card)} onChange={(checked) => changeExactCard(vocabularyDeck, card, checked)} />)}
          </FilterDisclosure>

          {ruleCards.length > 0 && exactGroup(decks.grammarRules, "Grammar rules", ruleKey, ruleCards, card => card.front)}
          {config.contractionKey && contractionDeck && contractionState && <FilterDisclosure title="Contractions" summary={`${selectedContractionsCount} of ${contractionDeck.cards.length} cards selected`} count={contractionDeck.cards.length} nested checked={contractionState.checked} mixed={contractionState.mixed} onCheckedChange={(checked) => changeGroups([config.contractionKey!], checked)}>
            {contractionDeck.cards.map((card) => <FilterCheckbox key={card.id} label={`#${card.rank} · ${card.front}`} checked={exactCardSelected(contractionDeck, card)} onChange={(checked) => changeExactCard(contractionDeck, card, checked)} />)}
          </FilterDisclosure>}

          {config.lesson === 6 && grammarDeck && <FilterDisclosure title="Letter Changes" nested count={grammarDeck.cards.filter(card => card.category === "Letter Change Results").length} summary={`${grammarDeck.cards.filter(card => card.category === "Letter Change Results" && exactCardSelected(grammarDeck, card)).length} of 3 selected`} checked={groupSelectionState([keys.lesson6LetterChanges]).checked} mixed={groupSelectionState([keys.lesson6LetterChanges]).mixed} onCheckedChange={checked => changeGroups([keys.lesson6LetterChanges], checked)}>
            {grammarDeck.cards.filter(card => card.category === "Letter Change Results").map(card => <FilterCheckbox key={card.id} label={card.front} checked={exactCardSelected(grammarDeck, card)} onChange={checked => changeExactCard(grammarDeck, card, checked)} />)}
          </FilterDisclosure>}
          {config.lesson === 10 && grammarDeck && exactGroup(grammarDeck,"Temporal Augments",keys.temporalAugments,grammarDeck.cards.filter(card=>card.category==="Temporal Augments"),card=>card.front)}
          {config.endingKeys.length > 0 && grammarDeck && <FilterDisclosure title={config.lesson === 19 ? "Endings & Pronoun Forms" : config.lesson === 21 ? "Pronoun Forms" : config.lesson === 23 ? "Relative Pronoun & πᾶς Forms" : "Endings"} summary={`${endingState.selectedCount} of ${config.endingKeys.length} selected`} count={config.endingKeys.length} nested checked={endingState.checked} mixed={endingState.mixed} onCheckedChange={(checked) => changeGroups(config.endingKeys, checked)}>
            {renderGrammarGroups(config,grammarDeck)}
          </FilterDisclosure>}
        </FilterDisclosure>;
      })}
      </FilterDisclosure>
    </StudyFilterMenu>}

    {cloudSettings.error && <div className="inline-alert">Study preferences were not synced: {cloudSettings.error}</div>}
    {decks && cloudSettings.ready && savedCards.ready && translationVocab.ready ? <SelectedCardsProvider items={currentlySelectedItems} onChange={(item, checked) => checked ? excludedCards.restore(item.deckId, item.cardId) : excludedCards.exclude(item.deckId, item.cardId)}><MultiSourceStudySession
          key={user?.id ?? "guest"}
      deck={virtualDeck}
      sources={sources}
      resetKey={resetKey}
      direction={direction}
      reviewMode={reviewMode}
      onReviewModeChange={setReviewMode}
      reviewAdaptiveStrength={adaptiveStrength}
      onReviewAdaptiveStrengthChange={setAdaptiveStrength}
      resumeSession={workspaceScope(workspace) ? null : resumeSession}
          workspace={workspaceScope(workspace) ? workspace : undefined}
      savedCardRefs={savedCards.refs}
      onToggleSavedCard={savedCards.toggleSaved}
      onDeselectCard={excludedCards.exclude}
      onRestoreCard={excludedCards.restore}
      renderFront={(card, copy, source) => {
        if (card.metadata?.textRule && /[A-Za-z]/.test(copy.prompt)) return <span className="study-prompt reverse-text-prompt">{copy.prompt}</span>;
        if (source.direction === "forward" && chartRows(card).length) return <span className="study-prompt reverse-text-prompt">{card.front}</span>;
        return <><span className={source.direction === "forward" ? "greek-front" : "study-prompt reverse-text-prompt"}>{copy.prompt}</span>{source.direction === "forward" && /^lesson\d+-v\d+$/u.test(card.id) && /\p{Script=Greek}/u.test(copy.prompt) && <GreekCardAudio card={card} />}</>;
      }}
      renderBack={(card, copy, source) => {
        if (card.metadata?.studySource === "quiz-grammar-rule") return <div className="answer-block"><div className="study-answer" style={{whiteSpace:"pre-line",fontSize:"clamp(1rem, 2vw, 1.3rem)",lineHeight:1.65,textAlign:"left"}}>{copy.answer}</div><GreekSourceFooter card={card} /></div>;
        if (source.deck.id === decks.foundation.id) {
          const backTitle = String(card.metadata?.backTitle ?? "Answer");
          const details = source.direction === "forward" ? card.back.slice(backTitle.length + 1) : card.reverseBack?.split("\n").slice(1).join("\n");
          return <div className="answer-block"><strong className={source.direction === "reverse" ? "greek-front compact-greek" : "greek-answer-title"} style={{ whiteSpace: "pre-line", textAlign: "center" }}>{source.direction === "reverse" ? card.front : backTitle}</strong><span className="answer-notes">{details}</span>{card.metadata?.audioDisabled !== true && <GreekCardAudio card={card} />}<GreekSourceFooter card={card} /></div>;
        }
        if (chartRows(card).length) return <div className="answer-block"><GreekEndingChart card={card} /></div>;
        if (card.metadata?.studySource === "temporal-augment-rule") return <div className="answer-block"><strong className="study-answer" style={{ whiteSpace: "pre-line", textAlign: "center", fontSize: "clamp(1.7rem, 3.3vw, 2.35rem)", lineHeight: 1.6 }}>{copy.answer}</strong>{card.notes && <span className="answer-notes">{card.notes}</span>}<GreekSourceFooter card={card} /></div>;
        if (card.metadata?.studySource === "letter-change-rule") return <div className="answer-block">{copy.answer.split("\n\n").map(group => { const [heading, ...lines] = group.split("\n"); return <div key={heading} style={{ display: "grid", gap: ".3rem", marginBlock: ".4rem" }}><span className="answer-notes" style={{ fontWeight: 600 }}>{heading}</span><strong className="study-answer" style={{ whiteSpace: "pre-line", fontSize: "clamp(1.7rem, 3.3vw, 2.35rem)", lineHeight: 1.35 }}>{lines.join("\n")}</strong></div>; })}<GreekSourceFooter card={card} /></div>;
        if (source.deck.id === decks.lesson15Contractions.id) return <div className="answer-block"><strong className="study-answer" style={{ whiteSpace: "pre-line", fontSize: "clamp(1.7rem, 3.3vw, 2.35rem)", lineHeight: 1.6 }}>{copy.answer}</strong>{card.notes && <span className="answer-notes" style={{whiteSpace:"pre-line"}}>{card.notes}</span>}<GreekSourceFooter card={card} /></div>;
        return <div className="answer-block"><strong className={source.direction === "reverse" ? "greek-front compact-greek" : "study-answer"}>{copy.answer}</strong>{card.notes && <span className="answer-notes">{card.notes}</span>}{card.metadata?.audioDisabled !== true && <GreekCardAudio card={card} />}<GreekSourceFooter card={card} /></div>;
      }}
    /></SelectedCardsProvider> : <div className="study-loading panel-surface"><span className="loading-mark">α</span><p>Preparing Greek…</p></div>}
  </main>;
}
