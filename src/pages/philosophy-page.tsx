import { Download, FileUp, Plus, Trash2, BookOpenText } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../features/auth/auth-context";
import { MultiSourceStudySession, type StudySourceDefinition } from "../features/study/multi-source-study-session";
import { useCardExclusions } from "../features/study/card-exclusions";
import { loadIncludeSavedCards, saveIncludeSavedCards, savedCardRef, useSavedCards } from "../features/study/saved-cards";
import { SavedCardsFilter } from "../features/study/saved-cards-filter";
import { StudyWorkspaces, workspaceScope, type StudyWorkspace, type WorkspaceStorage } from "../features/study/study-workspaces";
import { loadLocalStudyReviewSetup, normalizeStudyReviewSetup, restoreCardExclusions, saveLocalStudyReviewSetup, useSyncedStudySettings } from "../features/study/synced-study-settings";
import { SelectedCardsProvider } from "../features/study/selected-cards-context";
import { StudyFilterMenu, FilterSection, FilterDisclosure, FilterCheckbox, FilterDirectionControl } from "../features/study/study-filter-menu";
import type { DeckDefinition, SelectionMode, StudyDirection } from "../features/study/types";
import {
  mergePhilosophyCards, parsePhilosophyExport, PHILOSOPHY_CARDS_KEY,
  PHILOSOPHY_DECK_ID, LITERATURE_DECK_ID, LITERATURE_CARDS_KEY, serializePhilosophyCards,
} from "../features/philosophy/philosophy-cards";
import type { PhilosophyCard } from "../features/philosophy/philosophy-cards";
import { PhilosophyCardAudio } from "../features/philosophy/philosophy-card-audio";
import { inPhilosophyCore } from "../features/philosophy/philosophy-core";
import { philosophyStyles } from "./philosophy-page-styles";

type Draft = { front: string; back: string; category: string; source: string; notes: string };
const EMPTY: Draft = { front: "", back: "", category: "", source: "", notes: "" };
const PhilosophyStats = lazy(() => import("./stats-page").then(module => ({ default: module.PhilosophyStats })));
const LEGACY_EXCLUDED_KEY = "greek-latin-study:philosophy-excluded-cards:v1";
const EXCLUDED_KEY = "greeklatinstudy:philosophy:card-exclusions:v1";
export const COURSE_LABELS = {
  philosophy: "THEO 435: Modernity and Its Critics",
  litr485: "LITR 485: Russian Literature",
} as const;
export type PrivateCourse = keyof typeof COURSE_LABELS;
type CourseProps = { course: PrivateCourse; onCourseChange: (course: PrivateCourse) => void; literatureSelection: { essentialIds: ReadonlySet<string>; seedIds: ReadonlySet<string>; practiceIds: ReadonlySet<string> } | null };
type Scope = "core" | "all" | "practice";

function legacyCompatibleStorage(storage: WorkspaceStorage, migrateLegacy: boolean): WorkspaceStorage {
  return {
    setItem: storage.setItem,
    getItem(key) {
      try {
        const current = storage.getItem(key);
        if (current !== null || key !== EXCLUDED_KEY || !migrateLegacy) return current;
        const legacy: unknown = JSON.parse(localStorage.getItem(LEGACY_EXCLUDED_KEY) ?? "[]");
        return Array.isArray(legacy) ? JSON.stringify(legacy.filter((id): id is string =>
          typeof id === "string").map(id => savedCardRef(PHILOSOPHY_DECK_ID, id))) : null;
      } catch { return null; }
    },
  };
}
function loadScope(storage: WorkspaceStorage, key: string, hasPractice: boolean): Scope {
  const stored = storage.getItem(key);
  if (stored === '"all"') return "all";
  return hasPractice && stored === '"practice"' ? "practice" : "core";
}

function loadInitialCards(key: string): { cards: PhilosophyCard[]; error: string | null } {
  try {
    const stored = localStorage.getItem(key);
    return { cards: stored ? parsePhilosophyExport(JSON.parse(stored)) : [], error: null };
  } catch {
    return { cards: [], error: "Saved card data could not be read. Export or recover the browser data before editing; new edits will replace that copy." };
  }
}

export function PhilosophyPage(courseProps: CourseProps) {
  return <StudyWorkspaces key={courseProps.course} language={courseProps.course}>{props => <PhilosophyWorkspacePage {...props} {...courseProps} />}</StudyWorkspaces>;
}

function PhilosophyWorkspacePage({ workspace, storage: workspaceStorage, controls, course, onCourseChange, literatureSelection }: CourseProps & {
  workspace: StudyWorkspace; storage: WorkspaceStorage; controls: ReactNode;
}) {
  const { user, configured } = useAuth();
  const literature = course === "litr485";
  const practiceIds = literature ? literatureSelection?.practiceIds : undefined;
  const hasPractice = Boolean(practiceIds?.size);
  const deckId = literature ? LITERATURE_DECK_ID : PHILOSOPHY_DECK_ID;
  const cardsKey = literature ? LITERATURE_CARDS_KEY : PHILOSOPHY_CARDS_KEY;
  const deckTitle = literature ? "Russian Literature" : "Philosophy";
  const scopeKey = `greeklatinstudy:${course}-filters:v1`;
  const storage = useMemo(() => legacyCompatibleStorage(workspaceStorage, !literature && !workspaceScope(workspace)), [literature, workspace, workspaceStorage]);
  const initial = useMemo(() => loadInitialCards(cardsKey), [cardsKey]);
  const [cards, setCards] = useState<PhilosophyCard[]>(initial.cards);
  const [dirty, setDirty] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(initial.error);
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"cards" | "study" | "stats">("study");
  const [statsSessionId, setStatsSessionId] = useState<string | null>(null);
  const [resumeSession, setResumeSession] = useState<{id: string; startedAt: number; name?: string} | null>(null);
  const [scope, setScope] = useState(() => loadScope(storage, scopeKey, hasPractice));
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const excludedCards = useCardExclusions(course, storage);
  const savedCards = useSavedCards(course, user);
  const [includeSavedCards, setIncludeSavedCards] = useState(() => loadIncludeSavedCards(course, storage));
  const [initialSetup] = useState(() => loadLocalStudyReviewSetup(course, storage));
  const [direction, setDirection] = useState<StudyDirection>(initialSetup.direction);
  const [reviewMode, setReviewMode] = useState<SelectionMode>(initialSetup.reviewMode);
  const [adaptiveStrength, setAdaptiveStrength] = useState<1 | 2 | 3>(initialSetup.adaptiveStrength);
  const [importing, setImporting] = useState(false);
  const cloudSettings = useSyncedStudySettings(course, user, {
    version: 1, scope, direction, reviewMode, adaptiveStrength, includeSavedCards,
    excludedCardRefs: [...excludedCards.refs].sort(),
  }, (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    const stored = value as Record<string, unknown>;
    if (stored.scope === "core" || stored.scope === "all" || (hasPractice && stored.scope === "practice")) setScope(stored.scope);
    if (typeof stored.includeSavedCards === "boolean") setIncludeSavedCards(stored.includeSavedCards);
    const exclusions = restoreCardExclusions(stored.excludedCardRefs);
    if (exclusions) excludedCards.replace(exclusions);
    const setup = normalizeStudyReviewSetup(stored);
    setDirection(setup.direction);
    setReviewMode(setup.reviewMode);
    setAdaptiveStrength(setup.adaptiveStrength);
  }, workspaceScope(workspace));

  useEffect(() => {
    try { storage.setItem(scopeKey, JSON.stringify(scope)); } catch { /* Local storage unavailable. */ }
    saveIncludeSavedCards(course, includeSavedCards, storage);
    saveLocalStudyReviewSetup(course, { direction, reviewMode, adaptiveStrength }, storage);
  }, [course, scope, scopeKey, includeSavedCards, direction, reviewMode, adaptiveStrength, storage]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${deckTitle} study room`;
    return () => {
      document.title = previousTitle;
    };
  }, [deckTitle]);

  useEffect(() => {
    if (!dirty) return;
    try {
      localStorage.setItem(cardsKey, serializePhilosophyCards(cards));
      setStorageError(null);
    } catch {
      setStorageError("Could not save card changes in this browser. Export the deck before leaving.");
    }
  }, [cardsKey, cards, dirty]);

  const standardCards = useMemo(() => practiceIds?.size ? cards.filter(card => !practiceIds.has(card.id)) : cards, [cards, practiceIds]);
  const practiceCards = useMemo(() => practiceIds?.size ? cards.filter(card => practiceIds.has(card.id)) : [], [cards, practiceIds]);
  const coreCards = useMemo(() => standardCards.filter((card) => literature ? Boolean(literatureSelection && (literatureSelection.essentialIds.has(card.id) || !literatureSelection.seedIds.has(card.id))) : inPhilosophyCore(card.id)), [standardCards, literature, literatureSelection]);
  const practice = hasPractice && scope === "practice";
  const activeCards = practice ? practiceCards : scope === "all" ? standardCards : coreCards;
  const topicGroups = useMemo(() => {
    const groups = new Map<string, PhilosophyCard[]>();
    for (const card of activeCards) {
      const key = card.category || "Uncategorized";
      const items = groups.get(key) ?? [];
      items.push(card);
      groups.set(key, items);
    }
    return [...groups.entries()];
  }, [activeCards]);
  function isSelected(id: string) { return !excludedCards.isExcluded(deckId, id); }
  function selectCards(ids: readonly string[], checked: boolean) {
    excludedCards.setMany(ids.map(cardId => ({ deckId, cardId })), !checked);
  }
  const savedEntries = useMemo(() => (practice ? practiceCards : standardCards).flatMap(card => {
    const key = savedCardRef(deckId, card.id);
    return savedCards.refs.has(key) ? [{ key, card }] : [];
  }), [practice, practiceCards, standardCards, deckId, savedCards.refs]);
  function changeSavedCards(checked: boolean) {
    setIncludeSavedCards(checked);
    if (checked) selectCards(savedEntries.map(({ card }) => card.id), true);
  }
  function changeSavedEntries(keys: readonly string[], checked: boolean) {
    const targets = new Set(keys);
    const ids = savedEntries.filter(entry => targets.has(entry.key)).map(({card}) => card.id);
    if (!ids.length) return;
    if (checked && !includeSavedCards) {
      setIncludeSavedCards(true);
      selectCards(savedEntries.map(({ card }) => card.id), false);
    }
    selectCards(ids, checked);
  }

  const visibleList = useMemo(() => activeCards.filter((card) => {
    const text = [card.front, card.back, card.category, card.source, card.notes].join(" ").toLowerCase();
    return text.includes(query.toLowerCase());
  }), [activeCards, query]);
  const authorGroups = useMemo(() => {
    const groups = new Map<string, PhilosophyCard[]>();
    for (const card of visibleList) {
      const author = card.category || "Uncategorized";
      const group = groups.get(author) ?? [];
      group.push(card);
      groups.set(author, group);
    }
    return [...groups.entries()];
  }, [visibleList]);
  const deck = useMemo<DeckDefinition>(() => ({
    id: deckId, slug: literature ? "litr485-study" : "philosophy-study", title: deckTitle,
    eyebrow: "Private study room", description: COURSE_LABELS[course], language: "other",
    cards: cards.map((card) => ({ ...card, deckId })),
    supportsReverse: true,
  }), [cards, course, deckId, deckTitle, literature]);
  const selectedCards = useMemo(() => {
    const scopeIds = new Set(activeCards.map(card => card.id));
    return deck.cards.filter(card => {
      const ref = savedCardRef(deck.id, card.id);
      if (Boolean(practiceIds?.has(card.id)) !== practice) return false;
      return !excludedCards.refs.has(ref) && (scopeIds.has(card.id) || (includeSavedCards && savedCards.refs.has(ref)));
    });
  }, [activeCards, deck, excludedCards.refs, includeSavedCards, practice, practiceIds, savedCards.refs]);
  const sources = useMemo<StudySourceDefinition[]>(() => selectedCards.length ? [{
    id: deckId, label: deckTitle, deck, cards: selectedCards, studyKey: direction, direction,
  }] : [], [deck, deckId, deckTitle, direction, selectedCards]);
  const resetKey = JSON.stringify([scope, direction, selectedCards.map(card => card.id)]);
  const studyReady = cloudSettings.ready && savedCards.ready;

  function saveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as Draft;
    if (!next.front || !next.back) { setNotice("Both a question and answer are required."); return; }
    const entry: PhilosophyCard = { id: editingId ?? crypto.randomUUID(), ...next };
    setCards((current) => editingId
      ? current.map((card) => card.id === editingId ? entry : card)
      : [...current, entry]);
    setDirty(true);
    setDraft(EMPTY);
    setEditingId(null);
    setNotice(editingId ? "Card updated." : "Card added.");
  }

  function editCard(card: PhilosophyCard) {
    setDraft({ front: card.front, back: card.back, category: card.category ?? "", source: card.source ?? "", notes: card.notes ?? "" });
    setEditingId(card.id);
    setView("cards");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteCard(card: PhilosophyCard) {
    if (!window.confirm("Delete this card? The card's study history will not be deleted.")) return;
    setCards((current) => current.filter((item) => item.id !== card.id));
    setDirty(true);
    if (editingId === card.id) { setEditingId(null); setDraft(EMPTY); }
    setNotice("Card deleted.");
  }

  async function importFile(file: File) {
    setImporting(true);
    setNotice("");
    try {
      let imported: PhilosophyCard[];
      if (file.name.toLowerCase().endsWith(".json")) {
        const source: unknown = JSON.parse(await file.text());
        if (source && typeof source === "object" && "version" in source) {
          imported = parsePhilosophyExport(source);
        } else {
          const { jsonToCards } = await import("../features/decks/import-parser");
          imported = jsonToCards(source).map((card) => ({
            id: crypto.randomUUID(), front: card.front, back: card.back,
            category: card.category, source: card.source, notes: card.notes,
          }));
        }
      } else {
        const { parseDeckImport } = await import("../features/decks/import-parser");
        const parsed = await parseDeckImport(file);
        imported = parsed.map((card) => ({
          id: crypto.randomUUID(), front: card.front, back: card.back,
          category: card.category, source: card.source, notes: card.notes,
        }));
      }
      if (!imported.length) throw new Error("No valid cards were found.");
      setCards((current) => mergePhilosophyCards(current, imported));
      setDirty(true);
      setNotice("Imported " + imported.length + " cards. Matching export IDs were updated; other cards were preserved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The file could not be imported.");
    } finally {
      setImporting(false);
    }
  }

  function exportCards() {
    const url = URL.createObjectURL(new Blob([serializePhilosophyCards(cards)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${course}-cards.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Deck exported. Keep this file to move your cards to another browser.");
  }

  return <main className="page-shell philosophy-page">
    <style>{philosophyStyles}</style>
    <header className="philosophy-header">
      <Link className="philosophy-brand" to="/"><BookOpenText size={20} /> Greek &amp; Latin Study</Link>
      <span className="philosophy-unlisted">Unlisted page</span>
    </header>

    <section className="philosophy-intro">
      <div><p className="eyebrow">Personal study collection</p><h1>{deckTitle} flashcards</h1><p>{hasPractice ? "Review Essential or All cards by author, or choose Exam Practice for scene analysis, comparisons, and essay drills." : "Choose Essential or All, then study by author or from Saved Cards. Workspaces and Stats use the same study tools as the language decks."}</p></div>
      <span className="philosophy-card-count">{activeCards.length} {activeCards.length === 1 ? "card" : "cards"}</span>
    </section>

    <label className="philosophy-course"><strong>Course cards</strong>
      <select value={course} onChange={(event) => {
        if (document.querySelector(".flashcard-scene.is-backtracking")) {
          setNotice("Save the corrected grade before switching courses.");
          return;
        }
        onCourseChange(event.target.value as PrivateCourse);
      }}>
        {Object.entries(COURSE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <div className="philosophy-tabs" role="tablist" aria-label={`${deckTitle} deck sections`}>
      <button type="button" role="tab" aria-selected={view === "study"} className={view === "study" ? "is-active" : ""} onClick={() => { setResumeSession(null); setView("study"); }}>Study flashcards</button>
      <button type="button" role="tab" aria-selected={view === "cards"} className={view === "cards" ? "is-active" : ""} onClick={() => setView("cards")}>Manage cards</button>
      <button type="button" role="tab" aria-selected={view === "stats"} className={view === "stats" ? "is-active" : ""} onClick={() => { setStatsSessionId(null); setView("stats"); }}>Stats</button>
    </div>
    {view === "study" && controls}
    {view === "study" && <p className="philosophy-storage-note">{user
      ? "Sessions, saved cards, and review progress sync to this study account."
      : configured
        ? <>Guest study is saved on this device. <Link to="/account" target="_blank" rel="noopener noreferrer">Sign in to your study account</Link> to sync across devices, then return to this private tab.</>
        : "Guest study is saved on this device."}</p>}
    {view !== "stats" && (standardCards.length > coreCards.length || hasPractice) && <div className="philosophy-scope" role="group" aria-label="Study category">
      <button type="button" disabled={!cloudSettings.ready} aria-pressed={scope === "core"} onClick={() => setScope("core")}>Essential cards ({coreCards.length})</button>
      <button type="button" disabled={!cloudSettings.ready} aria-pressed={scope === "all"} onClick={() => setScope("all")}>All cards ({standardCards.length})</button>
      {hasPractice && <button type="button" disabled={!cloudSettings.ready} aria-pressed={practice} onClick={() => setScope("practice")}>Exam Practice ({practiceCards.length})</button>}
    </div>}
    {view === "cards" && <p className="philosophy-storage-note">The complete private link opens this page; anyone who has it can access the deck. Card edits are saved in this browser, not automatically synced. Export a backup to retain your changes.</p>}
    {storageError && <p className="philosophy-error" role="alert">{storageError}</p>}
    {notice && <p className="philosophy-notice" role="status">{notice}</p>}

    {view === "stats" ? <Suspense fallback={<p role="status">Loading study Stats…</p>}>
      <PhilosophyStats deck={deck} initialSessionId={statsSessionId} onStudy={session => {
        setResumeSession(session?.id === workspace.id ? null : session ?? null);
        setView("study");
      }} />
    </Suspense> : view === "cards" ? <div className="philosophy-manager">
      <section className="panel-surface philosophy-editor" aria-label="Card editor">
        <h2>{editingId ? "Edit card" : "Add a card"}</h2>
        <form onSubmit={saveCard}>
          <label>Question / front<textarea required rows={3} value={draft.front} onChange={(event) => setDraft((current) => ({ ...current, front: event.target.value }))} placeholder="What is the central claim?" /></label>
          <label>Answer / back<textarea required rows={5} value={draft.back} onChange={(event) => setDraft((current) => ({ ...current, back: event.target.value }))} placeholder="State the answer or argument." /></label>
          <label>{literature ? "Author or topic" : "Philosopher or topic"}<input value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} placeholder="e.g., Aristotle" /></label>
          <label>Source / work<input value={draft.source} onChange={(event) => setDraft((current) => ({ ...current, source: event.target.value }))} placeholder="e.g., Metaphysics Z" /></label>
          <label>Notes (optional)<textarea rows={3} value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} /></label>
          <div className="philosophy-actions"><button type="submit" className="primary-button"><Plus size={16} /> {editingId ? "Save changes" : "Add card"}</button>{editingId && <button type="button" className="small-outline-button" onClick={() => { setDraft(EMPTY); setEditingId(null); }}>Cancel</button>}</div>
        </form>
        <div className="philosophy-file-actions">
          <h3>Import or export</h3>
          <label className="small-outline-button philosophy-file-label"><FileUp size={16} /> {importing ? "Importing…" : "Import CSV, Excel, or JSON"}<input type="file" disabled={importing} accept=".csv,.xlsx,.xls,.json" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importFile(file); }} /></label>
          <button type="button" className="small-outline-button" disabled={!cards.length} onClick={exportCards}><Download size={16} /> Export cards</button>
        </div>
      </section>
      <section className="panel-surface philosophy-list" aria-label={`Saved ${deckTitle} cards`}>
        <div className="philosophy-list-heading"><h2>Card collection</h2><span>{visibleList.length} shown</span></div>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions, authors, or works" aria-label={`Search ${deckTitle} cards`} />
        {authorGroups.length ? <div className="philosophy-collection-groups">
          {authorGroups.map(([author, group], index) => <details key={author} className="philosophy-author-group" open={Boolean(query.trim()) || index === 0}>
            <summary><span className="philosophy-author-name">{author}</span><span className="philosophy-author-count">{group.length} {group.length === 1 ? "card" : "cards"}</span></summary>
            <ul>{group.map((card) => <li key={card.id}>
              <div><span className="philosophy-topic">{card.source || deckTitle}</span><strong>{card.front}</strong><p>{card.back}</p></div>
              <div className="philosophy-item-actions"><button type="button" className="small-outline-button" onClick={() => editCard(card)}>Edit</button><button type="button" className="small-outline-button" aria-label={"Delete card: " + card.front} onClick={() => deleteCard(card)}><Trash2 size={15} /></button></div>
            </li>)}</ul>
          </details>)}
        </div> : <p className="philosophy-empty">{cards.length ? "No cards match this search." : "No cards yet. Add one above or import a deck."}</p>}
      </section>
    </div> : <section className="philosophy-study">
      {(cloudSettings.error || savedCards.error) && <p className="inline-alert" role="status">Account sync needs attention: {cloudSettings.error ?? savedCards.error}</p>}
      {!studyReady ? <p className="panel-surface study-loading" role="status">Loading your study setup…</p> : <>
      <StudyFilterMenu summary={`${selectedCards.length} cards selected`}>
        <FilterSection title="Study direction" description="Forward and Reverse retain separate review histories.">
          <FilterDirectionControl direction={direction} onChange={setDirection} labels={{ forward: "Question → Answer", reverse: "Answer → Question" }} />
        </FilterSection>
        <FilterSection title="Quick select" description="Select or deselect cards in the current study category." onAll={() => selectCards(activeCards.map((card) => card.id), true)} onNone={() => selectCards(activeCards.map((card) => card.id), false)}>
          <span className="philosophy-filter-tip">Use the headings below to choose topics or individual cards without resetting review history.</span>
        </FilterSection>
        <SavedCardsFilter items={savedEntries.map(({key, card}) => ({
          key, label: card.front, category: card.category || "Uncategorized",
          checked: includeSavedCards && isSelected(card.id),
        }))} ready={savedCards.ready} onAllChange={changeSavedCards}
          onItemChange={(key, checked) => changeSavedEntries([key], checked)} onItemsChange={changeSavedEntries} />
        {topicGroups.map(([author, group]) => {
          const selectedCount = group.filter((card) => isSelected(card.id)).length;
          return <FilterDisclosure key={author} title={author} count={group.length} summary={`${selectedCount} of ${group.length} cards selected`}
            checked={selectedCount === group.length} mixed={selectedCount > 0 && selectedCount < group.length}
            onCheckedChange={(checked) => selectCards(group.map((card) => card.id), checked)}>
            <FilterSection title={author} description="Choose individual cards.">
              {group.map((card) => <FilterCheckbox key={card.id} label={card.front} checked={isSelected(card.id)} onChange={(checked) => selectCards([card.id], checked)} hint={card.source || undefined} />)}
            </FilterSection>
          </FilterDisclosure>;
        })}
      </StudyFilterMenu>
      {selectedCards.length ? <SelectedCardsProvider items={selectedCards.map((card) => ({ key: `${deck.id}:${card.id}`, deckId: deck.id, cardId: card.id, label: `${card.category || deckTitle} · ${card.front}` }))}
        onChange={(item, checked) => selectCards([item.cardId], checked)}>
        <MultiSourceStudySession deck={deck} sources={sources} direction={direction} resetKey={resetKey}
          workspace={workspaceScope(workspace) && !resumeSession ? workspace : undefined}
          resumeSession={resumeSession}
          onOpenStats={id => { setStatsSessionId(id); setView("stats"); }}
          reviewMode={reviewMode} onReviewModeChange={setReviewMode}
          reviewAdaptiveStrength={adaptiveStrength} onReviewAdaptiveStrengthChange={setAdaptiveStrength}
          savedCardRefs={savedCards.refs} onToggleSavedCard={savedCards.toggleSaved}
          onDeselectCard={excludedCards.exclude} onRestoreCard={excludedCards.restore}
          renderFront={(_card, copy) => <><span className="study-prompt philosophy-copy">{copy.prompt}</span><PhilosophyCardAudio text={copy.prompt} /></>}
          renderBack={(card, copy) => <div className="answer-block"><strong className="study-answer philosophy-copy">{copy.answer}</strong>{card.notes && <span className="answer-notes philosophy-copy">{card.notes}</span>}{card.source && <small>{card.source}</small>}<PhilosophyCardAudio text={copy.answer} /></div>}
        />
      </SelectedCardsProvider> : <section className="panel-surface philosophy-empty">
        <h2>No cards currently selected</h2><p>Open Choose cards to select individual authors or restore the whole pool.</p>
        <button type="button" className="primary-button" onClick={() => selectCards(activeCards.map((card) => card.id), true)}>Select all {activeCards.length} cards</button>
      </section>}
      </>}
      {cards.length === 0 && <button type="button" className="small-outline-button" onClick={() => setView("cards")}>Add cards</button>}
    </section>}
  </main>;
}
