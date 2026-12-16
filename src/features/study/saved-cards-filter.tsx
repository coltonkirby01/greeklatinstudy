import { useState } from "react";
import type { StudyCard } from "./types";
import { requestSavedCardRemoval } from "./saved-cards";
import { FilterCheckbox, FilterDisclosure, FilterSection } from "./study-filter-menu";

export type SavedCardFilterItem = {
  key: string;
  label: string;
  checked: boolean;
  category?: string;
  source?: string;
};

export function savedCardCategory(card: StudyCard): string {
  const pos = String(card.metadata?.partOfSpeech ?? card.metadata?.part_of_speech ?? card.category ?? "").toLowerCase().trim();
  if (/grammar|paradigm|ending|contraction|alphabet|accent|breathing|punctuation|formation/.test(pos)) return "Grammar and forms";
  if (/pronoun|^pron\b/.test(pos)) return "Pronouns";
  if (/adjective|^adj\b/.test(pos)) return "Adjectives";
  if (/adverb|^adv\b/.test(pos)) return "Adverbs";
  if (/preposition|^prep\b/.test(pos)) return "Prepositions";
  if (/conjunction|particle|interjection|^conj\b/.test(pos)) return "Conjunctions and particles";
  if (/participle/.test(pos)) return "Participles";
  if (/\bnouns?\b|^n\b/.test(pos)) return "Nouns";
  if (/\bverbs?\b|^v\b/.test(pos)) return "Verbs";
  if (/numeral|number/.test(pos)) return "Numerals";
  return "Other / unclassified";
}

const categoryOrder = ["Nouns", "Verbs", "Adjectives", "Adverbs", "Pronouns", "Prepositions", "Conjunctions and particles", "Participles", "Numerals", "Grammar and forms", "Other / unclassified"];
export function groupSavedCards(items: readonly SavedCardFilterItem[]) {
  const extra = [...new Set(items.map(item => item.category).filter((category): category is string => typeof category === "string" && category.length > 0 && !categoryOrder.includes(category)))].sort((a, b) => a.localeCompare(b));
  return [...categoryOrder, ...extra].flatMap(category => {
    const cards = items.filter(item => (item.category ?? "Other / unclassified") === category);
    return cards.length ? [{ category, cards, selected: cards.filter(card => card.checked).length }] : [];
  });
}

export function togglePendingSavedCardRemoval(current: ReadonlySet<string>, key: string) {
  const next = new Set(current);
  next.has(key) ? next.delete(key) : next.add(key);
  return next;
}

export function SavedCardsFilter({ items, ready, onAllChange, onItemChange, onItemsChange }: {
  items: readonly SavedCardFilterItem[];
  ready: boolean;
  onAllChange: (checked: boolean) => void;
  onItemChange: (key: string, checked: boolean) => void;
  onItemsChange: (keys: readonly string[], checked: boolean) => void;
}) {
  const [pendingRemovals, setPendingRemovals] = useState<Set<string>>(() => new Set());
  const groups = groupSavedCards(items);
  const selectedCount = items.filter((item) => item.checked).length;
  const checked = items.length > 0 && selectedCount === items.length;
  const mixed = selectedCount > 0 && selectedCount < items.length;

  if (!ready || items.length === 0) {
    return <FilterCheckbox label="Saved Cards" count={items.length} checked={false} disabled onChange={onAllChange} />;
  }

  return <FilterDisclosure
    title="Saved Cards"
    summary={`${selectedCount} of ${items.length} selected`}
    count={items.length}
    checked={checked}
    mixed={mixed}
    onCheckedChange={onAllChange}
    expansionControls
    onOpenChange={(open) => {
      if (open || pendingRemovals.size === 0) return;
      pendingRemovals.forEach(requestSavedCardRemoval);
      setPendingRemovals(new Set());
    }}
  >
    {groups.map(group => <FilterDisclosure key={group.category} title={group.category} nested count={group.cards.length}
      summary={`${group.selected} of ${group.cards.length} selected`}
      checked={group.selected === group.cards.length} mixed={group.selected > 0 && group.selected < group.cards.length}
      onCheckedChange={next => onItemsChange(group.cards.map(card => card.key), next)}>
      <FilterSection title="Individual saved cards">
      {group.cards.map((item) => {
        const pendingRemoval = pendingRemovals.has(item.key);
        const actionLabel = pendingRemoval ? "Undo removal" : "Remove bookmark";
        return <div className="saved-card-filter-row" key={item.key}>
          <FilterCheckbox label={item.label} checked={item.checked} onChange={(next) => onItemChange(item.key, next)} />
          <button
            type="button"
            className="saved-card-library-action"
            aria-label={`${actionLabel}: ${item.label}`}
            onClick={() => setPendingRemovals((current) => togglePendingSavedCardRemoval(current, item.key))}
          >
            {actionLabel}
          </button>
        </div>;
      })}
      </FilterSection>
    </FilterDisclosure>)}
  </FilterDisclosure>;
}
