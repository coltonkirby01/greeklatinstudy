import { ArrowLeft, Cloud, Laptop, Pause, Play, SkipForward, Timer } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/auth-context";
import { cardsAvailableToState, createEnvelope, createModeState, directionalCopy, ensureCurrentCard, formatResponseTime, getCardProgress, highestPriorityCards, maybeUnlockNextBatch, pickNextCard, presentCard, priorityScore, recordReview, reviewAndAdvance } from "./engine";
import { deleteReviewEvent, loadProgressEnvelope, saveProgressEnvelope, upsertReviewEvent } from "./progress-repository";
import { intrinsicCardDifficulty } from "./scoring";
import { autoReviewDefaults, constrainAdaptiveInitialCoverage, sessionProgressSummary } from "./session-review";
import { emptyShuffleCycle, nextShuffleKey } from "./shuffle-cycle";
import "./study-gate.css";
import { StudyCardFaces, StudyRatingControls, StudySidebar, StudyStartGate } from "./study-session-ui";
import { studyShortcut } from "./study-shortcuts";
import type { DeckDefinition, DeckProgressEnvelope, DirectionalCardCopy, ReviewDifficulty, ReviewResult, ReviewTransaction, SelectionMode, StudyActivityKind, StudyCard, StudyDirection, StudyModeState } from "./types";
import { useResponseTimer } from "./use-response-timer";

type Props = { deck: DeckDefinition; cards?: StudyCard[]; studyKey: string; direction: StudyDirection; onDirectionChange?: (direction: StudyDirection) => void; directionLabels?: { forward: string; reverse: string }; unifiedControls?: boolean; toolbarExtra?: ReactNode; cardMeta?: (card: StudyCard) => string; renderFront?: (card: StudyCard, copy: DirectionalCardCopy) => ReactNode; renderBack?: (card: StudyCard, copy: DirectionalCardCopy) => ReactNode; priorityPrompt?: (card: StudyCard, copy: DirectionalCardCopy) => ReactNode };
type SyncStatus = "loading" | "local" | "syncing" | "cloud" | "error";
type SessionMeta = { id: string; startedAt: number };
type WarmupMeta = SessionMeta & { remaining: number; total: number };
const WARMUP_CARDS = 5;
const makeSession = (): SessionMeta => ({ id: crypto.randomUUID(), startedAt: Date.now() });

export function StudySession({ deck, cards = deck.cards, studyKey, direction, onDirectionChange, directionLabels = { forward: "Forward", reverse: "Reverse" }, unifiedControls = false, toolbarExtra, cardMeta, renderFront, renderBack, priorityPrompt }: Props) {
  const { user } = useAuth();
  const [envelope, setEnvelope] = useState<DeckProgressEnvelope | null>(null);
  const envelopeRef = useRef<DeckProgressEnvelope | null>(null);
  const persistQueue = useRef<Promise<void>>(Promise.resolve());
  const shuffleCycleRef = useRef(emptyShuffleCycle());
  const clickPausedTimerRef = useRef(false);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>("adaptive");
  const [revealed, setRevealed] = useState(false), [reviewFront, setReviewFront] = useState(false), [result, setResult] = useState<ReviewResult | null>(null), [difficulty, setDifficulty] = useState<ReviewDifficulty | null>(null);
  const [capturedTimeMs, setCapturedTimeMs] = useState<number | null>(null), [lastTransaction, setLastTransaction] = useState<ReviewTransaction | null>(null), [editingTransaction, setEditingTransaction] = useState<ReviewTransaction | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading"), [notice, setNotice] = useState<string | null>(null);
  const [backtracking, setBacktracking] = useState(false), [startGateOpen, setStartGateOpen] = useState(true);
  const [session, setSession] = useState<SessionMeta>(makeSession), [warmup, setWarmup] = useState<WarmupMeta | null>(null);
  const lastStudyKey = useRef(studyKey);

  const saveMode = useCallback((nextMode: StudyModeState, options?: { review?: ReviewTransaction; deleteReviewId?: string }) => {
    const currentEnvelope = envelopeRef.current;
    if (!currentEnvelope) return;
    const nextEnvelope: DeckProgressEnvelope = { ...currentEnvelope, updatedAt: Math.max(Date.now(), nextMode.updatedAt), modes: { ...currentEnvelope.modes, [studyKey]: nextMode } };
    envelopeRef.current = nextEnvelope; setEnvelope(nextEnvelope); setSyncStatus(user ? "syncing" : "local");
    persistQueue.current = persistQueue.current.catch(() => undefined).then(async () => {
      await saveProgressEnvelope(nextEnvelope, user);
      if (options?.deleteReviewId) await deleteReviewEvent(user, options.deleteReviewId);
      if (options?.review) {
        const review = options.review;
        await upsertReviewEvent(user, { id: review.reviewId, deckId: deck.id, studyKey, cardId: review.cardId, result: review.result, difficulty: review.difficulty, responseTimeMs: review.responseTimeMs, reviewedAt: nextMode.cards[review.cardId]?.history.at(-1)?.reviewedAt ?? Date.now() });
      }
      setSyncStatus(user ? "cloud" : "local");
    }).catch(() => setSyncStatus("error"));
  }, [deck.id, studyKey, user]);

  useEffect(() => {
    let active = true; setSyncStatus("loading");
    void loadProgressEnvelope(deck.id, user).then((loaded) => {
      if (!active) return;
      let next = loaded.envelope ?? createEnvelope(deck.id);
      const existing = next.modes[studyKey] ?? createModeState(deck.id, studyKey, deck.cards.length, deck.staged);
      const ready = ensureCurrentCard(existing, cards, selectionMode, deck.staged);
      next = { ...next, updatedAt: Math.max(next.updatedAt, ready.updatedAt), modes: { ...next.modes, [studyKey]: ready } };
      envelopeRef.current = next; setEnvelope(next); setSyncStatus(loaded.syncError ? "error" : user ? "cloud" : "local");
      persistQueue.current = persistQueue.current.catch(() => undefined).then(async () => { await saveProgressEnvelope(next, user); }).catch(() => setSyncStatus("error"));
    });
    return () => { active = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, user?.id]);

  const cardSignature = useMemo(() => cards.map((card) => card.id).join("|"), [cards]);
  useEffect(() => {
    const currentEnvelope = envelopeRef.current;
    if (!currentEnvelope) return;
    shuffleCycleRef.current = emptyShuffleCycle();
    const existing = currentEnvelope.modes[studyKey] ?? createModeState(deck.id, studyKey, deck.cards.length, deck.staged); let ready = existing;
    if (!cards.some((card) => card.id === existing.currentCardId)) { const selected = pickNextCard(cards, existing, selectionMode, { staged: deck.staged }); if (selected) ready = presentCard(existing, selected); }
    if (ready !== existing || !currentEnvelope.modes[studyKey]) saveMode(ready);
    if (lastStudyKey.current !== studyKey) { lastStudyKey.current = studyKey; setLastTransaction(null); setEditingTransaction(null); setWarmup(null); setRevealed(false); setReviewFront(false); setResult(null); setDifficulty(null); setCapturedTimeMs(null); setStartGateOpen(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyKey, cardSignature]);

  const modeState = envelope?.modes[studyKey] ?? null, current = modeState ? cards.find((card) => card.id === modeState.currentCardId) ?? null : null;
  const timer = useResponseTimer(current && modeState ? `${studyKey}:${current.id}:${modeState.cards[current.id]?.lastPresentedAt ?? 0}` : null, Boolean(current && modeState && !revealed && !editingTransaction && !startGateOpen));
  const availableCards = useMemo(() => modeState ? cardsAvailableToState(cards, modeState, deck.staged) : [], [cards, modeState, deck.staged]);
  const sessionProgress = useMemo(() => modeState ? sessionProgressSummary(availableCards.map((card) => ({ progress: getCardProgress(modeState, card.id) })), session.id) : null, [availableCards, modeState, session.id]);
  const stats = sessionProgress?.stats ?? null;
  const priority = useMemo(() => modeState ? highestPriorityCards(cards, modeState, deck.staged, 5) : [], [cards, deck.staged, modeState]);
  const copy = current ? directionalCopy(current, direction) : null;

  function pickSessionCard(state: StudyModeState, mode: SelectionMode, excludeCardId?: string, sessionId = session.id) {
    const available = cardsAvailableToState(cards, state, deck.staged);
    if (mode === "shuffle") {
      const byId = new Map(available.map((card) => [card.id, card]));
      const next = nextShuffleKey([...byId.keys()], shuffleCycleRef.current, { avoidKey: excludeCardId });
      shuffleCycleRef.current = next.state;
      return next.key ? byId.get(next.key) ?? null : null;
    }
    const pool = mode === "adaptive" ? constrainAdaptiveInitialCoverage(available, sessionId, (card) => getCardProgress(state, card.id)) : available;
    return pickNextCard(pool, state, mode, { excludeCardId, staged: deck.staged });
  }
  function resetUi() { setRevealed(false); setReviewFront(false); setBacktracking(false); setResult(null); setDifficulty(null); setCapturedTimeMs(null); setEditingTransaction(null); }
  function reveal() {
    if (clickPausedTimerRef.current || !current || revealed || editingTransaction || startGateOpen) return;
    setBacktracking(false); setReviewFront(false);
    const responseTimeMs = timer.capture();
    const suggested = autoReviewDefaults(responseTimeMs, modeState ? getCardProgress(modeState, current.id) : undefined);
    setCapturedTimeMs(responseTimeMs); setResult(suggested.result); setDifficulty(suggested.difficulty); setRevealed(true);
  }
  function toggleReviewFace() { if (revealed) setReviewFront((value) => !value); }
  function changeOrder(next: SelectionMode) {
    setSelectionMode(next);
    shuffleCycleRef.current = emptyShuffleCycle();
    if (!modeState || !current) return;
    const selected = warmup ? pickWarmupCard(modeState, current.id) : pickSessionCard(modeState, next, current.id);
    if (selected) { resetUi(); setStartGateOpen(true); saveMode(presentCard(modeState, selected)); }
  }
  function skip() { if (!modeState || editingTransaction) return; resetUi(); const selected = warmup ? pickWarmupCard(modeState, current?.id) : pickSessionCard(modeState, selectionMode, current?.id); if (selected) saveMode(presentCard(modeState, selected)); }
  function startNewSession() {
    if (!modeState) return;
    const nextSession = makeSession();
    setWarmup(null); setSession(nextSession); setLastTransaction(null); resetUi(); setStartGateOpen(true);
    const selected = pickSessionCard(modeState, selectionMode, current?.id, nextSession.id);
    if (selected) saveMode(presentCard(modeState, selected));
    setNotice("New session started. Your long-term mastery and adaptive priorities were preserved.");
  }
  function pickWarmupCard(state: StudyModeState, excludeCardId?: string | null) {
    let candidates = cardsAvailableToState(cards, state, deck.staged).filter((card) => card.id !== excludeCardId);
    const reviewed = candidates.filter((card) => (state.cards[card.id]?.reviews ?? 0) > 0); if (reviewed.length) candidates = reviewed;
    return [...candidates].sort((a, b) => {
      const baseA = priorityScore(a, state), baseB = priorityScore(b, state);
      if (deck.language !== "greek" && deck.language !== "latin") return baseB - baseA;
      const context = { language: deck.language === "greek" ? "Greek" as const : "Latin" as const, source: deck.title, cards: deck.cards };
      return (baseB + intrinsicCardDifficulty(context, b) * 0.12) - (baseA + intrinsicCardDifficulty(context, a) * 0.12);
    })[0] ?? null;
  }
  function startWarmup() {
    if (!modeState) return; const meta = { ...makeSession(), remaining: WARMUP_CARDS, total: WARMUP_CARDS }; setWarmup(meta); setLastTransaction(null); resetUi(); setStartGateOpen(false);
    const selected = pickWarmupCard(modeState, current?.id); if (selected) saveMode(presentCard(modeState, selected));
    setNotice("Personalized warm-up started: five high-priority cards before the ranked session.");
  }
  function back() { if (!lastTransaction || !modeState) return; const transaction = lastTransaction; setLastTransaction(null); setEditingTransaction(transaction); setResult(transaction.result); setDifficulty(transaction.difficulty); setCapturedTimeMs(transaction.responseTimeMs); setBacktracking(true); setRevealed(false); setReviewFront(false); saveMode(transaction.beforeState, { deleteReviewId: transaction.reviewId }); requestAnimationFrame(() => requestAnimationFrame(() => setRevealed(true))); setNotice("Previous grade undone. Choose the corrected result and save it."); }
  function saveNext() {
    if (!modeState || !current || !result || !difficulty) return;
    const reviewedAt = Date.now(), reviewId = editingTransaction?.reviewId ?? crypto.randomUUID(), source = editingTransaction?.beforeState ?? modeState, responseTimeMs = capturedTimeMs ?? timer.capture();
    const activityKind: StudyActivityKind = editingTransaction?.activityKind ?? (warmup ? "warmup" : "study"), activeMeta = activityKind === "warmup" && warmup ? warmup : session;
    const sessionId = editingTransaction?.sessionId ?? activeMeta.id, sessionStartedAt = editingTransaction?.sessionStartedAt ?? activeMeta.startedAt;

    if (warmup && !editingTransaction) {
      const beforeState = structuredClone(source);
      let next = recordReview(source, current, { id: reviewId, result, difficulty, responseTimeMs, reviewedAt, sessionId, sessionStartedAt, activityKind: "warmup" });
      next = maybeUnlockNextBatch(next, cards, deck.staged, reviewedAt);
      const transaction: ReviewTransaction = { reviewId, cardId: current.id, result, difficulty, responseTimeMs, beforeState, sessionId, sessionStartedAt, activityKind: "warmup" };
      setLastTransaction(transaction); resetUi();

      if (warmup.remaining <= 1) {
        const selected = pickSessionCard(next, selectionMode, current.id);
        if (selected) next = presentCard(next, selected, reviewedAt);
        saveMode(next, { review: transaction });
        setWarmup(null); setSession(makeSession()); setStartGateOpen(true);
        setNotice("Warm-up complete. Its reviews strengthened long-term memory but are excluded from ranked session scores. Start when ready.");
        return;
      }

      const selected = pickWarmupCard(next, current.id);
      if (selected) next = presentCard(next, selected, reviewedAt);
      saveMode(next, { review: transaction });
      setWarmup({ ...warmup, remaining: warmup.remaining - 1 });
      setNotice(`Warm-up: ${warmup.remaining - 1} card${warmup.remaining - 1 === 1 ? "" : "s"} remaining.`);
      return;
    }

    const engineMode: SelectionMode = selectionMode === "shuffle" ? "sequential" : selectionMode;
    const applied = reviewAndAdvance(source, cards, engineMode, { id: reviewId, result, difficulty, responseTimeMs, reviewedAt, sessionId, sessionStartedAt, activityKind }, deck.staged);
    let next = applied.state;
    if ((selectionMode === "adaptive" || selectionMode === "shuffle") && activityKind === "study") {
      const selected = pickSessionCard(next, selectionMode, current.id, sessionId);
      if (selected) next = presentCard(next, selected, reviewedAt);
    }
    if (editingTransaction?.activityKind === "warmup" && warmup) {
      const selected = pickWarmupCard(next, current.id);
      if (selected) next = presentCard(next, selected, reviewedAt);
    }
    const corrected = Boolean(editingTransaction); setLastTransaction(applied.transaction); resetUi(); saveMode(next, { review: applied.transaction });
    setNotice(next.lastUnlock?.at === reviewedAt ? `New cards unlocked: ${next.lastUnlock.start}–${next.lastUnlock.end}.` : corrected ? "Previous grade corrected." : "Progress saved.");
  }

  useEffect(() => {
    function requireRestart() { if (!revealed && !editingTransaction) setStartGateOpen(true); }
    function visibility() { if (document.visibilityState === "hidden") requireRestart(); }
    window.addEventListener("blur", requireRestart); document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("blur", requireRestart); document.removeEventListener("visibilitychange", visibility); };
  }, [editingTransaction, revealed]);

  useEffect(() => {
    function pauseForPageClick() {
      if (revealed || editingTransaction || startGateOpen) return;
      clickPausedTimerRef.current = true;
      setStartGateOpen(true);
      queueMicrotask(() => { clickPausedTimerRef.current = false; });
    }
    document.addEventListener("click", pauseForPageClick, true);
    return () => document.removeEventListener("click", pauseForPageClick, true);
  }, [editingTransaction, revealed, startGateOpen]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const shortcut = studyShortcut({ key: event.key, startGateOpen, revealed, result, difficulty, typingTarget: Boolean(target?.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='listbox']")), controlsTarget: Boolean(target?.closest(".session-toolbar, .study-start-card")) });
      if (!shortcut) return;
      if (shortcut.type === "start") { event.preventDefault(); setStartGateOpen(false); return; }
      if (shortcut.type === "pause") { event.preventDefault(); setStartGateOpen(true); return; }
      if (shortcut.type === "reveal") { event.preventDefault(); reveal(); return; }
      if (shortcut.type === "flip") { event.preventDefault(); toggleReviewFace(); return; }
      if (shortcut.type === "result") { setResult(shortcut.value); return; }
      if (shortcut.type === "difficulty") { setDifficulty(shortcut.value); return; }
      event.preventDefault(); saveNext();
    }
    window.addEventListener("keydown", keydown); return () => window.removeEventListener("keydown", keydown);
  });

  if (!modeState || !current || !copy || !stats || !sessionProgress) return <div className="study-loading panel-surface" role="status"><span className="loading-mark">{deck.language === "greek" ? "α" : "A"}</span><p>{cards.length ? "Preparing this study mode…" : "No cards match these filters."}</p></div>;
  const currentMeta = cardMeta?.(current), showingAnswer = revealed && !reviewFront, gated = startGateOpen && !revealed && !editingTransaction;
  const timeText = formatResponseTime(capturedTimeMs ?? timer.elapsedMs);
  const front = <><span className="card-side">{unifiedControls && current.category ? `${current.category} · Question` : "Question"}</span>{renderFront ? renderFront(current, copy) : <span className={`study-prompt ${deck.language === "greek" ? "greek-script" : ""}`}>{copy.prompt}</span>}</>;
  const backFace = <><span className="card-side">{unifiedControls && current.category ? `${current.category} · Answer` : "Answer"}</span>{renderBack ? renderBack(current, copy) : <span className="answer-block"><strong className={deck.language === "greek" ? "greek-answer-title" : "study-answer"}>{copy.answer}</strong>{current.notes && <span className="answer-notes">{current.notes}</span>}</span>}</>;
  const frontControls = unifiedControls ? <div className="card-overlay-actions">
    <button type="button" className="small-outline-button card-overlay-button" data-study-control="back" disabled={!lastTransaction} onClick={back}><ArrowLeft /> Back <kbd>Enter</kbd></button>
    <button type="button" className="small-outline-button card-overlay-button" data-study-control="skip" disabled={Boolean(editingTransaction)} onClick={skip}>Skip <SkipForward /></button>
  </div> : undefined;

  return <div className="study-grid" data-testid="study-session" data-study-key={studyKey}>
    <section className={`study-panel panel-surface ${gated ? "is-gated" : ""}`} aria-label={`${deck.title} study card`}>
      {gated && <StudyStartGate onStart={() => setStartGateOpen(false)} onWarmup={startWarmup} />}
      <div className="study-toolbar session-toolbar">
        <div className="toolbar-control-group">
          {unifiedControls ? <>
            <div className="toolbar-timer" aria-label={`Front-card response time ${timeText}`}>
              <span className="toolbar-timer-value">{(capturedTimeMs ?? timer.elapsedMs) / 1000 >= 0 ? ((capturedTimeMs ?? timer.elapsedMs) / 1000).toFixed(2) : "0.00"}</span>
              <button type="button" className="toolbar-timer-toggle" data-study-control="timer" onClick={() => setStartGateOpen((paused) => !paused)} disabled={revealed || Boolean(editingTransaction)} aria-label={startGateOpen ? "Play timer" : "Pause timer"} title={startGateOpen ? "Play timer" : "Pause timer"}>{startGateOpen ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>
            </div>
            <label className="compact-select-label"><span className="sr-only">Card order</span><select data-study-control="card-order" value={selectionMode} onChange={(event) => changeOrder(event.target.value as SelectionMode)}><option value="adaptive">Adaptive</option><option value="sequential">Sequential</option><option value="shuffle">Shuffle</option></select></label>
            <button type="button" className="small-outline-button" onClick={startNewSession} disabled={Boolean(editingTransaction)}>New study session</button>
            <div className={`storage-status ${syncStatus === "error" ? "storage-error" : ""}`} role="status">{user ? <Cloud aria-hidden="true" /> : <Laptop aria-hidden="true" />}<span>{warmup ? "Warm-up" : syncStatus === "syncing" ? "Syncing…" : syncStatus === "error" ? "Saved locally · sync error" : user ? "Cloud progress" : "Saved on this device"}</span></div>
          </> : <>
            {deck.supportsReverse && onDirectionChange && <div className="segmented-control" aria-label="Study direction">{(["forward", "reverse"] as StudyDirection[]).map((value) => <button key={value} type="button" aria-pressed={direction === value} onClick={() => onDirectionChange(value)}>{directionLabels[value]}</button>)}</div>}
            <label className="compact-select-label"><span className="sr-only">Card order</span><select value={selectionMode} onChange={(event) => changeOrder(event.target.value as SelectionMode)}><option value="adaptive">Adaptive</option><option value="sequential">Sequential</option><option value="shuffle">Shuffle</option></select></label>
            <button type="button" className="small-outline-button" onClick={startNewSession} disabled={Boolean(editingTransaction)}>New session</button>
            <button type="button" className="small-outline-button" onClick={() => setStartGateOpen(true)} disabled={revealed || Boolean(editingTransaction) || startGateOpen}>Pause timer</button>
            <Link className="small-outline-button" to="/stats">Stats</Link>
            {toolbarExtra}
          </>}
        </div>
        {!unifiedControls && <div className={`storage-status ${syncStatus === "error" ? "storage-error" : ""}`}>{user ? <Cloud aria-hidden="true" /> : <Laptop aria-hidden="true" />}<span>{warmup ? `Warm-up · ${warmup.total - warmup.remaining + 1} of ${warmup.total}` : syncStatus === "loading" ? "Loading progress" : syncStatus === "syncing" ? "Syncing…" : syncStatus === "error" ? "Saved locally; cloud sync needs attention" : user ? "Cloud progress synced" : "Guest progress on this device"}</span></div>}
      </div>
      {notice && <button className="inline-notice" type="button" onClick={() => setNotice(null)}>{notice}</button>}
      {!unifiedControls && <div className="flashcard-meta"><div className="card-meta-details"><span className="stage-chip">{warmup ? "Warm-up" : copy.sideLabel}</span>{current.category && <span>{current.category}</span>}{currentMeta && <span>{currentMeta}</span>}<span className="front-timer" aria-label={`Front-card response time ${timeText}`}><Timer aria-hidden="true" /> {timeText}</span>{editingTransaction && <span className="editing-chip">Correcting previous grade</span>}</div><div className="card-nav-actions"><button type="button" className="small-outline-button" disabled={!lastTransaction} onClick={back}><ArrowLeft /> Back</button><button type="button" className="small-outline-button" disabled={Boolean(editingTransaction)} onClick={skip}>Skip <SkipForward /></button></div></div>}
      <StudyCardFaces revealed={revealed} showingAnswer={showingAnswer} backtracking={backtracking} onReveal={reveal} onFlip={toggleReviewFace} front={front} back={backFace} frontControls={frontControls} />
      <StudyRatingControls revealed={revealed} result={result} difficulty={difficulty} editing={Boolean(editingTransaction)} onReveal={reveal} onResult={setResult} onDifficulty={setDifficulty} onSave={saveNext} />
    </section>
    <StudySidebar copy={copy} direction={direction} stats={stats} sessionId={session.id} initialProgress={{ reviewed: sessionProgress.initialReviewed, total: sessionProgress.initialTotal, percent: sessionProgress.initialPercent, mastered: sessionProgress.initialMastered, masteryPercent: sessionProgress.initialMasteryPercent }} priority={priority} priorityPrompt={priorityPrompt} showCoverage={!unifiedControls} showStatsLink={!unifiedControls} />

  </div>;
}