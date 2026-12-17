import type { StudyCard } from "../study/types";

export const PHILOSOPHY_DECK_ID = "personal-philosophy-v1";
export const LITERATURE_DECK_ID = "personal-russian-literature-v1";
export const LITERATURE_CARDS_KEY = "greek-latin-study:russian-literature-cards:v1";
export const PHILOSOPHY_CARDS_KEY = "greek-latin-study:philosophy-cards:v1";

export type PhilosophyCard = Pick<StudyCard, "id" | "front" | "back" | "category" | "source" | "notes">;

export function parsePhilosophyExport(value: unknown): PhilosophyCard[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("This is not a philosophy deck export.");
  const record = value as { version?: unknown; cards?: unknown };
  if (record.version !== 1 || !Array.isArray(record.cards)) throw new Error("This is not a supported philosophy deck export.");
  const seen = new Set<string>();
  return record.cards.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid card at row " + (index + 1) + ".");
    const card = raw as Record<string, unknown>;
    const id = typeof card.id === "string" ? card.id.trim() : "";
    const front = typeof card.front === "string" ? card.front.trim() : "";
    const back = typeof card.back === "string" ? card.back.trim() : "";
    if (!id || !front || !back || seen.has(id)) throw new Error("Missing or duplicate card data at row " + (index + 1) + ".");
    seen.add(id);
    return {
      id, front, back,
      category: typeof card.category === "string" ? card.category.trim() : "",
      source: typeof card.source === "string" ? card.source.trim() : "",
      notes: typeof card.notes === "string" ? card.notes.trim() : "",
    };
  });
}

export function serializePhilosophyCards(cards: readonly PhilosophyCard[]) {
  return JSON.stringify({ version: 1, cards }, null, 2);
}

export function mergePhilosophyCards(existing: readonly PhilosophyCard[], additions: readonly PhilosophyCard[]) {
  const byId = new Map(existing.map((card) => [card.id, card]));
  for (const card of additions) byId.set(card.id, card);
  return [...byId.values()];
}

// Refresh only recognizable seed content, never resurrect deleted cards or touch review IDs.
export function refreshSeedQuestions(
  localCards: readonly PhilosophyCard[],
  seedCards: readonly PhilosophyCard[],
  previousFronts: ReadonlyMap<string, string>,
  previousCards: readonly PhilosophyCard[] = [],
): readonly PhilosophyCard[] {
  const latest = new Map(seedCards.map((card) => [card.id, card]));
  const former = new Map<string, PhilosophyCard[]>();
  for (const card of previousCards) {
    const versions = former.get(card.id);
    if (versions) versions.push(card);
    else former.set(card.id, [card]);
  }
  let changed = false;
  const refreshed = localCards.map((card) => {
    const next = latest.get(card.id);
    if (!next) return card;
    const versions = former.get(card.id);
    if (versions) {
      // Match a single previously shipped question-answer pair, not a mix of revisions.
      const old = versions.find((version, index) =>
        card.back === version.back &&
        (card.front === version.front || (index === 0 && card.front === previousFronts.get(card.id))),
      );
      if (!old) return card;
      const notes = card.notes === old.notes ? next.notes : card.notes;
      const source = card.source === old.source ? next.source : card.source;
      const category = card.category === old.category ? next.category : card.category;
      if (card.front === next.front && card.back === next.back && card.notes === notes && card.source === source && card.category === category) return card;
      changed = true;
      return { ...card, front: next.front, back: next.back, notes, source, category };
    }
    if (next.front === card.front || previousFronts.get(card.id) !== card.front) return card;
    changed = true;
    return { ...card, front: next.front };
  });
  return changed ? refreshed : localCards;
}
