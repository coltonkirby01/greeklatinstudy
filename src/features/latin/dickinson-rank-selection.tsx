import { useMemo } from "react";
import { groupDickinsonCardsByFrequencyRank } from "../study/latin-study-filters";
import { FilterCheckbox, FilterDisclosure, FilterSection } from "../study/study-filter-menu";
import type { StudyCard } from "../study/types";

type RankSelectionProps = {
  title: string;
  scopeLabel?: string;
  cards: readonly StudyCard[];
  isSelected: (card: StudyCard) => boolean;
  onCardsChange: (cards: readonly StudyCard[], checked: boolean) => void;
  onGroupChange?: (checked: boolean) => void;
  tenRankSubgroups?: boolean;
};

/** The caller supplies the eligible cards, so rank toggles never include cards outside that scope. */
export function DickinsonRankSelection({
  title, scopeLabel, cards, isSelected, onCardsChange, onGroupChange, tenRankSubgroups = false,
}: RankSelectionProps) {
  const bands = useMemo(() => groupDickinsonCardsByFrequencyRank(cards), [cards]);
  if (!cards.length) return null;

  const state = (items: readonly StudyCard[]) => {
    const selected = items.filter(isSelected).length;
    return {
      summary: `${selected} of ${items.length} selected`,
      count: items.length,
      checked: selected === items.length,
      mixed: selected > 0 && selected < items.length,
    };
  };
  const exact = (items: readonly StudyCard[]) => <FilterSection title="Exact cards">
    {items.map((card) => <FilterCheckbox key={card.id} label={`#${card.rank} · ${card.front}`}
      checked={isSelected(card)} onChange={(checked) => onCardsChange([card], checked)} />)}
  </FilterSection>;
  const rankAria = (start: number, end: number) => `${scopeLabel ? scopeLabel + " " : ""}ranks ${start}–${end}`;

  return <FilterDisclosure title={title} ariaLabel={scopeLabel ? `${scopeLabel} by frequency rank` : undefined}
    {...state(cards)} nested onCheckedChange={onGroupChange ?? (checked => onCardsChange(cards, checked))}>
    {bands.map(band => <FilterDisclosure key={band.start} title={`Ranks ${band.start}–${band.end}`}
      ariaLabel={rankAria(band.start, band.end)} {...state(band.cards)} nested
      onCheckedChange={checked => onCardsChange(band.cards, checked)}>
      {tenRankSubgroups ? groupDickinsonCardsByFrequencyRank(band.cards, 10).map(ten => <FilterDisclosure
        key={ten.start} title={`${ten.start}–${ten.end}`} ariaLabel={rankAria(ten.start, ten.end)} {...state(ten.cards)}
        nested onCheckedChange={checked => onCardsChange(ten.cards, checked)}>
        {exact(ten.cards)}
      </FilterDisclosure>) : exact(band.cards)}
    </FilterDisclosure>)}
  </FilterDisclosure>;
}
