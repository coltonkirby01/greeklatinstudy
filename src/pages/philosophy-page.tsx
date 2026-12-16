import { Download, FileUp, Plus, Trash2, BookOpenText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { StudySession } from "../features/study/study-session";
import type { DeckDefinition, StudyDirection } from "../features/study/types";
import {
  mergePhilosophyCards, parsePhilosophyExport, PHILOSOPHY_CARDS_KEY,
  PHILOSOPHY_DECK_ID, serializePhilosophyCards,
} from "../features/philosophy/philosophy-cards";
import type { PhilosophyCard } from "../features/philosophy/philosophy-cards";
import { inPhilosophyCore } from "../features/philosophy/philosophy-core";
import { philosophyStyles } from "./philosophy-page-styles";

type Draft = { front: string; back: string; category: string; source: string; notes: string };
const EMPTY: Draft = { front: "", back: "", category: "", source: "", notes: "" };

function loadInitialCards(): { cards: PhilosophyCard[]; error: string | null } {
  try {
    const stored = localStorage.getItem(PHILOSOPHY_CARDS_KEY);
    return { cards: stored ? parsePhilosophyExport(JSON.parse(stored)) : [], error: null };
  } catch {
    return { cards: [], error: "Saved card data could not be read. Export or recover the browser data before editing; new edits will replace that copy." };
  }
}

export function PhilosophyPage() {
  const initial = useMemo(loadInitialCards, []);
  const [cards, setCards] = useState<PhilosophyCard[]>(initial.cards);
  const [dirty, setDirty] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(initial.error);
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"cards" | "study">("study");
  const [scope, setScope] = useState<"core" | "all">("core");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [direction, setDirection] = useState<StudyDirection>("forward");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    const previousRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = previousRobots ?? document.createElement("meta");
    const previousContent = robots.content;
    if (!previousRobots) { robots.name = "robots"; document.head.append(robots); }
    robots.content = "noindex, nofollow, noarchive";
    document.title = "Philosophy study room";
    return () => {
      document.title = previousTitle;
      if (previousRobots) robots.content = previousContent;
      else robots.remove();
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    try {
      localStorage.setItem(PHILOSOPHY_CARDS_KEY, serializePhilosophyCards(cards));
      setStorageError(null);
    } catch {
      setStorageError("Could not save card changes in this browser. Export the deck before leaving.");
    }
  }, [cards, dirty]);

  const coreCards = useMemo(() => cards.filter((card) => inPhilosophyCore(card.id)), [cards]);
  const activeCards = scope === "core" ? coreCards : cards;
  const topics = useMemo(() => [...new Set(activeCards.map((card) => card.category).filter(Boolean))].sort(), [activeCards]);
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
    id: PHILOSOPHY_DECK_ID, slug: "philosophy-study", title: "Philosophy",
    eyebrow: "Private study room", description: "Personal philosophy flashcards", language: "other",
    cards: activeCards.map((card) => ({ ...card, deckId: PHILOSOPHY_DECK_ID })),
    supportsReverse: true,
  }), [activeCards]);
  const selectedCards = useMemo(() => category === "all" ? deck.cards : deck.cards.filter((card) => card.category === category), [deck.cards, category]);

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
    link.download = "philosophy-cards.json";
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
      <div><p className="eyebrow">Personal study collection</p><h1>Philosophy flashcards</h1><p>Build cards by philosopher, work, or topic; then review them using the existing study system.</p></div>
      <span className="philosophy-card-count">{activeCards.length} {activeCards.length === 1 ? "card" : "cards"}</span>
    </section>

    <div className="philosophy-tabs" role="tablist" aria-label="Philosophy deck sections">
      <button type="button" role="tab" aria-selected={view === "study"} className={view === "study" ? "is-active" : ""} onClick={() => setView("study")}>Study flashcards</button>
      <button type="button" role="tab" aria-selected={view === "cards"} className={view === "cards" ? "is-active" : ""} onClick={() => setView("cards")}>Manage cards</button>
    </div>
    {cards.length > coreCards.length && <div className="philosophy-scope" role="group" aria-label="Deck size">
      <button type="button" aria-pressed={scope === "core"} onClick={() => { setScope("core"); setCategory("all"); }}>Essential cards ({coreCards.length})</button>
      <button type="button" aria-pressed={scope === "all"} onClick={() => { setScope("all"); setCategory("all"); }}>All cards ({cards.length})</button>
    </div>}
    <p className="philosophy-storage-note">The complete private link opens this page; anyone who has it can access the deck. Card edits are saved in this browser, not automatically synced. Export a backup to retain your changes.</p>
    {storageError && <p className="philosophy-error" role="alert">{storageError}</p>}
    {notice && <p className="philosophy-notice" role="status">{notice}</p>}

    {view === "cards" ? <div className="philosophy-manager">
      <section className="panel-surface philosophy-editor" aria-label="Card editor">
        <h2>{editingId ? "Edit card" : "Add a card"}</h2>
        <form onSubmit={saveCard}>
          <label>Question / front<textarea required rows={3} value={draft.front} onChange={(event) => setDraft((current) => ({ ...current, front: event.target.value }))} placeholder="What is the central claim?" /></label>
          <label>Answer / back<textarea required rows={5} value={draft.back} onChange={(event) => setDraft((current) => ({ ...current, back: event.target.value }))} placeholder="State the answer or argument." /></label>
          <label>Philosopher or topic<input value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} placeholder="e.g., Aristotle" /></label>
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
      <section className="panel-surface philosophy-list" aria-label="Saved philosophy cards">
        <div className="philosophy-list-heading"><h2>Card collection</h2><span>{visibleList.length} shown</span></div>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions, authors, or works" aria-label="Search philosophy cards" />
        {authorGroups.length ? <div className="philosophy-collection-groups">
          {authorGroups.map(([author, group], index) => <details key={author} className="philosophy-author-group" open={Boolean(query.trim()) || index === 0}>
            <summary><span className="philosophy-author-name">{author}</span><span className="philosophy-author-count">{group.length} {group.length === 1 ? "card" : "cards"}</span></summary>
            <ul>{group.map((card) => <li key={card.id}>
              <div><span className="philosophy-topic">{card.source || "Philosophy"}</span><strong>{card.front}</strong><p>{card.back}</p></div>
              <div className="philosophy-item-actions"><button type="button" className="small-outline-button" onClick={() => editCard(card)}>Edit</button><button type="button" className="small-outline-button" aria-label={"Delete card: " + card.front} onClick={() => deleteCard(card)}><Trash2 size={15} /></button></div>
            </li>)}</ul>
          </details>)}
        </div> : <p className="philosophy-empty">{cards.length ? "No cards match this search." : "No cards yet. Add one above or import a deck."}</p>}
      </section>
    </div> : <section className="philosophy-study">
      {deck.cards.length ? <>
        <div className="philosophy-study-filters"><label>Study topic <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All topics ({deck.cards.length})</option>{topics.map((topic) => <option key={topic} value={topic}>{topic} ({deck.cards.filter((card) => card.category === topic).length})</option>)}</select></label><p>{selectedCards.length} cards selected</p></div>
        {selectedCards.length ? <StudySession deck={deck} cards={selectedCards} studyKey={direction} direction={direction} onDirectionChange={setDirection} directionLabels={{ forward: "Question → Answer", reverse: "Answer → Question" }} cardMeta={(card) => card.source ?? ""} renderFront={(_card, copy) => <span className="study-prompt philosophy-copy">{copy.prompt}</span>} renderBack={(card, copy) => <div className="answer-block"><strong className="study-answer philosophy-copy">{copy.answer}</strong>{card.notes && <span className="answer-notes philosophy-copy">{card.notes}</span>}</div>} /> : <div className="panel-surface philosophy-empty">No cards in this topic.</div>}
      </> : <div className="panel-surface philosophy-empty"><h2>Start with a card</h2><p>Add or import cards in Manage cards to begin studying.</p><button type="button" className="primary-button" onClick={() => setView("cards")}>Manage cards</button></div>}
    </section>}
  </main>;
}
