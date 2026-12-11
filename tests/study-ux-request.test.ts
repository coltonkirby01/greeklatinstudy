import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("requested Greek and Latin study workflow", () => {
  it("adds adaptive strength levels, Enter backtracking, coverage queue, and in-page marked-card flash sessions", () => {
    const session = fs.readFileSync("src/features/study/multi-source-study-session.tsx", "utf8");
    const sidebar = fs.readFileSync("src/features/study/study-session-ui.tsx", "utf8");

    expect(session).toContain("1: Diverse");
    expect(session).toContain("2: Standard");
    expect(session).toContain("3: Concentrated");
    expect(session).toContain('event.key === "Enter"');
    expect(session).toContain("back();");
    expect(sidebar).toContain("Words/forms left");
    expect(sidebar).toContain('<MarkedFlashTile title="Ever wrong"');
    expect(sidebar).toContain('<MarkedFlashTile title="Marked hard"');
    expect(sidebar).toContain('className="stat-tile marked-flash-tile"');
    expect(sidebar).not.toContain("<summary><span>Wrong Bank");
    expect(sidebar).toContain("Flash These");
    expect(sidebar).toContain('className="priority-details"');
    expect(sidebar.indexOf('className="priority-details"')).toBeLessThan(sidebar.indexOf("</section>", sidebar.indexOf('className="panel-surface stats-panel"')));
    expect(session).toContain("Do it again");
    expect(session).toContain("Reflash all (");
    expect(session).toContain("Reflash wrong again (");
    expect(session).toContain("Return to main deck");
    expect(session).toContain('markedFlashRun.cycle.wrongKeys.length === 0');
    expect(session).toContain("Return to larger sessions");
    expect(session).toContain('onFlashEverWrong={() => startMarkedFlash("Ever wrong")}');
    expect(session).toContain('onFlashMarkedHard={() => startMarkedFlash("Marked hard")}');
    expect(session).not.toContain('className="toolbar-timer-shortcut"');
  });

  it("keeps standard and multi-source flashcard apps on one refined shared visual system", () => {
    const gate = fs.readFileSync("src/features/study/study-gate.css", "utf8");
    const standardSession = fs.readFileSync("src/features/study/study-session.tsx", "utf8");
    const multiSourceSession = fs.readFileSync("src/features/study/multi-source-study-session.tsx", "utf8");
    const sidebar = fs.readFileSync("src/features/study/study-session-ui.tsx", "utf8");

    expect(standardSession).toContain('import "./study-gate.css"');
    expect(multiSourceSession).toContain('import "./study-gate.css"');
    expect(sidebar).toContain('className="primary-button marked-flash-button"');
    expect(sidebar).toContain('className="study-start-card"');
    expect(sidebar).toContain('className="rating-choice');

    expect(gate).toContain(".study-primary,");
    expect(gate).toContain(".study-start-button,");
    expect(gate).toContain(".marked-flash-button {");
    expect(gate).toContain(".study-start-card::before");
    expect(gate).toContain(".current-selected-details,");
    expect(gate).toContain(".marked-flash-tile {");
    expect(gate).toContain(".marked-flash-item {");
    expect(gate).toContain(".rating-choice:hover:not([aria-pressed=\"true\"])");
    expect(gate).toContain(".wrong-bank-modal-backdrop {");
    expect(gate).toContain("backdrop-filter: blur(6px)");
  });

  it("routes Greek to direct vocabulary words and endings but no paradigm selector", () => {
    const route = fs.readFileSync("src/route-preload.ts", "utf8");
    const page = fs.readFileSync("src/pages/greek-page-v2.tsx", "utf8");

    expect(route).toContain('import("./pages/greek-page-v2")');
    expect(page).not.toContain('title="Vocabulary words"');
    expect(page).toContain('title="New Testament Vocab (Kubo)"');
    expect(page).toContain('title="Greek Lessons (Groton)"');
    expect(page).not.toContain("All Lesson ${config.lesson} vocabulary");
    expect(page).toContain("FilterDirectionControl");
    expect(page).toContain('oneWordVocabularyGloss(card.back)');
    expect(page.match(/oneWordVocabularyGloss\(card\.back\)/g)?.length).toBe(2);
    expect(page).toContain('title={config.lesson === 19 ? "Endings & Pronoun Forms" : config.lesson === 21 ? "Pronoun Forms" : config.lesson === 23 ? "Relative Pronoun & πᾶς Forms" : "Endings"}');
    expect(page).toContain('title="All Endings"');
    expect(page).not.toContain('title="Paradigms"');
    expect(page).not.toContain('title="Individual cards"');
    expect(page).not.toContain("firstDeclensionMathetes");
    expect(page).not.toContain("imperfectActiveIndicative,");
  });

  it("shows individual Saved Cards and a persistent Currently Selected snapshot without stretching the flashcard panel", () => {
    const sidebar = fs.readFileSync("src/features/study/study-session-ui.tsx", "utf8");
    const savedFilter = fs.readFileSync("src/features/study/saved-cards-filter.tsx", "utf8");
    const greek = fs.readFileSync("src/pages/greek-page-v2.tsx", "utf8");
    const latin = fs.readFileSync("src/pages/latin-page.tsx", "utf8");

    expect(savedFilter).toContain('title="Saved Cards"');
    expect(savedFilter).toContain('title="Individual saved cards"');
    expect(greek).toContain("<SavedCardsFilter");
    expect(latin).toContain("<SavedCardsFilter");
    expect(greek).toContain("<SelectedCardsProvider");
    expect(latin).toContain("<SelectedCardsProvider");

    expect(sidebar).toContain("Currently Selected");
    expect(sidebar).toContain("selectedSnapshot");
    expect(sidebar).toContain("setSelectedSnapshot([...selectedCards])");
    expect(sidebar).toContain('className={`current-selected-item ${checked ? "" : "is-deselected"}`}');
    expect(sidebar).not.toContain("Progress · {copy.sideLabel}");
    expect(sidebar).not.toContain("Answers remain hidden. Only the currently selected cards can appear here");
    expect(sidebar).toContain(".study-grid{align-items:start}");
    expect(sidebar).toContain(".study-panel{min-height:650px;height:auto;align-self:start}");
    expect(sidebar).toContain(".study-sidebar,.stats-panel{height:auto;align-self:start}");
    expect(sidebar).not.toContain(".study-grid{align-items:stretch}");
  });
});
