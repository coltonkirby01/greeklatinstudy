import { latinPrincipalPartsDeck as principalDeck } from "../data/latin-principal-parts";
import { StudyWorkspaces, workspaceScope, type StudyWorkspace, type WorkspaceStorage } from "../features/study/study-workspaces";
import type { ReactNode as WorkspaceReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { loadLatinDeck } from "../data/builtin-decks";
import { loadLatinActiveIndicativeParadigmsDeck } from "../data/latin-active-indicative-paradigms";
import { loadLatinActiveSubjunctiveParadigmsDeck } from "../data/latin-active-subjunctive-paradigms";
import { loadLatinAdjectiveParadigmsDeck } from "../data/latin-adjective-paradigms";
import { loadLatinPassiveIndicativeParadigmsDeck } from "../data/latin-passive-indicative-paradigms";
import { loadLatinPassiveSubjunctiveParadigmsDeck } from "../data/latin-passive-subjunctive-paradigms";
import { loadLatinParticiplesDeck } from "../data/latin-participles";
import { useAuth } from "../features/auth/auth-context";
import { LatinParadigmTable } from "../features/latin/latin-paradigm-table";
import { MedievalLatinAudio } from "../features/latin/medieval-latin-audio";
import { TranslationVocabDeckFilter, useTranslationVocabStudy } from "../features/translation/translation-vocab-study";
import { useCardExclusions } from "../features/study/card-exclusions";
import { loadLatinFilterPreferences, saveLatinFilterPreferences, type LatinMaterial } from "../features/study/filter-preferences";
import { loadLocalStudyReviewSetup, normalizeStudyReviewSetup, restoreCardExclusions, saveLocalStudyReviewSetup, useSyncedStudySettings, validStringList } from "../features/study/synced-study-settings";
import { groupDickinsonCardsByFrequencyRank, matchesVocabularyCard, vocabularyFamily, type OptionalSelection } from "../features/study/latin-study-filters";
import { MultiSourceStudySession, type StudySourceDefinition } from "../features/study/multi-source-study-session";
import { loadIncludeSavedCards, saveIncludeSavedCards, savedCardRef, useSavedCards } from "../features/study/saved-cards";
import { SavedCardsFilter, savedCardCategory, type SavedCardFilterItem } from "../features/study/saved-cards-filter";
import { SelectedCardsProvider, type SelectedCardPanelItem } from "../features/study/selected-cards-context";
import { ExactCardGroup, FilterCheckbox, FilterDirectionControl, FilterDisclosure, FilterSection, StudyFilterMenu } from "../features/study/study-filter-menu";
import type { DeckDefinition, SelectionMode, StudyCard, StudyDirection } from "../features/study/types";
import { useAsync } from "../hooks/use-async";

type Material = LatinMaterial;
const supportedMaterials = new Set<Material>(["vocabulary", "active-indicative-paradigms", "active-subjunctive-paradigms", "passive-indicative-paradigms", "passive-subjunctive-paradigms", "adjective-paradigms", "participles", "principal-parts"]);

const activeParadigmTenses = ["Present Tense", "Imperfect Tense", "Future Tense", "Perfect Tense", "Pluperfect Tense", "Future Perfect Tense"] as const;
const passiveParadigmTenses = ["Present Tense", "Imperfect Tense", "Future Tense"] as const;
const subjunctiveParadigmTenses = ["Present Tense", "Imperfect Tense", "Perfect Tense", "Pluperfect Tense"] as const;

function setValues(current: OptionalSelection, allValues: readonly string[], values: readonly string[], checked: boolean): OptionalSelection {
  const next = current === null ? new Set(allValues) : new Set(current);
  for (const value of values) checked ? next.add(value) : next.delete(value);
  return next.size === allValues.length ? null : next;
}

function selected(selection: OptionalSelection, value: string) {
  return selection === null || selection.has(value);
}

function selectionKey(selection: OptionalSelection) {
  return selection === null ? "*" : [...selection].sort().join(",");
}

function selectionState(selection: OptionalSelection, allValues: readonly string[], active = true) {
  if (!active) return { checked: false, mixed: false, selectedCount: 0 };
  const selectedCount = selection === null ? allValues.length : allValues.filter((value) => selection.has(value)).length;
  return {
    checked: selectedCount === allValues.length,
    mixed: selectedCount > 0 && selectedCount < allValues.length,
    selectedCount,
  };
}

function vocabularyPart(card: StudyCard) {
  return String(card.metadata?.partOfSpeech ?? card.category ?? "Vocabulary");
}

function ParadigmDeckFilters({
  title,
  material,
  deck,
  tenses,
  active,
  selection,
  allParadigmIds,
  isExcluded,
  onRestore,
  onExclude,
  onDeckChange,
  onValuesChange,
}: {
  title: string;
  material: Material;
  deck: DeckDefinition | null | undefined;
  tenses: readonly string[];
  active: boolean;
  selection: OptionalSelection;
  allParadigmIds: readonly string[];
  isExcluded: (deckId: string, cardId: string) => boolean;
  onRestore: (deckId: string, cardId: string) => void;
  onExclude: (deckId: string, cardId: string) => void;
  onDeckChange: (material: Material, ids: readonly string[], checked: boolean) => void;
  onValuesChange: (material: Material, ids: readonly string[], checked: boolean) => void;
}) {
  const deckIds = deck?.cards.map((card) => card.id) ?? [];
  const selectedCount = deck?.cards.filter((card) => active && selected(selection, card.id) && !isExcluded(deck.id, card.id)).length ?? 0;
  const state = { checked: Boolean(deckIds.length && selectedCount === deckIds.length), mixed: selectedCount > 0 && selectedCount < deckIds.length, selectedCount };

  return (
    <FilterDisclosure
      title={title}
      count={deck?.cards.length ?? 0}
      summary={`${state.selectedCount} of ${deckIds.length || 0} selected`}
      nested
      checked={state.checked}
      mixed={state.mixed}
      onCheckedChange={(checked) => onDeckChange(material, deckIds, checked)}
    >
      {deck && tenses.map((tense) => {
        const prefix = title.replace(/ Paradigms$/u, "");
        const cards = deck.cards.filter((card) => card.category === `${prefix} — ${tense}`);
        const ids = cards.map((card) => card.id);
        const tenseSelectedCount = cards.filter((card) => active && selected(selection, card.id) && !isExcluded(deck.id, card.id)).length;
        const tenseState = { checked: Boolean(cards.length && tenseSelectedCount === cards.length), mixed: tenseSelectedCount > 0 && tenseSelectedCount < cards.length, selectedCount: tenseSelectedCount };
        return (
          <FilterDisclosure
            key={tense}
            title={tense}
            count={cards.length}
            summary={`${tenseState.selectedCount} of ${cards.length} cards selected`}
            nested
            checked={tenseState.checked}
            mixed={tenseState.mixed}
            onCheckedChange={(checked) => onValuesChange(material, ids, checked)}
          >
            <FilterSection title={tense} description="Choose the paradigm cards you want in the study pool.">
              {cards.map((card) => {
                const promptWithoutRule = card.front.split(" — R.")[0];
                const label = promptWithoutRule.split(", ").at(-1) ?? promptWithoutRule;
                return (
                  <FilterCheckbox
                    key={card.id}
                    label={label}
                    checked={active && selected(selection, card.id) && !isExcluded(deck.id, card.id)}
                    onChange={(checked) => {
                      if (checked) {
                        onValuesChange(material, [card.id], true);
                        onRestore(deck.id, card.id);
                      } else {
                        onExclude(deck.id, card.id);
                      }
                    }}
                  />
                );
              })}
            </FilterSection>
          </FilterDisclosure>
        );
      })}
    </FilterDisclosure>
  );
}


const latinCardFitCss = `
/* Published Dickinson frequency rank on the answer side only. */
.flashcard-face .dickinson-rank-badge {
  position: absolute;
  right: clamp(.9rem, 2.3vw, 1.3rem);
  bottom: clamp(.75rem, 1.8vw, 1.05rem);
  color: var(--ink-soft);
  font-family: var(--font-sans);
  font-size: .87rem;
  font-weight: 750;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}

/* Henle adjective and participle answer sides size themselves to their content.
   Both sides share one intrinsic CSS-grid row, so even narrow screens do not
   need an inner flashcard scrollbar or risk clipped Latin forms. */
.flashcard-scene:has(.latin-card-auto-fit) {
  min-height: 370px;
}
.flashcard-scene:has(.latin-card-auto-fit) .flashcard-inner {
  display: grid;
  height: auto;
  min-height: 370px;
}
.flashcard-scene:has(.latin-card-auto-fit) .flashcard-face {
  position: relative;
  inset: auto;
  grid-area: 1 / 1;
  min-height: 370px;
  height: auto;
  align-self: stretch;
  padding: clamp(3.15rem, 5vw, 3.7rem) clamp(.7rem, 2.7vw, 1.4rem) clamp(.8rem, 2vw, 1.1rem);
  overflow: visible;
}
.latin-participle-answer {
  display: grid;
  width: 100%;
  max-width: 43rem;
  gap: clamp(.65rem, 1.4vw, .95rem);
  text-align: left;
}
.latin-participle-answer .participle-answer-row {
  display: grid;
  grid-template-columns: minmax(6rem, 7rem) minmax(0, 1fr);
  gap: clamp(.5rem, 1.2vw, .9rem);
  align-items: baseline;
  font-family: var(--font-serif);
  font-size: clamp(1rem, 2.2vw, 1.26rem);
  line-height: 1.32;
}
.latin-participle-answer .participle-answer-label {
  color: var(--burgundy);
  font-weight: 750;
}
.latin-participle-answer .participle-answer-value {
  min-width: 0;
  font-weight: 550;
  overflow-wrap: break-word;
}
.latin-participle-answer .participle-answer-example {
  display: flex;
  flex-wrap: wrap;
  gap: .45rem;
  margin-top: .15rem;
  color: var(--ink-soft);
  font-size: clamp(.94rem, 1.8vw, 1.08rem);
  line-height: 1.25;
}
.latin-adjective-answer {
  width: 100%;
  max-width: 760px;
  gap: clamp(.3rem, .9vw, .5rem);
}
.latin-adjective-answer .henle-card-title {
  font-size: clamp(1rem, 2.1vw, 1.36rem);
  line-height: 1.16;
}
.latin-adjective-answer .answer-notes {
  margin: 0;
  font-size: clamp(.81rem, 1.7vw, .98rem);
  line-height: 1.2;
}
.latin-adjective-answer .answer-notes:first-of-type {
  color: var(--burgundy);
  font-weight: 750;
}
.flashcard-scene:has(.latin-adjective-answer) .flashcard-face .henle-chart th,
.flashcard-scene:has(.latin-adjective-answer) .flashcard-face .henle-chart td {
  overflow-wrap: anywhere;
}
@media (max-width: 480px) {
  .latin-participle-answer .participle-answer-row {
    grid-template-columns: minmax(0, 1fr);
    gap: .13rem;
    font-size: clamp(.96rem, 3.5vw, 1.09rem);
    line-height: 1.26;
  }
  .latin-participle-answer {
    gap: .55rem;
  }
  .latin-participle-answer .participle-answer-example {
    font-size: .94rem;
  }
}
`;

function AdjectiveDeckFilters({
  deck,
  active,
  selection,
  allParadigmIds,
  isExcluded,
  onRestore,
  onExclude,
  onDeckChange,
  onValuesChange,
}: {
  deck: DeckDefinition | null | undefined;
  active: boolean;
  selection: OptionalSelection;
  allParadigmIds: readonly string[];
  isExcluded: (deckId: string, cardId: string) => boolean;
  onRestore: (deckId: string, cardId: string) => void;
  onExclude: (deckId: string, cardId: string) => void;
  onDeckChange: (material: Material, ids: readonly string[], checked: boolean) => void;
  onValuesChange: (material: Material, ids: readonly string[], checked: boolean) => void;
}) {
  const material: Material = "adjective-paradigms";
  const deckIds = deck?.cards.map((card) => card.id) ?? [];
  const selectedCount = deck?.cards.filter((card) => active && selected(selection, card.id) && !isExcluded(deck.id, card.id)).length ?? 0;
  const state = {
    checked: Boolean(deckIds.length && selectedCount === deckIds.length),
    mixed: selectedCount > 0 && selectedCount < deckIds.length,
    selectedCount,
  };
  const groups = [
    {
      title: "1st & 2nd Declension Adjectives",
      group: "1st & 2nd Declension",
      countLabel: "genders",
    },
    {
      title: "3rd Declension Adjectives",
      group: "3rd Declension",
      countLabel: "cards",
    },
  ] as const;
  const labelById: Record<string, string> = {
    "latin-adjective-1st-2nd-masculine": "Masculine — magnus, -a, -um",
    "latin-adjective-1st-2nd-feminine": "Feminine — magnus, -a, -um",
    "latin-adjective-1st-2nd-neuter": "Neuter — magnus, -a, -um",
    "latin-adjective-3rd-gravis": "gravis, -e — two terminations",
    "latin-adjective-3rd-acer": "ācer, ācris, ācre — three terminations",
    "latin-adjective-3rd-diligens": "dīligēns, dīligentis — one termination",
  };

  return (
    <FilterDisclosure
      title="Adjective Paradigms"
      count={deck?.cards.length ?? 6}
      summary={`${state.selectedCount} of ${deckIds.length || 6} selected`}
      nested
      checked={state.checked}
      mixed={state.mixed}
      onCheckedChange={(checked) => onDeckChange(material, deckIds, checked)}
    >
      {deck && groups.map(({ title, group, countLabel }) => {
        const cards = deck.cards.filter((card) => card.metadata?.adjectiveGroup === group);
        const ids = cards.map((card) => card.id);
        const groupSelectedCount = cards.filter((card) => active && selected(selection, card.id) && !isExcluded(deck.id, card.id)).length;
        const groupState = {
          checked: Boolean(cards.length && groupSelectedCount === cards.length),
          mixed: groupSelectedCount > 0 && groupSelectedCount < cards.length,
        };
        return (
          <FilterDisclosure
            key={group}
            title={title}
            count={cards.length}
            summary={`${groupSelectedCount} of ${cards.length} ${countLabel} selected`}
            nested
            checked={groupState.checked}
            mixed={groupState.mixed}
            onCheckedChange={(checked) => onValuesChange(material, ids, checked)}
          >
            <FilterSection title={title}>
              {cards.map((card) => (
                <FilterCheckbox
                  key={card.id}
                  label={labelById[card.id] ?? card.front.split(" — R.")[0]}
                  checked={active && selected(selection, card.id) && !isExcluded(deck.id, card.id)}
                  onChange={(checked) => {
                    if (checked) {
                      onValuesChange(material, [card.id], true);
                      onRestore(deck.id, card.id);
                    } else {
                      onExclude(deck.id, card.id);
                    }
                  }}
                />
              ))}
            </FilterSection>
          </FilterDisclosure>
        );
      })}
    </FilterDisclosure>
  );
}


function ParticipleDeckFilters({
  deck,
  active,
  selection,
  isExcluded,
  onRestore,
  onExclude,
  onDeckChange,
  onValuesChange,
}: {
  deck: DeckDefinition | null | undefined;
  active: boolean;
  selection: OptionalSelection;
  isExcluded: (deckId: string, cardId: string) => boolean;
  onRestore: (deckId: string, cardId: string) => void;
  onExclude: (deckId: string, cardId: string) => void;
  onDeckChange: (material: Material, ids: readonly string[], checked: boolean) => void;
  onValuesChange: (material: Material, ids: readonly string[], checked: boolean) => void;
}) {
  const material: Material = "participles";
  const ids = deck?.cards.map((card) => card.id) ?? [];
  const selectedCount = deck?.cards.filter((card) =>
    active && selected(selection, card.id) && !isExcluded(deck.id, card.id)
  ).length ?? 0;
  const checked = Boolean(ids.length && selectedCount === ids.length);
  const mixed = selectedCount > 0 && selectedCount < ids.length;

  return (
    <FilterDisclosure
      title="Participles"
      count={deck?.cards.length ?? 4}
      summary={`${selectedCount} of ${ids.length || 4} selected`}
      nested
      checked={checked}
      mixed={mixed}
      onCheckedChange={(selectAll) => onDeckChange(material, ids, selectAll)}
    >
      {deck && <FilterSection title="Participles">
        {deck.cards.map((card) => (
          <FilterCheckbox
            key={card.id}
            label={card.front}
            checked={active && selected(selection, card.id) && !isExcluded(deck.id, card.id)}
            onChange={(checked) => {
              if (checked) {
                onValuesChange(material, [card.id], true);
                onRestore(deck.id, card.id);
              } else {
                onExclude(deck.id, card.id);
              }
            }}
          />
        ))}
      </FilterSection>}
    </FilterDisclosure>
  );
}

export function LatinPage() {
  return <StudyWorkspaces language="latin">{props => <LatinWorkspacePage {...props}/>}</StudyWorkspaces>;
}
function LatinWorkspacePage({workspace, storage, controls}: {workspace:StudyWorkspace;storage:WorkspaceStorage;controls:WorkspaceReactNode}) {
  const { value: vocabularyDeck, error: vocabularyError } = useAsync(loadLatinDeck, []);
  const { value: activeParadigmDeck, error: activeParadigmError } = useAsync(loadLatinActiveIndicativeParadigmsDeck, []);
  const { value: activeSubjunctiveDeck, error: activeSubjunctiveError } = useAsync(loadLatinActiveSubjunctiveParadigmsDeck, []);
  const { value: passiveParadigmDeck, error: passiveParadigmError } = useAsync(loadLatinPassiveIndicativeParadigmsDeck, []);
  const { value: passiveSubjunctiveDeck, error: passiveSubjunctiveError } = useAsync(loadLatinPassiveSubjunctiveParadigmsDeck, []);
  const { value: adjectiveParadigmDeck, error: adjectiveParadigmError } = useAsync(loadLatinAdjectiveParadigmsDeck, []);
  const { value: participlesDeck, error: participlesError } = useAsync(loadLatinParticiplesDeck, []);
  const { user } = useAuth();
  const savedCards = useSavedCards("latin", user);
  const excludedCards = useCardExclusions("latin", storage);
  const [searchParams] = useSearchParams();
  const [initialFilters] = useState(() => { const filters = loadLatinFilterPreferences(storage); return workspaceScope(workspace) && storage.getItem("greeklatinstudy:latin-filters:v1") === null ? {...filters, materials:new Set<Material>()} : filters; });
  const [initialReviewSetup] = useState(() => loadLocalStudyReviewSetup("latin", storage));
  const [direction, setDirection] = useState<StudyDirection>(initialReviewSetup.direction);
  const [reviewMode, setReviewMode] = useState<SelectionMode>(initialReviewSetup.reviewMode);
  const [adaptiveStrength, setAdaptiveStrength] = useState<1 | 2 | 3>(initialReviewSetup.adaptiveStrength);
  const [materials, setMaterials] = useState<Set<Material>>(() => new Set(initialFilters.materials));
  const [vocabularyParts, setVocabularyParts] = useState<OptionalSelection>(() => initialFilters.vocabularyParts === null ? null : new Set(initialFilters.vocabularyParts));
  const [paradigmCards, setParadigmCards] = useState<OptionalSelection>(() => initialFilters.paradigmCards === null ? null : new Set(initialFilters.paradigmCards));
  const [includeSavedCards, setIncludeSavedCards] = useState(() => loadIncludeSavedCards("latin", storage));
  const translationVocab = useTranslationVocabStudy("latin", user, direction, excludedCards, storage);

  const resumeSession = useMemo(() => {
    const id = searchParams.get("session");
    const startedAt = Number(searchParams.get("sessionStartedAt"));
    return id && Number.isFinite(startedAt) && startedAt > 0 ? { id, startedAt } : null;
  }, [searchParams]);

  useEffect(() => {
    saveLatinFilterPreferences({
      materials: new Set(materials),
      vocabularyParts: vocabularyParts === null ? null : new Set(vocabularyParts),
      paradigmCards: paradigmCards === null ? null : new Set(paradigmCards),
    }, storage);
  }, [materials, paradigmCards, vocabularyParts, storage]);
  useEffect(() => { saveIncludeSavedCards("latin", includeSavedCards, storage); }, [includeSavedCards]);
  useEffect(() => { saveLocalStudyReviewSetup("latin", { direction, reviewMode, adaptiveStrength }, storage); }, [direction, reviewMode, adaptiveStrength]);

  const cloudSettings = useSyncedStudySettings("latin", user, {
    version: 1,
    materials: [...materials].sort(),
    vocabularyParts: vocabularyParts === null ? null : [...vocabularyParts].sort(),
    paradigmCards: paradigmCards === null ? null : [...paradigmCards].sort(),
    excludedCardRefs: [...excludedCards.refs].sort(),
    includeSavedCards,
    translationVocabEnabled: translationVocab.enabled,
    direction,
    reviewMode,
    adaptiveStrength,
  }, (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    const stored = value as Record<string, unknown>;
    const materialsFromCloud = validStringList(stored.materials);
    if (materialsFromCloud) setMaterials(new Set(materialsFromCloud.filter((item): item is Material => supportedMaterials.has(item as Material))));
    const vocabularyFromCloud = validStringList(stored.vocabularyParts);
    if (stored.vocabularyParts === null || vocabularyFromCloud) setVocabularyParts(vocabularyFromCloud ? new Set(vocabularyFromCloud) : null);
    const paradigmsFromCloud = validStringList(stored.paradigmCards);
    if (stored.paradigmCards === null || paradigmsFromCloud) setParadigmCards(paradigmsFromCloud ? new Set(paradigmsFromCloud) : null);
    const exclusions = restoreCardExclusions(stored.excludedCardRefs);
    if (exclusions) excludedCards.replace(exclusions);
    if (typeof stored.includeSavedCards === "boolean") setIncludeSavedCards(stored.includeSavedCards);
    if (typeof stored.translationVocabEnabled === "boolean") translationVocab.setEnabled(stored.translationVocabEnabled);
    const setup = normalizeStudyReviewSetup(stored);
    setDirection(setup.direction);
    setReviewMode(setup.reviewMode);
    setAdaptiveStrength(setup.adaptiveStrength);
  }, workspaceScope(workspace));

  const vocabularyGroups = useMemo(() => {
    const groups = new Map<string, Array<{ value: string; count: number }>>();
    if (!vocabularyDeck) return groups;
    const counts = new Map<string, number>();
    for (const card of vocabularyDeck.cards) {
      const value = vocabularyPart(card);
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    for (const [value, count] of [...counts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const family = vocabularyFamily(value);
      groups.set(family, [...(groups.get(family) ?? []), { value, count }]);
    }
    return groups;
  }, [vocabularyDeck]);

  const dickinsonFrequencyGroups = useMemo(
    () => vocabularyDeck ? groupDickinsonCardsByFrequencyRank(vocabularyDeck.cards) : [],
    [vocabularyDeck],
  );
  const allVocabularyParts = useMemo(() => [...vocabularyGroups.values()].flat().map((item) => item.value), [vocabularyGroups]);
  const vocabularyActive = materials.has("vocabulary");
  const vocabularyState = selectionState(vocabularyParts, allVocabularyParts, vocabularyActive);
  const exactVocabularySelectedCount = vocabularyDeck?.cards.filter((card) => vocabularyActive && matchesVocabularyCard(card, vocabularyParts) && !excludedCards.isExcluded(vocabularyDeck.id, card.id)).length ?? 0;
  const exactVocabularyState = {
    checked: Boolean(vocabularyDeck?.cards.length && exactVocabularySelectedCount === vocabularyDeck.cards.length),
    mixed: exactVocabularySelectedCount > 0 && exactVocabularySelectedCount < (vocabularyDeck?.cards.length ?? 0),
    selectedCount: exactVocabularySelectedCount,
  };
  const isDickinsonCardSelected = (card: StudyCard) => Boolean(
    vocabularyDeck && vocabularyActive &&
    matchesVocabularyCard(card, vocabularyParts) &&
    !excludedCards.isExcluded(vocabularyDeck.id, card.id)
  );

  const activeParadigmIds = useMemo(() => activeParadigmDeck?.cards.map((card) => card.id) ?? [], [activeParadigmDeck]);
  const activeSubjunctiveIds = useMemo(() => activeSubjunctiveDeck?.cards.map((card) => card.id) ?? [], [activeSubjunctiveDeck]);
  const passiveParadigmIds = useMemo(() => passiveParadigmDeck?.cards.map((card) => card.id) ?? [], [passiveParadigmDeck]);
  const passiveSubjunctiveIds = useMemo(() => passiveSubjunctiveDeck?.cards.map((card) => card.id) ?? [], [passiveSubjunctiveDeck]);
  const adjectiveParadigmIds = useMemo(() => adjectiveParadigmDeck?.cards.map((card) => card.id) ?? [], [adjectiveParadigmDeck]);
  const participleIds = useMemo(() => participlesDeck?.cards.map((card) => card.id) ?? [], [participlesDeck]);
  const principalIds = principalDeck.cards.map(card => card.id);
  const principalActive = materials.has("principal-parts");
  const principalCards = useMemo(() => principalDeck.cards.filter(card =>
    selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(principalDeck.id, card.id))
  ), [paradigmCards, excludedCards.refs]);
  const principalCount = principalActive ? principalCards.length : 0;
  const allParadigmIds = useMemo(() => [...principalDeck.cards.map(card => card.id), ...adjectiveParadigmIds, ...participleIds, ...activeParadigmIds, ...passiveParadigmIds, ...activeSubjunctiveIds, ...passiveSubjunctiveIds], [activeParadigmIds, activeSubjunctiveIds, adjectiveParadigmIds, participleIds, passiveParadigmIds, passiveSubjunctiveIds]);
  const activeParadigmsActive = materials.has("active-indicative-paradigms");
  const activeSubjunctiveActive = materials.has("active-subjunctive-paradigms");
  const passiveParadigmsActive = materials.has("passive-indicative-paradigms");
  const passiveSubjunctiveActive = materials.has("passive-subjunctive-paradigms");
  const adjectiveParadigmsActive = materials.has("adjective-paradigms");
  const participlesActive = materials.has("participles");
  const activeParadigmSelectedCount = activeParadigmDeck?.cards.filter((card) => activeParadigmsActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(activeParadigmDeck.id, card.id)).length ?? 0;
  const activeSubjunctiveSelectedCount = activeSubjunctiveDeck?.cards.filter((card) => activeSubjunctiveActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(activeSubjunctiveDeck.id, card.id)).length ?? 0;
  const passiveParadigmSelectedCount = passiveParadigmDeck?.cards.filter((card) => passiveParadigmsActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(passiveParadigmDeck.id, card.id)).length ?? 0;
  const passiveSubjunctiveSelectedCount = passiveSubjunctiveDeck?.cards.filter((card) => passiveSubjunctiveActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(passiveSubjunctiveDeck.id, card.id)).length ?? 0;
  const adjectiveParadigmSelectedCount = adjectiveParadigmDeck?.cards.filter((card) => adjectiveParadigmsActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(adjectiveParadigmDeck.id, card.id)).length ?? 0;
  const participleSelectedCount = participlesDeck?.cards.filter((card) => participlesActive && selected(paradigmCards, card.id) && !excludedCards.isExcluded(participlesDeck.id, card.id)).length ?? 0;
  const activeParadigmState = { checked: Boolean(activeParadigmIds.length && activeParadigmSelectedCount === activeParadigmIds.length), mixed: activeParadigmSelectedCount > 0 && activeParadigmSelectedCount < activeParadigmIds.length, selectedCount: activeParadigmSelectedCount };
  const activeSubjunctiveState = { checked: Boolean(activeSubjunctiveIds.length && activeSubjunctiveSelectedCount === activeSubjunctiveIds.length), mixed: activeSubjunctiveSelectedCount > 0 && activeSubjunctiveSelectedCount < activeSubjunctiveIds.length, selectedCount: activeSubjunctiveSelectedCount };
  const passiveParadigmState = { checked: Boolean(passiveParadigmIds.length && passiveParadigmSelectedCount === passiveParadigmIds.length), mixed: passiveParadigmSelectedCount > 0 && passiveParadigmSelectedCount < passiveParadigmIds.length, selectedCount: passiveParadigmSelectedCount };
  const passiveSubjunctiveState = { checked: Boolean(passiveSubjunctiveIds.length && passiveSubjunctiveSelectedCount === passiveSubjunctiveIds.length), mixed: passiveSubjunctiveSelectedCount > 0 && passiveSubjunctiveSelectedCount < passiveSubjunctiveIds.length, selectedCount: passiveSubjunctiveSelectedCount };
  const adjectiveParadigmState = { checked: Boolean(adjectiveParadigmIds.length && adjectiveParadigmSelectedCount === adjectiveParadigmIds.length), mixed: adjectiveParadigmSelectedCount > 0 && adjectiveParadigmSelectedCount < adjectiveParadigmIds.length, selectedCount: adjectiveParadigmSelectedCount };
  const participlesState = { checked: Boolean(participleIds.length && participleSelectedCount === participleIds.length), mixed: participleSelectedCount > 0 && participleSelectedCount < participleIds.length, selectedCount: participleSelectedCount };
  const grammarSelectedCount = principalCount + adjectiveParadigmState.selectedCount + participlesState.selectedCount + activeParadigmState.selectedCount + passiveParadigmState.selectedCount + activeSubjunctiveState.selectedCount + passiveSubjunctiveState.selectedCount;
  const grammarChecked = principalCount === principalIds.length && adjectiveParadigmState.checked && participlesState.checked && activeParadigmState.checked && passiveParadigmState.checked && activeSubjunctiveState.checked && passiveSubjunctiveState.checked;
  const grammarMixed = (principalActive || adjectiveParadigmsActive || participlesActive || activeParadigmsActive || passiveParadigmsActive || activeSubjunctiveActive || passiveSubjunctiveActive) && (!grammarChecked || adjectiveParadigmState.mixed || participlesState.mixed || activeParadigmState.mixed || passiveParadigmState.mixed || activeSubjunctiveState.mixed || passiveSubjunctiveState.mixed);

  const vocabularyCards = useMemo(() => vocabularyDeck?.cards.filter((card) => matchesVocabularyCard(card, vocabularyParts) && !excludedCards.refs.has(savedCardRef(vocabularyDeck.id, card.id))) ?? [], [excludedCards.refs, vocabularyDeck, vocabularyParts]);
  const adjectiveParadigmStudyCards = useMemo(() => adjectiveParadigmDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(adjectiveParadigmDeck.id, card.id))) ?? [], [adjectiveParadigmDeck, excludedCards.refs, paradigmCards]);
  const participleStudyCards = useMemo(() => participlesDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(participlesDeck.id, card.id))) ?? [], [excludedCards.refs, paradigmCards, participlesDeck]);
  const activeParadigmStudyCards = useMemo(() => activeParadigmDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(activeParadigmDeck.id, card.id))) ?? [], [activeParadigmDeck, excludedCards.refs, paradigmCards]);
  const activeSubjunctiveStudyCards = useMemo(() => activeSubjunctiveDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(activeSubjunctiveDeck.id, card.id))) ?? [], [activeSubjunctiveDeck, excludedCards.refs, paradigmCards]);
  const passiveParadigmStudyCards = useMemo(() => passiveParadigmDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(passiveParadigmDeck.id, card.id))) ?? [], [excludedCards.refs, paradigmCards, passiveParadigmDeck]);
  const passiveSubjunctiveStudyCards = useMemo(() => passiveSubjunctiveDeck?.cards.filter((card) => selected(paradigmCards, card.id) && !excludedCards.refs.has(savedCardRef(passiveSubjunctiveDeck.id, card.id))) ?? [], [excludedCards.refs, paradigmCards, passiveSubjunctiveDeck]);

  const savedSourceDecks = useMemo(() => [principalDeck, vocabularyDeck, adjectiveParadigmDeck, participlesDeck, activeParadigmDeck, passiveParadigmDeck, activeSubjunctiveDeck, passiveSubjunctiveDeck, translationVocab.deck].filter((item): item is DeckDefinition => Boolean(item)), [activeParadigmDeck, activeSubjunctiveDeck, adjectiveParadigmDeck, participlesDeck, passiveParadigmDeck, passiveSubjunctiveDeck, translationVocab.deck, vocabularyDeck]);
  const savedCardEntries = useMemo(() => {
    const seen = new Set<string>();
    return savedSourceDecks.flatMap((sourceDeck) => sourceDeck.cards.flatMap((card) => {
      const key = savedCardRef(sourceDeck.id, card.id);
      if (!savedCards.refs.has(key) || seen.has(key)) return [];
      seen.add(key);
      return [{ key, sourceDeck, card }];
    }));
  }, [savedCards.refs, savedSourceDecks]);
  const savedCardFilterItems = useMemo<SavedCardFilterItem[]>(() => savedCardEntries.map(({ key, card, sourceDeck }) => ({
    key,
    category: savedCardCategory(card),
    source: sourceDeck.title,
    label: (card.rank ? "#" + card.rank + " · " : "") + card.front.split(" — R.")[0],
    checked: includeSavedCards && !excludedCards.refs.has(key),
  })), [excludedCards.refs, includeSavedCards, savedCardEntries]);


  const sources = useMemo(() => {
    const next: StudySourceDefinition[] = [];
    const paradigmStudyKey = direction === "forward" ? "chart" : "reverse";
    if (vocabularyActive && vocabularyDeck && vocabularyCards.length) {
      next.push({ id: "vocabulary", label: "Dickinson vocabulary", deck: vocabularyDeck, cards: vocabularyCards, studyKey: direction, direction });
    }
    if (adjectiveParadigmsActive && adjectiveParadigmDeck && adjectiveParadigmStudyCards.length) {
      next.push({ id: "adjective-paradigms", label: "Adjective paradigm", deck: adjectiveParadigmDeck, cards: adjectiveParadigmStudyCards, studyKey: paradigmStudyKey, direction });
    }
    if (participlesActive && participlesDeck && participleStudyCards.length) {
      next.push({ id: "participles", label: "Participles", deck: participlesDeck, cards: participleStudyCards, studyKey: "forward", direction: "forward" });
    }
    if (activeParadigmsActive && activeParadigmDeck && activeParadigmStudyCards.length) {
      next.push({ id: "active-indicative-paradigms", label: "Active indicative paradigm", deck: activeParadigmDeck, cards: activeParadigmStudyCards, studyKey: paradigmStudyKey, direction });
    }
    if (principalActive && principalCards.length) next.push({ id: "principal-parts", label: "Principal Parts", deck: principalDeck, cards: principalCards, studyKey: direction, direction });
    if (activeSubjunctiveActive && activeSubjunctiveDeck && activeSubjunctiveStudyCards.length) {
      next.push({ id: "active-subjunctive-paradigms", label: "Active subjunctive paradigm", deck: activeSubjunctiveDeck, cards: activeSubjunctiveStudyCards, studyKey: paradigmStudyKey, direction });
    }
    if (passiveParadigmsActive && passiveParadigmDeck && passiveParadigmStudyCards.length) {
      next.push({ id: "passive-indicative-paradigms", label: "Passive indicative paradigm", deck: passiveParadigmDeck, cards: passiveParadigmStudyCards, studyKey: paradigmStudyKey, direction });
    }
    if (passiveSubjunctiveActive && passiveSubjunctiveDeck && passiveSubjunctiveStudyCards.length) {
      next.push({ id: "passive-subjunctive-paradigms", label: "Passive subjunctive paradigm", deck: passiveSubjunctiveDeck, cards: passiveSubjunctiveStudyCards, studyKey: paradigmStudyKey, direction });
    }
    if (translationVocab.source) next.push(translationVocab.source);

    if (includeSavedCards) {
      const alreadySelected = new Set(next.flatMap((source) => source.cards.map((card) => savedCardRef(source.deck.id, card.id))));
      const appendSaved = (id: string, sourceDeck: DeckDefinition | null | undefined, studyKey: string) => {
        if (!sourceDeck) return;
        const cards = sourceDeck.cards.filter((card) => {
          const ref = savedCardRef(sourceDeck.id, card.id);
          return savedCards.refs.has(ref) && !excludedCards.refs.has(ref) && !alreadySelected.has(ref);
        });
        if (!cards.length) return;
        next.push({ id, label: "Saved Cards", deck: sourceDeck, cards, studyKey, direction });
        cards.forEach((card) => alreadySelected.add(savedCardRef(sourceDeck.id, card.id)));
      };
      appendSaved("saved-vocabulary", vocabularyDeck, direction);
      appendSaved("saved-adjective-paradigms", adjectiveParadigmDeck, paradigmStudyKey);
      if (participlesDeck) {
        const cards = participlesDeck.cards.filter((card) => {
          const ref = savedCardRef(participlesDeck.id, card.id);
          return savedCards.refs.has(ref) && !excludedCards.refs.has(ref) && !alreadySelected.has(ref);
        });
        if (cards.length) {
          next.push({ id: "saved-participles", label: "Saved Cards", deck: participlesDeck, cards, studyKey: "forward", direction: "forward" });
          cards.forEach((card) => alreadySelected.add(savedCardRef(participlesDeck.id, card.id)));
        }
      }
      appendSaved("saved-active-indicative-paradigms", activeParadigmDeck, paradigmStudyKey);
      appendSaved("saved-principal-parts", principalDeck, direction);
      appendSaved("saved-active-subjunctive-paradigms", activeSubjunctiveDeck, paradigmStudyKey);
      appendSaved("saved-passive-indicative-paradigms", passiveParadigmDeck, paradigmStudyKey);
      appendSaved("saved-passive-subjunctive-paradigms", passiveSubjunctiveDeck, paradigmStudyKey);
      appendSaved("saved-translation-helper-vocab", translationVocab.deck, direction);
    }
    return next;
  }, [principalActive, principalCards, activeParadigmDeck, activeParadigmStudyCards, activeParadigmsActive, activeSubjunctiveActive, activeSubjunctiveDeck, activeSubjunctiveStudyCards, adjectiveParadigmDeck, adjectiveParadigmStudyCards, adjectiveParadigmsActive, direction, excludedCards.refs, includeSavedCards, participlesDeck, participleStudyCards, participlesActive, passiveParadigmDeck, passiveParadigmStudyCards, passiveParadigmsActive, passiveSubjunctiveActive, passiveSubjunctiveDeck, passiveSubjunctiveStudyCards, savedCards.refs, translationVocab.deck, translationVocab.source, vocabularyActive, vocabularyCards, vocabularyDeck]);

  const selectedCards = useMemo(() => sources.flatMap((source) => source.cards), [sources]);
  const currentlySelectedItems = useMemo<SelectedCardPanelItem[]>(() => {
    const seen = new Set<string>();
    return sources.flatMap((source) => source.cards.flatMap((card) => {
      const key = savedCardRef(source.deck.id, card.id);
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ key, deckId: source.deck.id, cardId: card.id, label: (card.rank ? "#" + card.rank + " · " : "") + card.front.split(" — R.")[0] }];
    }));
  }, [sources]);
  const virtualDeck = useMemo<DeckDefinition>(() => ({
    id: "latin-study-app",
    slug: "latin",
    title: "Latin",
    eyebrow: "Vocabulary · grammar",
    description: "A unified Latin study surface for Dickinson vocabulary and selected Henle grammar cards.",
    language: "latin",
    cards: selectedCards,
    supportsReverse: true,
  }), [selectedCards]);
  const savedSelectionKey = includeSavedCards ? [...savedCards.refs].sort().join(",") : "off";
  const resetKey = `${direction}|${[...materials].sort().join(",")}|v:${selectionKey(vocabularyParts)}|p:${selectionKey(paradigmCards)}|saved:${savedSelectionKey}|translation:${translationVocab.signature}|excluded:${excludedCards.signature}`;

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

  function toggleMaterial(material: Material, checked: boolean) {
    setMaterials((current) => {
      const next = new Set(current);
      checked ? next.add(material) : next.delete(material);
      return next;
    });
  }

  function cardsMatchingVocabularyParts(values: readonly string[]) {
    if (!vocabularyDeck) return [];
    const allowed = new Set(values);
    return vocabularyDeck.cards.filter((card) => allowed.has(vocabularyPart(card)));
  }

  function activateVocabularyOnly(values: readonly string[]) {
    toggleMaterial("vocabulary", true);
    setVocabularyParts(new Set(values));
    excludedCards.setMany(cardsMatchingVocabularyParts(values).map((card) => ({ deckId: vocabularyDeck!.id, cardId: card.id })), false);
  }

  function changeVocabulary(values: readonly string[], checked: boolean) {
    if (!vocabularyActive && checked) {
      activateVocabularyOnly(values);
      return;
    }
    setVocabularyParts((current) => setValues(current, allVocabularyParts, values, checked));
    if (checked && vocabularyDeck) excludedCards.setMany(cardsMatchingVocabularyParts(values).map((card) => ({ deckId: vocabularyDeck.id, cardId: card.id })), false);
  }

  function changeDickinsonCards(cards: readonly StudyCard[], checked: boolean) {
    if (!vocabularyDeck || !cards.length) return;
    const targetRefs = cards.map((card) => ({ deckId: vocabularyDeck.id, cardId: card.id }));
    if (!checked) {
      excludedCards.setMany(targetRefs, true);
      return;
    }

    const targetParts = [...new Set(cards.map(vocabularyPart))];
    if (!vocabularyActive) {
      setMaterials((current) => new Set(current).add("vocabulary"));
      setVocabularyParts(null);
      excludedCards.setMany(vocabularyDeck.cards.map((card) => ({ deckId: vocabularyDeck.id, cardId: card.id })), true);
      excludedCards.setMany(targetRefs, false);
      return;
    }

    const newlyEnabledParts = targetParts.filter((part) => !selected(vocabularyParts, part));
    if (newlyEnabledParts.length) {
      setVocabularyParts((current) => setValues(current, allVocabularyParts, newlyEnabledParts, true));
      const targetIds = new Set(cards.map((card) => card.id));
      const newlyEnabledOtherCards = vocabularyDeck.cards.filter((card) => newlyEnabledParts.includes(vocabularyPart(card)) && !targetIds.has(card.id));
      excludedCards.setMany(newlyEnabledOtherCards.map((card) => ({ deckId: vocabularyDeck.id, cardId: card.id })), true);
    }
    excludedCards.setMany(targetRefs, false);
  }

  function currentlySelectedParadigmIds(current: OptionalSelection) {
    if (current !== null) return new Set(current);
    const next = new Set<string>();
    if (adjectiveParadigmsActive) adjectiveParadigmIds.forEach((id) => next.add(id));
    if (participlesActive) participleIds.forEach((id) => next.add(id));
    if (activeParadigmsActive) activeParadigmIds.forEach((id) => next.add(id));
    if (principalActive) principalIds.forEach(id => next.add(id));
    if (activeSubjunctiveActive) activeSubjunctiveIds.forEach((id) => next.add(id));
    if (passiveParadigmsActive) passiveParadigmIds.forEach((id) => next.add(id));
    if (passiveSubjunctiveActive) passiveSubjunctiveIds.forEach((id) => next.add(id));
    return next;
  }

  function paradigmDeckFor(material: Material) {
    if (material === "principal-parts") return principalDeck;
    if (material === "adjective-paradigms") return adjectiveParadigmDeck;
    if (material === "participles") return participlesDeck;
    if (material === "active-indicative-paradigms") return activeParadigmDeck;
    if (material === "active-subjunctive-paradigms") return activeSubjunctiveDeck;
    if (material === "passive-indicative-paradigms") return passiveParadigmDeck;
    if (material === "passive-subjunctive-paradigms") return passiveSubjunctiveDeck;
    return null;
  }

  function changeParadigmDeck(material: Material, ids: readonly string[], checked: boolean) {
    toggleMaterial(material, checked);
    setParadigmCards((current) => {
      if (checked) {
        if (current === null) return null;
        const next = new Set(current);
        ids.forEach((id) => next.add(id));
        return next.size === allParadigmIds.length ? null : next;
      }
      const next = current === null ? new Set(allParadigmIds) : new Set(current);
      ids.forEach((id) => next.delete(id));
      return next;
    });
    const sourceDeck = paradigmDeckFor(material);
    if (checked && sourceDeck) excludedCards.setMany(ids.map((cardId) => ({ deckId: sourceDeck.id, cardId })), false);
  }

  function changeParadigmValues(material: Material, values: readonly string[], checked: boolean) {
    const active = materials.has(material);
    if (!active && checked) {
      setMaterials((current) => new Set(current).add(material));
      setParadigmCards((current) => {
        const next = currentlySelectedParadigmIds(current);
        values.forEach((value) => next.add(value));
        return next.size === allParadigmIds.length ? null : next;
      });
    } else {
      setParadigmCards((current) => setValues(current, allParadigmIds, values, checked));
    }
    const sourceDeck = paradigmDeckFor(material);
    if (checked && sourceDeck) excludedCards.setMany(values.map((cardId) => ({ deckId: sourceDeck.id, cardId })), false);
  }

  function changeGrammarParent(checked: boolean) {
    setMaterials((current) => {
      const next = new Set(current);
      if (checked) {
        next.add("principal-parts");
        next.add("adjective-paradigms");
        next.add("participles");
        next.add("active-indicative-paradigms");
        next.add("active-subjunctive-paradigms");
        next.add("passive-indicative-paradigms");
        next.add("passive-subjunctive-paradigms");
      } else {
        next.delete("principal-parts");
        next.delete("adjective-paradigms");
        next.delete("participles");
        next.delete("active-indicative-paradigms");
        next.delete("active-subjunctive-paradigms");
        next.delete("passive-indicative-paradigms");
        next.delete("passive-subjunctive-paradigms");
      }
      return next;
    });
    setParadigmCards(checked ? null : new Set());
    if (checked) {
      const refs = [principalDeck, adjectiveParadigmDeck, participlesDeck, activeParadigmDeck, passiveParadigmDeck, activeSubjunctiveDeck, passiveSubjunctiveDeck].filter((item): item is DeckDefinition => Boolean(item)).flatMap((sourceDeck) => sourceDeck.cards.map((card) => ({ deckId: sourceDeck.id, cardId: card.id })));
      excludedCards.setMany(refs, false);
    }
  }

  function selectAllCards() {
    setMaterials(new Set<Material>(["vocabulary", "adjective-paradigms", "participles", "active-indicative-paradigms", "active-subjunctive-paradigms", "passive-indicative-paradigms", "passive-subjunctive-paradigms", "principal-parts"]));
    setVocabularyParts(null);
    setParadigmCards(null);
    excludedCards.clear();
    setIncludeSavedCards(true);
    translationVocab.selectAll();
  }

  function deselectAllCards() {
    setMaterials(new Set());
    setVocabularyParts(new Set());
    setParadigmCards(new Set());
    setIncludeSavedCards(false);
    translationVocab.selectNone();
  }

  const paradigmError = adjectiveParadigmError ?? participlesError ?? activeParadigmError ?? activeSubjunctiveError ?? passiveParadigmError ?? passiveSubjunctiveError;

  return (
    <main className="page-shell study-page latin-page">
      <style>{latinCardFitCss}</style>
      <div className="study-page-heading">
        <div><h1>Latin</h1></div>
      </div>

      {controls}
      {!user && <div className="guest-banner"><span>You are studying as a guest. Progress stays on this device.</span><Link to="/account">Sign in to sync</Link></div>}
      {(vocabularyError || paradigmError || savedCards.error || translationVocab.error) && <div className="inline-alert">{vocabularyError ?? paradigmError ?? savedCards.error ?? translationVocab.error}</div>}

      <StudyFilterMenu
        summary={`${selectedCards.length.toLocaleString()} cards in the current pool`}
        detail="Choose Latin vocabulary, grammar paradigms, Saved Cards, or any combination of them."
      >
        <FilterSection title="Study direction" description="Forward and Reverse keep separate review histories, mastery, timing, and scheduling.">
          <FilterDirectionControl direction={direction} onChange={setDirection} />
        </FilterSection>
        <FilterSection title="Quick select" description="Cards you save with the card button or S shortcut are private to your account or this guest browser." onAll={selectAllCards} onNone={deselectAllCards}>
          <SavedCardsFilter items={savedCardFilterItems} ready={savedCards.ready} onAllChange={changeSavedCards} onItemChange={changeSavedCardEntry} onItemsChange={changeSavedCardEntries} />
        </FilterSection>

        <TranslationVocabDeckFilter study={translationVocab} />

        <FilterDisclosure
          title="Latin (Dickinson)"
          ariaLabel="Latin Dickinson"
          count={vocabularyDeck?.cards.length ?? 997}
          summary={`${exactVocabularyState.selectedCount} of ${vocabularyDeck?.cards.length ?? 997} cards selected`}
          checked={exactVocabularyState.checked}
          mixed={exactVocabularyState.mixed}
          onCheckedChange={(checked) => {
            toggleMaterial("vocabulary", checked);
            setVocabularyParts(checked ? null : new Set());
            if (checked && vocabularyDeck) excludedCards.setMany(vocabularyDeck.cards.map((card) => ({ deckId: vocabularyDeck.id, cardId: card.id })), false);
          }}
        >
          {vocabularyDeck && <>
            <FilterSection title="Vocabulary categories" description="Select an entire category, or expand it through its subtypes to individual vocabulary cards.">
              {[...vocabularyGroups.entries()].map(([family, items]) => {
                const values = items.map((item) => item.value);
                const familyCards = vocabularyDeck.cards.filter((card) => values.includes(vocabularyPart(card)));
                const familySelectedCount = familyCards.filter((card) => vocabularyActive && selected(vocabularyParts, vocabularyPart(card)) && !excludedCards.isExcluded(vocabularyDeck.id, card.id)).length;
                const state = { checked: Boolean(familyCards.length && familySelectedCount === familyCards.length), mixed: familySelectedCount > 0 && familySelectedCount < familyCards.length, selectedCount: familySelectedCount };
                const count = items.reduce((sum, item) => sum + item.count, 0);
                if (items.length === 1) {
                  const item = items[0];
                  return <ExactCardGroup key={family} title={family} cards={familyCards} isSelected={isDickinsonCardSelected} onCardChange={(card,checked)=>changeDickinsonCards([card],checked)} onCardsChange={changeDickinsonCards} onGroupChange={checked=>changeVocabulary([item.value],checked)} chunkSize={25} labelForCard={card=>`#${card.rank} · ${card.front}`}/>;
                }
                return (
                  <FilterDisclosure
                    key={family}
                    title={family}
                    count={count}
                    summary={`${state.selectedCount} of ${familyCards.length} cards selected`}
                    checked={state.checked}
                    mixed={state.mixed}
                    onCheckedChange={(checked) => {
                      if (!vocabularyActive && checked) {
                        activateVocabularyOnly(values);
                        return;
                      }
                      changeVocabulary(values, checked);
                    }}
                    nested
                  >
                    <FilterSection title={family} description={`Choose all ${family.toLowerCase()} vocabulary or only specific types.`}>
                      {items.map((item) => {
                        const itemCards = vocabularyDeck.cards.filter((card) => vocabularyPart(card) === item.value);
                        return <ExactCardGroup key={item.value} title={item.value.includes(":") ? item.value.split(":").slice(1).join(":").trim() : item.value} cards={itemCards} isSelected={isDickinsonCardSelected} onCardChange={(card,checked)=>changeDickinsonCards([card],checked)} onCardsChange={changeDickinsonCards} onGroupChange={checked=>changeVocabulary([item.value],checked)} chunkSize={25} labelForCard={card=>`#${card.rank} · ${card.front}`}/>;
                      })}
                    </FilterSection>
                  </FilterDisclosure>
                );
              })}
            </FilterSection>

            <FilterDisclosure title="By frequency rank" summary={`${exactVocabularyState.selectedCount} of ${vocabularyDeck.cards.length} selected`} count={vocabularyDeck.cards.length} nested checked={exactVocabularyState.checked} mixed={exactVocabularyState.mixed} onCheckedChange={(checked) => changeDickinsonCards(vocabularyDeck.cards, checked)}>
              {dickinsonFrequencyGroups.map((band) => {
                const selectedCount = band.cards.filter(isDickinsonCardSelected).length;
                return <FilterDisclosure
                  key={band.start}
                  title={`Ranks ${band.start}–${band.end}`}
                  summary={`${selectedCount} of ${band.cards.length} selected`}
                  count={band.cards.length}
                  nested
                  checked={selectedCount === band.cards.length}
                  mixed={selectedCount > 0 && selectedCount < band.cards.length}
                  onCheckedChange={(checked) => changeDickinsonCards(band.cards, checked)}
                >
                  {groupDickinsonCardsByFrequencyRank(band.cards, 10).map((ten) => {
                    const tenSelectedCount = ten.cards.filter(isDickinsonCardSelected).length;
                    return <FilterDisclosure
                      key={ten.start}
                      title={`${ten.start}–${ten.end}`}
                      summary={`${tenSelectedCount} of ${ten.cards.length} selected`}
                      count={ten.cards.length}
                      nested
                      checked={tenSelectedCount === ten.cards.length}
                      mixed={tenSelectedCount > 0 && tenSelectedCount < ten.cards.length}
                      onCheckedChange={(checked) => changeDickinsonCards(ten.cards, checked)}
                    >
                      <FilterSection title="Exact cards">
                        {ten.cards.map((card) => <FilterCheckbox
                          key={card.id}
                          label={`#${card.rank} · ${card.front}`}
                          checked={isDickinsonCardSelected(card)}
                          onChange={(checked) => changeDickinsonCards([card], checked)}
                        />)}
                      </FilterSection>
                    </FilterDisclosure>;
                  })}
                </FilterDisclosure>;
              })}
            </FilterDisclosure>
          </>}
        </FilterDisclosure>

        <FilterDisclosure
          title="Grammar (Henle)"
          ariaLabel="Grammar Henle"
          count={allParadigmIds.length}
          summary={`${grammarSelectedCount} of ${allParadigmIds.length} grammar cards selected`}
          checked={grammarChecked}
          mixed={grammarMixed}
          onCheckedChange={changeGrammarParent}
        >
          <FilterDisclosure title="Principal Parts" count={principalIds.length}
            summary={`${principalCount} of ${principalIds.length} cards selected`}
            checked={principalCount === principalIds.length} mixed={principalCount > 0 && principalCount < principalIds.length}
            onCheckedChange={checked => changeParadigmDeck("principal-parts", principalIds, checked)}>
            <FilterSection title="Formation and uses">
              {principalDeck.cards.map(card => <FilterCheckbox key={card.id} label={card.front}
                checked={principalActive && principalCards.some(item => item.id === card.id)}
                onChange={checked => changeParadigmValues("principal-parts", [card.id], checked)} />)}
            </FilterSection>
          </FilterDisclosure>
          <AdjectiveDeckFilters
            deck={adjectiveParadigmDeck}
            active={adjectiveParadigmsActive}
            selection={paradigmCards}
            allParadigmIds={allParadigmIds}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
          <ParticipleDeckFilters
            deck={participlesDeck}
            active={participlesActive}
            selection={paradigmCards}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
          <ParadigmDeckFilters
            title="Active Indicative Paradigms"
            material="active-indicative-paradigms"
            deck={activeParadigmDeck}
            tenses={activeParadigmTenses}
            active={activeParadigmsActive}
            selection={paradigmCards}
            allParadigmIds={allParadigmIds}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
          <ParadigmDeckFilters
            title="Passive Indicative Paradigms"
            material="passive-indicative-paradigms"
            deck={passiveParadigmDeck}
            tenses={passiveParadigmTenses}
            active={passiveParadigmsActive}
            selection={paradigmCards}
            allParadigmIds={allParadigmIds}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
          <ParadigmDeckFilters
            title="Active Subjunctive Paradigms"
            material="active-subjunctive-paradigms"
            deck={activeSubjunctiveDeck}
            tenses={subjunctiveParadigmTenses}
            active={activeSubjunctiveActive}
            selection={paradigmCards}
            allParadigmIds={allParadigmIds}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
          <ParadigmDeckFilters
            title="Passive Subjunctive Paradigms"
            material="passive-subjunctive-paradigms"
            deck={passiveSubjunctiveDeck}
            tenses={subjunctiveParadigmTenses}
            active={passiveSubjunctiveActive}
            selection={paradigmCards}
            allParadigmIds={allParadigmIds}
            isExcluded={excludedCards.isExcluded}
            onRestore={excludedCards.restore}
            onExclude={excludedCards.exclude}
            onDeckChange={changeParadigmDeck}
            onValuesChange={changeParadigmValues}
          />
        </FilterDisclosure>
      </StudyFilterMenu>

      {cloudSettings.error && <div className="inline-alert">Study preferences were not synced: {cloudSettings.error}</div>}
      {vocabularyDeck && cloudSettings.ready && savedCards.ready && translationVocab.ready ? (
        <SelectedCardsProvider items={currentlySelectedItems} onChange={(item, checked) => checked ? excludedCards.restore(item.deckId, item.cardId) : excludedCards.exclude(item.deckId, item.cardId)}><MultiSourceStudySession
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
          cardMeta={(card, source) => source.deck.id === vocabularyDeck.id
            ? `Entry ${Number(card.metadata?.deckPosition ?? 0)} of ${vocabularyDeck.cards.length} · Dickinson rank ${card.rank}`
            : source.deck.id === participlesDeck?.id ? "Participles · formation rule"
            : source.deck.id === principalDeck.id ? "Grammar (Henle) · Principal Parts" : `${card.category ?? "Latin paradigm"} · whole paradigm`}
          priorityPrompt={(card, copy) => String(card.metadata?.studySource).includes("paradigm") ? (direction === "reverse" ? "Identify the complete paradigm" : `${card.front} · Complete chart`) : copy.prompt}
          renderFront={(card, copy, source) => {
            if (source.deck.id === principalDeck.id) return <span className="study-prompt reverse-text-prompt">{copy.prompt}</span>;
            if (source.deck.id === participlesDeck?.id) return <span className="study-prompt reverse-text-prompt">{card.front}</span>;
            const isParadigm = source.deck.id === adjectiveParadigmDeck?.id || source.deck.id === activeParadigmDeck?.id || source.deck.id === passiveParadigmDeck?.id || source.deck.id === activeSubjunctiveDeck?.id || source.deck.id === passiveSubjunctiveDeck?.id;
            if (isParadigm) {
              if (source.direction === "reverse") return <span className="henle-chart-face"><span className="chart-instruction">Identify this paradigm.</span><LatinParadigmTable card={card} revealed /></span>;
              return <span className="henle-chart-face"><strong className="henle-card-title">{card.front}</strong><span className="chart-instruction">Reconstruct the complete paradigm from memory.</span><LatinParadigmTable card={card} revealed={false} /></span>;
            }
            return <>
              <span className={source.direction === "forward" ? "latin-front" : "study-prompt reverse-text-prompt"}>{copy.prompt}</span>
              {source.deck.id === vocabularyDeck.id && source.direction === "forward" &&
                <MedievalLatinAudio assetId={card.id} label={card.front} />}
            </>;
          }}
          renderBack={(card, copy, source) => {
            if (source.deck.id === principalDeck.id) return <div className="answer-block latin-card-auto-fit">
              <strong className="study-answer">{copy.answer}</strong>
              {source.direction === "forward" && card.notes && <span className="answer-notes">{card.notes}</span>}
            </div>;
            if (source.deck.id === participlesDeck?.id) {
              return <div className="answer-block latin-card-auto-fit latin-participle-answer">
                <span className="participle-answer-row">
                  <strong className="participle-answer-label">Formation</strong>
                  <span className="participle-answer-value">{String(card.metadata?.formation ?? copy.answer)}</span>
                </span>
                <span className="participle-answer-row">
                  <strong className="participle-answer-label">Declension</strong>
                  <span className="participle-answer-value">{String(card.metadata?.declension ?? "")}</span>
                </span>
                <span className="participle-answer-example">
                  <strong>Example</strong> <span>{String(card.metadata?.example ?? "")}</span>
                </span>
                <MedievalLatinAudio assetId={card.id} label={card.front} />
              </div>;
            }
            const isParadigm = source.deck.id === adjectiveParadigmDeck?.id || source.deck.id === activeParadigmDeck?.id || source.deck.id === passiveParadigmDeck?.id || source.deck.id === activeSubjunctiveDeck?.id || source.deck.id === passiveSubjunctiveDeck?.id;
            if (isParadigm) {
              if (source.direction === "reverse") return <span className={source.deck.id === adjectiveParadigmDeck?.id ? "answer-block latin-card-auto-fit latin-adjective-answer" : "answer-block"}>
                <strong className="henle-card-title">{card.front}</strong>
                {typeof card.metadata?.terminationLabel === "string" && <span className="answer-notes">{card.metadata.terminationLabel}</span>}
                {typeof card.metadata?.terminationDetail === "string" && <span className="answer-notes">{card.metadata.terminationDetail}</span>}
                {card.notes && <span className="answer-notes">{card.notes}</span>}
              </span>;
              return <span className={source.deck.id === adjectiveParadigmDeck?.id ? "henle-chart-face latin-card-auto-fit latin-adjective-answer" : "henle-chart-face"}>
                <strong className="henle-card-title">{card.front}</strong>
                {typeof card.metadata?.terminationLabel === "string" && <span className="answer-notes">{card.metadata.terminationLabel}</span>}
                {typeof card.metadata?.terminationDetail === "string" && <span className="answer-notes">{card.metadata.terminationDetail}</span>}
                <LatinParadigmTable card={card} revealed />
              </span>;
            }
            return <>
              {source.deck.id === vocabularyDeck.id && Number.isInteger(card.rank) && <span className="dickinson-rank-badge" aria-label={`Dickinson frequency rank ${card.rank}`}>#{card.rank}</span>}
              <div className="answer-block"><strong className={source.direction === "reverse" ? "latin-front compact-latin" : "study-answer"}>{copy.answer}</strong>{card.notes && <span className="answer-notes">{card.notes}</span>}
                {source.deck.id === vocabularyDeck.id &&
                  <MedievalLatinAudio assetId={card.id} label={card.front} />}
              </div>
            </>;
          }}
        /></SelectedCardsProvider>
      ) : (
        <div className="study-loading panel-surface"><span className="loading-mark">A</span><p>Preparing Latin…</p></div>
      )}
    </main>
  );
}
