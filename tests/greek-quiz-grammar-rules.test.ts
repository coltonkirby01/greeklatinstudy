import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { greekGrammarRuleLessons, greekGrammarRuleKey, loadGreekGrammarRulesDeck } from "../src/data/greek-grammar-rules";
import { BUILTIN_STUDY_DECKS } from "../src/features/study/builtin-study-catalog";
import { translationGreekRegistrations } from "../src/features/translation/dictionary-sources";

describe("Greek I quiz grammar review", () => {
  it("preserves the twelve quiz rules and adds nineteen Groton case-use rules", async () => {
    const deck = await loadGreekGrammarRulesDeck();
    expect(deck.cards).toHaveLength(31);
    expect(new Set(deck.cards.map(card=>card.id)).size).toBe(31);
    expect(greekGrammarRuleLessons).toEqual([4,5,7,8,9,10,11,14,18,19,20,22,23,24]);
    expect(greekGrammarRuleKey(4)).toBe("lesson4-grammar-rules");
    expect(deck.cards.every(card=>card.deckId===deck.id && card.metadata?.audioDisabled && /^(Greek I, Quiz|Groton \d+\.\d+)/.test(String(card.metadata?.sourceRef)))).toBe(true);
    expect(deck.cards.filter(card=>String(card.metadata?.sourceRef).startsWith("Groton"))).toHaveLength(20);
    expect(deck.cards.find(card=>card.id==="lesson12-rule-dative-possession")?.metadata?.lesson).toBe(14);
    expect(deck.cards.filter(card=>card.metadata?.sourceRef==="Groton 23.142")).toHaveLength(3);
    expect(BUILTIN_STUDY_DECKS.some(entry=>entry.id===deck.id)).toBe(true);
    const dictionary=translationGreekRegistrations();
    expect([...dictionary.grotonGrammar,...dictionary.grotonVocabulary].some(entry=>entry.id===deck.id)).toBe(false);
  });
  it("registers the lesson groups and both ordinary and saved-card sources", () => {
    const page=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8");
    expect(page).toContain('exactGroup(decks.grammarRules, "Grammar rules", ruleKey, ruleCards');
    expect(page).toContain("selected.has(greekGrammarRuleKey");
    expect(page).toContain('appendSaved("saved-quiz-grammar-rules"');
    expect(page).toContain('title="All Grammar Rules"');
    expect(page).toContain("changeGroups(allGrammarRuleKeys,checked)");
    expect(page).toContain("groupSelectionState(allGrammarRuleKeys)");
    expect(page).toContain('greekGrammarRuleLessons.map(lesson=>exactGroup(decks.grammarRules');
  });
});
