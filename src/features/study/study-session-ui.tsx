import { useEffect, useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { directionalCopy, formatResponseTime, priorityReason } from "./engine";
import { useSelectedCardsPanel } from "./selected-cards-context";
import { studyEnterShortcut } from "./study-shortcuts";
import type { CardProgress, DirectionalCardCopy, ReviewDifficulty, ReviewResult, StudyCard, StudyDirection, StudyStats } from "./types";

type Priority = Array<{ card: StudyCard; progress: CardProgress; score: number }>;
type InitialProgress = { reviewed: number; total: number; percent: number; mastered: number; masteryPercent: number };
export type SidebarStudyItem = { key: string; label: string };

function percent(value: number | null) { return value === null ? "—" : `${(value * 100).toFixed(value >= 0.995 ? 0 : 1)}%`; }

const sharedStudyPolishCss = `.study-grid{align-items:start}.study-panel{min-height:650px;height:auto;align-self:start}.study-sidebar,.stats-panel{height:auto;align-self:start}.study-toolbar{width:100%}.toolbar-control-group{width:100%;display:grid;grid-template-columns:minmax(145px,.72fr) minmax(145px,.72fr) minmax(220px,1.45fr) max-content;gap:.6rem;align-items:stretch}.toolbar-control-group>*{min-width:0}.compact-select-label,.compact-select-label select{width:100%}.toolbar-timer{order:99;justify-self:end;min-height:38px;display:inline-flex;align-items:stretch;overflow:hidden;border:1px solid var(--border);border-radius:.65rem;background:var(--panel);font-variant-numeric:tabular-nums}.toolbar-timer-value{min-width:4.55rem;padding:.45rem .42rem .45rem .7rem;display:inline-flex;align-items:center;justify-content:flex-end;color:var(--foreground);font-weight:800}.toolbar-timer-toggle{width:2.35rem;min-height:36px;padding:0;display:grid;place-items:center;border:0;border-left:1px solid var(--border);color:var(--burgundy);background:transparent;cursor:pointer}.toolbar-timer-toggle:hover:not(:disabled){background:var(--panel-2)}.toolbar-timer-toggle:disabled{opacity:.42;cursor:default}.toolbar-timer-toggle svg{width:1rem;height:1rem}.flashcard-scene{position:relative}.flashcard-flip-control{position:absolute;left:.7rem;bottom:.7rem;z-index:13;display:flex;pointer-events:auto}.flashcard-card-controls{position:absolute;top:.7rem;right:.7rem;left:.7rem;z-index:12;display:flex;gap:.55rem;align-items:flex-start;justify-content:space-between;pointer-events:none}.flashcard-card-controls.is-question .card-overlay-actions:has(.save-card-button),.flashcard-card-controls.is-question .card-overlay-actions:has(.deselect-card-button){display:none}.flashcard-card-controls.is-answer{justify-content:space-between}.flashcard-card-controls.is-answer .card-overlay-actions:not(:has(.save-card-button)):not(:has(.deselect-card-button)){display:none}.flashcard-card-controls.is-answer .card-overlay-actions:has(.deselect-card-button){order:-1}.card-overlay-actions{display:flex;gap:.45rem;align-items:center;pointer-events:auto}.card-overlay-button{min-height:34px;padding:.38rem .55rem;border-radius:.55rem;background:color-mix(in srgb,var(--panel) 94%,transparent);box-shadow:0 3px 12px color-mix(in srgb,var(--foreground) 8%,transparent);backdrop-filter:blur(6px);font-size:.75rem}.card-overlay-button svg{width:.9rem;height:.9rem}.save-card-button[aria-pressed=true],.deselect-card-button[aria-pressed=true]{border-color:color-mix(in srgb,var(--burgundy) 58%,var(--border));color:var(--burgundy);background:color-mix(in srgb,var(--burgundy) 10%,var(--panel))}.flashcard-actions-only{justify-content:flex-end}.session-stats-link{width:100%;margin-top:.85rem}.current-selected-details{width:min(100%,18rem);border:1px solid color-mix(in srgb,var(--burgundy) 22%,var(--border));border-radius:.7rem;background:var(--panel-2)}.current-selected-details>summary{cursor:pointer;list-style:none;padding:.58rem .7rem;display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-family:var(--font-sans);font-size:.94rem;font-weight:720;letter-spacing:.015em}.current-selected-details>summary::-webkit-details-marker{display:none}.current-selected-details>summary strong{color:var(--burgundy);font-size:.78rem;font-variant-numeric:tabular-nums}.current-selected-list{display:grid;gap:.18rem;max-height:16rem;overflow:auto;padding:.15rem .55rem .6rem}.current-selected-item{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.5rem;align-items:start;padding:.38rem .25rem;border-top:1px solid var(--border);font-size:.8rem;line-height:1.35;cursor:pointer}.current-selected-item input{margin-top:.15rem}.current-selected-item.is-deselected span{color:var(--ink-soft);text-decoration:line-through;text-decoration-thickness:1px}.initial-completion{display:grid;gap:.42rem;margin:.9rem 0 .25rem}.initial-completion-heading{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;font-size:.82rem;color:var(--ink-soft)}.initial-completion-heading strong{color:var(--foreground);font-variant-numeric:tabular-nums}.initial-completion-track{width:100%;height:.55rem;overflow:hidden;border-radius:999px;background:var(--panel-2);border:1px solid var(--border)}.initial-completion-fill{display:block;height:100%;border-radius:inherit;background:var(--burgundy);transition:width .2s ease}.initial-completion-note{color:var(--ink-soft);font-size:.75rem}.coverage-details,.wrong-bank-details,.priority-details{margin-top:.55rem;border:1px solid var(--border);border-radius:.65rem;background:var(--panel)}.coverage-details summary,.wrong-bank-details summary,.priority-details summary{cursor:pointer;list-style:none;padding:.62rem .7rem;font-size:.82rem;font-weight:800;display:flex;align-items:center;justify-content:space-between;gap:.5rem}.coverage-details summary::-webkit-details-marker,.wrong-bank-details summary::-webkit-details-marker,.priority-details summary::-webkit-details-marker{display:none}.priority-details{margin-top:.8rem}.priority-details .priority-summary-tail{display:inline-flex;align-items:center;gap:.45rem;color:var(--burgundy)}.priority-details .priority-list{padding:0 .65rem .45rem}.coverage-list,.wrong-bank-list{display:grid;gap:.35rem;padding:0 .55rem .55rem;max-height:15rem;overflow:auto}.coverage-item{width:100%;text-align:left;border:1px solid var(--border);border-radius:.5rem;background:var(--panel-2);color:var(--foreground);padding:.48rem .55rem;cursor:pointer;font-family:inherit}.coverage-item[aria-pressed=true]{border-color:var(--burgundy);background:color-mix(in srgb,var(--burgundy) 8%,var(--panel))}.wrong-bank-item{padding:.42rem .18rem;border-bottom:1px solid var(--border);font-size:.82rem;line-height:1.35}.wrong-bank-item:last-child{border-bottom:0}.wrong-bank-empty{padding:.1rem .18rem .45rem;color:var(--ink-soft);font-size:.8rem}.wrong-bank-flash{width:calc(100% - 1.1rem);margin:0 .55rem .6rem}.wrong-bank-status{display:block;margin:.35rem 0 0;color:var(--burgundy);font-size:.75rem;font-weight:800}.wrong-bank-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:1rem;background:color-mix(in srgb,var(--foreground) 35%,transparent)}.wrong-bank-modal{width:min(430px,100%);display:grid;gap:.9rem;padding:1.2rem;border:1px solid var(--border);border-radius:1rem;background:var(--panel);box-shadow:0 18px 60px color-mix(in srgb,var(--foreground) 22%,transparent)}.wrong-bank-modal h2,.wrong-bank-modal p{margin:0}.wrong-bank-modal-actions{display:flex;flex-wrap:wrap;gap:.6rem}.wrong-bank-modal-actions>*{flex:1 1 160px}.flashcard-face:has(.chart-scroll){padding:clamp(.7rem,2.1vw,1.2rem);overflow:hidden}.flashcard-face:has(.chart-scroll) .answer-block,.flashcard-face:has(.chart-scroll) .henle-chart-face{width:100%;gap:.5rem}.flashcard-face:has(.chart-scroll) .henle-card-title{font-size:clamp(1rem,2vw,1.4rem);line-height:1.15}.flashcard-face:has(.chart-scroll) .chart-instruction{font-size:.8rem;line-height:1.25}.flashcard-face:has(.chart-scroll) .chart-scroll{width:100%;max-width:100%;overflow:visible}.flashcard-face:has(.chart-scroll) .henle-chart{width:100%;table-layout:fixed;font-size:clamp(.68rem,1.35vw,.86rem);line-height:1.12}.flashcard-face:has(.chart-scroll) .henle-chart th,.flashcard-face:has(.chart-scroll) .henle-chart td{min-width:0;padding:clamp(.23rem,.8vw,.38rem)}.henle-chart .greek-front.compact-greek,.flashcard-face:has(.chart-scroll) .latin-front.compact-latin{font-size:clamp(1rem,2.2vw,1.55rem);line-height:1.12}.flashcard-face:has(.chart-scroll) [data-study-control="audio"]{margin-top:.4rem!important}@media(max-width:1050px){.toolbar-control-group{grid-template-columns:repeat(2,minmax(0,1fr))}.toolbar-timer{width:max-content}}@media(max-width:700px){.toolbar-timer-value{min-width:4.2rem;padding-left:.55rem}.flashcard-face:has(.chart-scroll) .henle-chart th,.flashcard-face:has(.chart-scroll) .henle-chart td{padding:.2rem}.flashcard-face:has(.chart-scroll) .henle-chart .greek-front.compact-greek,.flashcard-face:has(.chart-scroll) .latin-front.compact-latin{font-size:clamp(.88rem,4vw,1.2rem)}}@media(max-width:480px){.toolbar-control-group{grid-template-columns:1fr}.flashcard-card-controls{top:.45rem;right:.45rem;left:.45rem}.flashcard-flip-control{left:.45rem;bottom:.45rem}.card-overlay-button{padding:.32rem .42rem;font-size:.7rem}}`;

export function StudyStartGate({ onStart, onWarmup }: { onStart: () => void; onWarmup?: () => void }) {
  return <div className="study-start-gate" role="region" aria-label="Start flashcard timing">
    <div className="study-start-card">
      <p className="eyebrow">Timer paused</p>
      <h2>Ready?</h2>
      <p>Choose card order above or study direction inside Choose cards while paused, then begin when ready.</p>
      <div className="study-start-actions">
        <button type="button" className="primary-button study-start-button" onClick={onStart}>Start</button>
        {onWarmup && <button type="button" className="small-outline-button study-warmup-button" onClick={onWarmup}>Personalized warm-up · 5 cards</button>}
      </div>
      <span>or press the space bar to begin</span>
    </div>
  </div>;
}

export function StudyCardFaces({ revealed, showingAnswer, backtracking, onReveal, onFlip, front, back, frontControls }: {
  revealed: boolean;
  showingAnswer: boolean;
  backtracking: boolean;
  onReveal: () => void;
  onFlip: () => void;
  front: ReactNode;
  back: ReactNode;
  frontControls?: ReactNode;
}) {
  return <div className={`flashcard-scene ${showingAnswer ? "is-flipped" : ""} ${backtracking ? "is-backtracking" : ""}`} data-answer-revealed={revealed ? "true" : "false"}>
    {frontControls && <div className={`flashcard-card-controls ${showingAnswer ? "is-answer" : "is-question"}`}>{frontControls}</div>}
    {revealed && <div className="flashcard-flip-control">
      <button type="button" className="small-outline-button card-overlay-button flip-card-button" data-study-control="flip-card" onClick={onFlip} aria-label={showingAnswer ? "Flip to question" : "Flip to answer"} title={showingAnswer ? "Flip to question (F)" : "Flip to answer (F)"}><RefreshCw aria-hidden="true" /> Flip card <kbd>F</kbd></button>
    </div>}
    <div className="flashcard-inner">
      <div role="button" className="flashcard-face flashcard-front-face" onClick={() => revealed ? onFlip() : onReveal()} onKeyDown={event => { if (event.target === event.currentTarget && event.key === "Enter" && !revealed) { event.preventDefault(); onReveal(); } }} aria-label={revealed ? "Return to answer" : "Reveal answer"} aria-hidden={showingAnswer} tabIndex={showingAnswer ? -1 : 0} inert={showingAnswer}>{front}</div>
      <div role="button" className="flashcard-face flashcard-back-face" onClick={onFlip} aria-label="Return to question" aria-hidden={!showingAnswer} tabIndex={showingAnswer ? 0 : -1} inert={!showingAnswer}>{back}</div>
    </div>
  </div>;
}

export function StudyRatingControls({ revealed, result, difficulty, editing, onReveal, onResult, onDifficulty, onSave }: {
  revealed: boolean;
  result: ReviewResult | null;
  difficulty: ReviewDifficulty | null;
  editing: boolean;
  onReveal: () => void;
  onResult: (value: ReviewResult) => void;
  onDifficulty: (value: ReviewDifficulty) => void;
  onSave: () => void;
}) {
  useEffect(() => {
    if (!revealed) return;
    function keydown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-study-control="flip-card"]')) return; // Enter activates the focused Flip button.
      const shortcut = studyEnterShortcut({
        key: event.key,
        shiftKey: event.shiftKey,
        revealed,
        result,
        typingTarget: Boolean(target?.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='listbox']")),
        controlsTarget: Boolean(target?.closest("button:not(.flashcard-face), [data-study-control], .session-toolbar, .study-start-card")),
      });
      if (!shortcut) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (shortcut.type === "result") onResult(shortcut.value);
    }
    window.addEventListener("keydown", keydown, true);
    return () => window.removeEventListener("keydown", keydown, true);
  }, [onResult, result, revealed]);

  const difficultyKeys: Record<ReviewDifficulty, string> = { easy: "1", medium: "2", hard: "3" };
  return <div className="study-controls">
    {!revealed ? <button className="primary-button study-primary" type="button" onClick={onReveal}>Reveal Answer <kbd>Space</kbd></button> : <>
      <div className="rating-grid" style={{ gridTemplateColumns: "1fr" }}>
        <fieldset className="rating-box"><legend className="sr-only">Correctness</legend><div className="choice-row two-choices"><button type="button" className="rating-choice right-choice" aria-pressed={result === "right"} onClick={() => onResult("right")}>Right {result === "wrong" && <kbd>Enter</kbd>}</button><button type="button" className="rating-choice wrong-choice" aria-pressed={result === "wrong"} onClick={() => onResult("wrong")}>Wrong {result === "right" && <kbd>Enter</kbd>}</button></div></fieldset>
        <fieldset className="rating-box"><legend className="sr-only">Difficulty</legend><div className="choice-row three-choices">{(["easy", "medium", "hard"] as ReviewDifficulty[]).map((value) => <button key={value} type="button" className="rating-choice" aria-pressed={difficulty === value} onClick={() => onDifficulty(value)}>{value[0].toUpperCase() + value.slice(1)} <kbd>{difficultyKeys[value]}</kbd></button>)}</div></fieldset>
      </div>
      <button className="primary-button study-primary" type="button" disabled={!result || !difficulty} onClick={onSave}>{editing ? "Save Corrected Grade" : "Save & Next"} <kbd>Space</kbd></button>
    </>}
  </div>;
}

function MarkedFlashTile({ title, count, cards, onFlash, active, unavailable }: {
  title: string; count: number; cards: SidebarStudyItem[]; onFlash?: () => void; active: boolean; unavailable: boolean;
}) {
  return <details className="stat-tile marked-flash-tile">
    <summary><span>{title}</span><strong>{count}</strong></summary>
    <div className="marked-flash-content">
      {active && <span className="wrong-bank-status">{title} flash active</span>}
      <div className="marked-flash-list">
        {cards.length ? cards.map((item) => <div className="marked-flash-item" key={item.key}>{item.label}</div>)
          : <div className="wrong-bank-empty">No cards marked {title === "Ever wrong" ? "Wrong" : "Hard"} during this page visit.</div>}
      </div>
      <button type="button" className="primary-button marked-flash-button" disabled={!cards.length || unavailable} onClick={onFlash}>Flash These</button>
    </div>
  </details>;
}

export function StudySidebar({ copy, direction, stats, sessionId, initialProgress, progressScope = "session", lockedSelectedCount = 0, priority, priorityPrompt, cardCopy, coverageRemaining = [], queuedCoverageKey = null, onQueueCoverage, everWrongCards = [], markedHardCards = [], onFlashEverWrong, onFlashMarkedHard, activeFlash = null, onResetVisit, resetVisitDisabled = false, syncStatus, showCoverage = true, showStatsLink = true, openStats, coverageLabel = "Words/forms left" }: {
  copy: DirectionalCardCopy;
  direction: StudyDirection;
  stats: StudyStats;
  sessionId?: string;
  initialProgress?: InitialProgress;
  progressScope?: "session" | "visit";
  lockedSelectedCount?: number;
  priority: Priority;
  priorityPrompt?: (card: StudyCard, copy: DirectionalCardCopy) => ReactNode;
  cardCopy?: (card: StudyCard, direction: StudyDirection) => DirectionalCardCopy;
  coverageRemaining?: SidebarStudyItem[];
  queuedCoverageKey?: string | null;
  onQueueCoverage?: (key: string) => void;
  everWrongCards?: SidebarStudyItem[];
  markedHardCards?: SidebarStudyItem[];
  onFlashEverWrong?: () => void;
  onFlashMarkedHard?: () => void;
  activeFlash?: "Ever wrong" | "Marked hard" | null;
  onResetVisit?: () => void;
  resetVisitDisabled?: boolean;
  syncStatus?: ReactNode;
  showCoverage?: boolean;
  showStatsLink?: boolean;
  openStats?: () => void;
  coverageLabel?: string;
}) {
  const { items: selectedCards, onChange: onSelectedCardChange } = useSelectedCardsPanel();
  const [selectedSnapshot, setSelectedSnapshot] = useState<typeof selectedCards>([]);
  const selectedKeys = new Set(selectedCards.map((item) => item.key));
  const completionDone = Boolean(initialProgress && initialProgress.total > 0 && initialProgress.reviewed >= initialProgress.total);
  const activeCount = completionDone ? initialProgress?.mastered ?? 0 : initialProgress?.reviewed ?? 0;
  const activePercent = Math.max(0, Math.min(100, completionDone ? initialProgress?.masteryPercent ?? 0 : initialProgress?.percent ?? 0));
  const visit = progressScope === "visit";
  const progressLabel = completionDone ? (visit ? "Visit mastery" : "Initial mastery") : (visit ? "Visit completion" : "Initial completion");
  const progressAria = completionDone ? `${visit ? "Page-visit" : "Initial"} mastery of selected cards` : `${visit ? "Page-visit" : "Initial"} completion of selected cards`;
  const progressNote = completionDone ? `of selected cards answered Right at least once ${visit ? "this page visit" : "this session"}` : `of selected cards reviewed ${visit ? "this page visit" : "this session"}`;
  return <aside className="study-sidebar">
    <style>{sharedStudyPolishCss}</style>
    <section className="panel-surface stats-panel">
      <div className="sidebar-heading" style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:".5rem"}}><div><p className="eyebrow">{visit ? "Current page visit" : "Current session"}</p><details className="current-selected-details" aria-label={`Currently selected ${copy.sideLabel} cards`} onToggle={(event) => { if (event.currentTarget.open) setSelectedSnapshot([...selectedCards]); else setSelectedSnapshot([]); }}><summary><span>Currently Selected</span><strong>{selectedCards.length}</strong></summary><div className="current-selected-list">{selectedSnapshot.length ? selectedSnapshot.map((item) => { const checked = selectedKeys.has(item.key); return <label className={`current-selected-item ${checked ? "" : "is-deselected"}`} key={item.key}><input type="checkbox" checked={checked} onChange={(event) => onSelectedCardChange?.(item, event.target.checked)} /><span>{item.label}</span></label>; }) : <span className="wrong-bank-empty">No cards are currently selected.</span>}</div></details></div>{visit && onResetVisit && <button type="button" className="small-outline-button" style={{flexShrink:0,padding:".35rem .5rem"}} title="Reset current page visit (keeps long-term review history)" aria-label="Reset current page visit" disabled={resetVisitDisabled} onClick={onResetVisit}><RotateCcw size={15} aria-hidden="true"/> Reset</button>}</div>
      {initialProgress && <div className="initial-completion">
        <div className="initial-completion-heading"><span>{progressLabel}</span><strong>{activeCount} / {initialProgress.total}</strong></div>
        <div className="initial-completion-track" role="progressbar" aria-label={progressAria} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(activePercent)}><span className="initial-completion-fill" style={{ width: `${activePercent}%` }} /></div>
        <span className="initial-completion-note">{activePercent.toFixed(activePercent >= 99.95 ? 0 : 1)}% {progressNote}</span>
        {lockedSelectedCount > 0 && <span className="initial-completion-note">{lockedSelectedCount} selected card{lockedSelectedCount === 1 ? "" : "s"} awaiting a staged deck’s unlocking requirement. They count toward the selected total but cannot be reviewed yet.</span>}
        {showCoverage && !completionDone && <details className="coverage-details">
          <summary><span>{coverageLabel}</span><strong>{coverageRemaining.length}</strong></summary>
          <div className="coverage-list">
            {coverageRemaining.length ? coverageRemaining.map((item) => <button key={item.key} type="button" className="coverage-item" aria-pressed={queuedCoverageKey === item.key} onClick={() => onQueueCoverage?.(item.key)}>{item.label}</button>) : <span className="wrong-bank-empty">{lockedSelectedCount ? "No unlocked cards remain unreviewed. More selected cards become available when the staged deck unlocks." : "The current card is the last item awaiting initial coverage."}</span>}
          </div>
        </details>}
      </div>}
      <div className="stats-grid"><div className="stat-tile"><span>Reviews</span><strong>{stats.totalReviews}</strong></div><div className="stat-tile"><span>Reviewed</span><strong>{stats.reviewed}</strong></div><div className="stat-tile"><span>Accuracy</span><strong>{percent(stats.accuracy)}</strong></div><MarkedFlashTile title="Ever wrong" count={stats.everWrong} cards={everWrongCards} onFlash={onFlashEverWrong} active={activeFlash === "Ever wrong"} unavailable={activeFlash !== null} /><MarkedFlashTile title="Marked hard" count={stats.markedHard} cards={markedHardCards} onFlash={onFlashMarkedHard} active={activeFlash === "Marked hard"} unavailable={activeFlash !== null} /><div className="stat-tile"><span>Avg. time</span><strong>{formatResponseTime(stats.averageResponseTimeMs)}</strong></div><div className="stat-tile"><span>Right once</span><strong>{stats.mastered}</strong></div><div className="stat-tile"><span>Best streak</span><strong>{stats.bestStreak}</strong></div></div>
      {showStatsLink && (openStats
        ? <button className="small-outline-button session-stats-link" type="button" onClick={openStats}>Stats</button>
        : <Link className="small-outline-button session-stats-link" to={sessionId ? `/stats?session=${encodeURIComponent(sessionId)}` : "/stats"}>Stats</Link>)}
      <details className="priority-details">
        <summary><span>Highest-Priority Review</span><span className="priority-summary-tail"><strong>{priority.length}</strong></span></summary>
        <div className="priority-list">{priority.map(({ card, progress, score }) => { const itemCopy = cardCopy ? cardCopy(card, direction) : directionalCopy(card, direction); return <div className="priority-row" key={`${card.deckId}:${card.id}`}><span className="priority-meta">{card.rank ? `#${card.rank}` : card.category ?? "Card"}</span><span className="priority-prompt">{priorityPrompt ? priorityPrompt(card, itemCopy) : itemCopy.prompt}<small>{priorityReason(progress)}</small></span><span className="priority-score">{Math.max(0, Math.round(score))}</span></div>; })}</div>
      </details>
      {syncStatus && <div style={{marginTop:".8rem",textAlign:"left"}}>{syncStatus}</div>}
    </section>
  </aside>;
}
