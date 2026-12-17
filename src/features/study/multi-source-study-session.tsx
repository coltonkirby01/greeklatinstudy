import { ArrowLeft, Bookmark, ListMinus, Pause, Play, SkipForward } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LITERATURE_DECK_ID } from "../philosophy/philosophy-cards";
import { useAuth } from "../auth/auth-context";
import { useActiveStudyCheckpoint } from "./active-session-checkpoint";
import { ADAPTIVE_PROFILES, adaptiveNeedBoost, adaptiveRepeatPenalty, constrainAdaptiveCoverage, type AdaptiveStrength } from "./adaptive-settings";
import { buildConfusableIndex, confusablePartner, confusableSelectedKeys } from "./confusable-cards";
import { createEnvelope, createModeState, directionalCopy, getCardProgress, maybeUnlockNextBatch, nextSequentialIndex, presentCard, priorityScore, recordReview } from "./engine";
import { deleteReviewEvent, loadLocalEnvelope, loadProgressEnvelope, mergeProgressEnvelopes, saveProgressEnvelope, upsertReviewEvent } from "./progress-repository";
import { beginMarkedFlashCycle, recordMarkedFlashGrade, restartMarkedFlashCycle, type MarkedFlashCycle } from "./marked-flash-cycle";
import { savedCardRef } from "./saved-cards";
import { intrinsicCardDifficulty } from "./scoring";
import { builtinSessionId, displayManagedSessionName, managedSessionsForLanguage, sessionDeckIdsForLanguage, type BuiltinSessionKind, type ManagedSession, type StudySessionLanguage } from "./session-management";
import { autoReviewDefaults, selectedPoolVisitProgress, wasMarkedDuringVisit } from "./session-review";
import { emptyShuffleCycle, nextShuffleKey, reconcileShuffleCycle } from "./shuffle-cycle";
import "./study-gate.css";
import { StudyCardFaces, StudyRatingControls, StudySidebar, StudyStartGate, type SidebarStudyItem } from "./study-session-ui";
import { studyDeselectShortcut, studyShortcut } from "./study-shortcuts";
import type { DeckDefinition, DeckProgressEnvelope, DirectionalCardCopy, ReviewDifficulty, ReviewResult, ReviewTransaction, SelectionMode, StudyActivityKind, StudyCard, StudyDirection, StudyModeState } from "./types";
import { useResponseTimer } from "./use-response-timer";

export type StudySourceDefinition = {
  id: string;
  label: string;
  deck: DeckDefinition;
  cards: StudyCard[];
  studyKey: string;
  direction: StudyDirection;
};

type Candidate = { source: StudySourceDefinition; card: StudyCard };
type MixedReviewTransaction = ReviewTransaction & { sourceId: string; deckId: string; studyKey: string; sourceSnapshot: StudySourceDefinition; deselected: boolean };
type SyncStatus = "loading" | "local" | "syncing" | "cloud" | "error";
type SessionMeta = { id: string; startedAt: number; name?: string };
type WarmupMeta = SessionMeta & { remaining: number; total: number };
type MarkedFlashRun = { cards: Candidate[]; allCards: Candidate[]; cycle: MarkedFlashCycle; label: "Ever wrong" | "Marked hard" };
const WARMUP_CARDS = 5;

let sharedStudyWrites: Promise<void> = Promise.resolve();
const makeCustomSession = (): SessionMeta => ({ id: crypto.randomUUID(), startedAt: Date.now() });
const makeBuiltinSession = (language: StudySessionLanguage, kind: BuiltinSessionKind): SessionMeta => ({ id: builtinSessionId(language, kind), startedAt: Date.now(), name: kind === "learner" ? "Learner" : "Reviewer" });

type Props = {
  deck: DeckDefinition;
  sources: StudySourceDefinition[];
  direction: StudyDirection;
  resetKey: string;
  resumeSession?: SessionMeta | null;
  workspace?: SessionMeta;
  cardMeta?: (card: StudyCard, source: StudySourceDefinition) => string;
  renderFront?: (card: StudyCard, copy: DirectionalCardCopy, source: StudySourceDefinition) => ReactNode;
  renderBack?: (card: StudyCard, copy: DirectionalCardCopy, source: StudySourceDefinition) => ReactNode;
  priorityPrompt?: (card: StudyCard, copy: DirectionalCardCopy) => ReactNode;
  savedCardRefs?: ReadonlySet<string>;
  onToggleSavedCard?: (deckId: string, cardId: string) => void;
  onDeselectCard?: (deckId: string, cardId: string) => void;
  onRestoreCard?: (deckId: string, cardId: string) => void;
  onOpenStats?: (sessionId: string) => void;
  reviewMode?: SelectionMode;
  onReviewModeChange?: (mode: SelectionMode) => void;
  reviewAdaptiveStrength?: AdaptiveStrength;
  onReviewAdaptiveStrengthChange?: (strength: AdaptiveStrength) => void;
};

function candidateKey(candidate: Candidate) { return `${candidate.source.id}:${candidate.card.id}`; }
function timerDigits(ms: number) { return (ms / 1_000).toFixed(2); }
function compactText(value: string) { return value.replace(/\s+/g, " ").trim(); }
function markedFlashCardLabel(candidate: Candidate) {
  const prompt = compactText(candidate.card.front);
  const answer = compactText(candidate.card.back.split("\n").find((line) => line.trim()) ?? candidate.card.back);
  return `${prompt} — ${answer}`;
}
function reviewedDuringVisit(state: StudyModeState, cardId: string, visitStartedAt: number, sessionId?: string) {
  return getCardProgress(state, cardId).history.some((review) => review.reviewedAt >= visitStartedAt && (!sessionId || review.sessionId === sessionId) && (review.activityKind ?? "study") === "study" && !review.statsExcluded);
}

export function sourceIdsNeedingCoverage(activeSourceIds: readonly string[], recentSourceIds: readonly string[]) {
  const active = [...new Set(activeSourceIds)];
  if (active.length <= 1 || recentSourceIds.length === 0) return active;
  const window = recentSourceIds.slice(-(active.length * 3));
  const seen = new Set(window);
  const missing = active.filter((sourceId) => !seen.has(sourceId));
  return missing.length ? missing : active;
}

export function retainSelectedCandidate(current: Candidate | null, sources: StudySourceDefinition[]) {
  if (!current) return null;
  const source = sources.find((item) => item.id === current.source.id);
  const card = source?.cards.find((item) => item.id === current.card.id);
  return source && card ? { source, card } : null;
}

function sessionLabel(session: ManagedSession) { return displayManagedSessionName(session); }

export function mostRecentResumableSession(sessions: readonly ManagedSession[]) {
  return [...sessions]
    .filter((session) => !session.inferred && session.reviews > 0)
    .sort((a, b) => b.lastReviewedAt - a.lastReviewedAt || b.startedAt - a.startedAt)[0] ?? null;
}

export function sessionWasDeleted(envelopes: Record<string, DeckProgressEnvelope | null | undefined>, sessionId: string) {
  return Object.values(envelopes).some((envelope) => envelope?.deletedSessionIds?.includes(sessionId));
}

export function currentSessionDisplayName(language: StudySessionLanguage, sources: readonly string[], customName?: string) {
  const custom = customName?.trim();
  if (custom) return custom;
  const uniqueSources = [...new Set(sources.filter(Boolean))];
  const focus = uniqueSources.length === 1 ? uniqueSources[0] : uniqueSources.length === 2 ? uniqueSources.join(" + ") : "Mixed study";
  return `${language} · ${focus}`;
}

function availableCards(source: StudySourceDefinition, state: StudyModeState) {
  if (!source.deck.staged) return source.cards;
  const unlocked = new Set(source.deck.cards.slice(0, state.unlockedCount).map((card) => card.id));
  return source.cards.filter((card) => unlocked.has(card.id));
}

function avoidRecentlyPresentedCandidates(candidates: Candidate[], modeFor: (source: StudySourceDefinition) => StudyModeState, strength: AdaptiveStrength, recentPresented: readonly string[] = []) {
  if (candidates.length <= 2) return candidates;
  const profile = ADAPTIVE_PROFILES[strength];
  const minimumPool = Math.min(4, candidates.length - 1);
  const recentLimit = Math.min(profile.recentAvoidance, Math.max(0, candidates.length - minimumPool));
  if (!recentLimit) return candidates;
  const availableKeys = new Set(candidates.map(candidateKey));
  const recent = [...new Set([...recentPresented].reverse())]
    .filter((key) => availableKeys.has(key)).slice(0, recentLimit);
  const fallback = candidates
    .map((candidate) => ({ key: candidateKey(candidate), at: getCardProgress(modeFor(candidate.source), candidate.card.id).lastPresentedAt }))
    .filter(({ key, at }) => at > 0 && !recent.includes(key))
    .sort((a, b) => b.at - a.at)
    .slice(0, recentLimit - recent.length)
    .map(({ key }) => key);
  const recentKeys = new Set([...recent, ...fallback]);
  const filtered = candidates.filter((candidate) => !recentKeys.has(candidateKey(candidate)));
  return filtered.length >= minimumPool ? filtered : candidates;
}

export function MultiSourceStudySession({ deck, sources, direction, resetKey, resumeSession, workspace, renderFront, renderBack, priorityPrompt, savedCardRefs, onToggleSavedCard, onDeselectCard, onRestoreCard, onOpenStats, reviewMode, onReviewModeChange, reviewAdaptiveStrength, onReviewAdaptiveStrengthChange }: Props) {
  const { user } = useAuth();
  const sessionLanguage: StudySessionLanguage = deck.language === "greek" ? "Greek" : deck.language === "latin" ? "Latin" : deck.id === LITERATURE_DECK_ID ? "Russian Literature" : "Philosophy";
  const [envelopes, setEnvelopes] = useState<Record<string, DeckProgressEnvelope>>({});
  const envelopesRef = useRef<Record<string, DeckProgressEnvelope>>({});
  const persistQueue = useRef<Promise<void>>(Promise.resolve());
  const failedDecksRef = useRef(new Set<string>());
  const restoredCheckpointRef = useRef(false);
  const recentSourceIdsRef = useRef<string[]>([]);
  const savedTogglePendingRef = useRef(false);
  const deselectSelectionPendingRef = useRef(false);
  const shuffleCycleRef = useRef(emptyShuffleCycle());
  const interruptedShuffleCandidateRef = useRef<Candidate | null>(null);
  const recentCandidateKeysRef = useRef<string[]>([]);
  const clickPausedTimerRef = useRef(false);
  // Explicit consent to start is local to this mounted study page, not a saved preference.
  const visitStartedRef = useRef(false);
  const visitStartedAtRef = useRef(Date.now());
  const [visitStartedAt, setVisitStartedAt] = useState(visitStartedAtRef.current);
  const forcedNextRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [localReviewMode, setLocalReviewMode] = useState<SelectionMode>("adaptive");
  const [localAdaptiveStrength, setLocalAdaptiveStrength] = useState<AdaptiveStrength>(2);
  const selectionMode = reviewMode ?? localReviewMode;
  const setSelectionMode = onReviewModeChange ?? setLocalReviewMode;
  const adaptiveStrength = reviewAdaptiveStrength ?? localAdaptiveStrength;
  const setAdaptiveStrength = onReviewAdaptiveStrengthChange ?? setLocalAdaptiveStrength;
  const [current, setCurrent] = useState<Candidate | null>(null);
  const [pendingDeselectKey, setPendingDeselectKey] = useState<string | null>(null);
  const [forcedNextKey, setForcedNextKey] = useState<string | null>(null);
  const [markedFlashRun, setMarkedFlashRun] = useState<MarkedFlashRun | null>(null);
  const [markedFlashComplete, setMarkedFlashComplete] = useState(false);
  const [revealed, setRevealed] = useState(false), [reviewFront, setReviewFront] = useState(false), [result, setResult] = useState<ReviewResult | null>(null), [difficulty, setDifficulty] = useState<ReviewDifficulty | null>(null);
  const [capturedTimeMs, setCapturedTimeMs] = useState<number | null>(null), [lastTransaction, setLastTransaction] = useState<MixedReviewTransaction | null>(null), [editingTransaction, setEditingTransaction] = useState<MixedReviewTransaction | null>(null);
  const [, setSyncStatus] = useState<SyncStatus>("loading"), [notice, setNotice] = useState<string | null>(() => resumeSession ? "Continuing the selected past session. Your long-term memory and adaptive priorities are unchanged." : null);
  const [backtracking, setBacktracking] = useState(false), [startGateOpen, setStartGateOpen] = useState(true);
  const [session, setSession] = useState<SessionMeta>(() => workspace ?? resumeSession ?? makeBuiltinSession(sessionLanguage, "learner"));
  const [warmup, setWarmup] = useState<WarmupMeta | null>(null);
  const sessionChoiceInitialized = useRef(Boolean(resumeSession || workspace));
  const checkpoint = useActiveStudyCheckpoint(deck.language === "other" ? (deck.id === LITERATURE_DECK_ID ? "litr485" : "philosophy") : deck.language, user?.id ?? null, async () => {
    await persistQueue.current;
    for (const deckId of [...failedDecksRef.current]) {
      const loaded = await loadProgressEnvelope(deckId, user);
      if (loaded.syncError) throw Error(loaded.syncError);
      failedDecksRef.current.delete(deckId);
    }
  }, workspace?.id);

  const sessionDeckIds = useMemo(() => sessionDeckIdsForLanguage(sessionLanguage), [sessionLanguage]);
  const deckIdsKey = useMemo(() => [...new Set([...sessionDeckIds, ...sources.map((source) => source.deck.id)])].sort().join("|"), [sessionDeckIds, sources]);
  const selectionSignature = useMemo(() => `${resetKey}::${sources.map((source) => `${source.id}:${source.studyKey}:${source.cards.length}`).join("|")}`, [resetKey, sources]);
  const sessionCatalog = useMemo(() => managedSessionsForLanguage(envelopes, sessionLanguage), [envelopes, sessionLanguage]);
  const currentManagedSession = useMemo(() => sessionCatalog.find((item) => !item.inferred && item.id === session.id) ?? null, [session.id, sessionCatalog]);
  const currentSessionName = useMemo(() => currentSessionDisplayName(
    sessionLanguage,
    currentManagedSession?.sources ?? sources.map((source) => source.label),
    workspace?.name ?? currentManagedSession?.name ?? session.name,
  ), [currentManagedSession, session.name, sessionLanguage, sources, workspace?.name]);

  useEffect(() => {
    if (!ready || !checkpoint.ready || sessionChoiceInitialized.current) return;
    if (checkpoint.initial && !resumeSession && checkpoint.initial.signature === selectionSignature) return;
    sessionChoiceInitialized.current = true;
    const latest = mostRecentResumableSession(sessionCatalog);
    if (!latest) return;
    setSession({ id: latest.id, startedAt: latest.startedAt, name: latest.name });
    setNotice(`Continuing ${sessionLabel(latest)}. Adaptive review still uses your full long-term history.`);
  }, [ready, sessionCatalog, checkpoint.ready, checkpoint.initial, resumeSession, selectionSignature]);

  useEffect(() => {
    if (workspace || !ready || !sessionChoiceInitialized.current || !sessionWasDeleted(envelopes, session.id)) return;
    clearResumeUrl();
    const latest = mostRecentResumableSession(sessionCatalog);
    if (latest) {
      setSession({ id: latest.id, startedAt: latest.startedAt, name: latest.name });
      setNotice(`The previous session was deleted. Continuing ${sessionLabel(latest)} instead.`);
      return;
    }
    setSession(makeBuiltinSession(sessionLanguage, "learner"));
    setNotice("The previous session was deleted. Continuing the permanent Learner session instead.");
  // clearResumeUrl is stable browser plumbing and intentionally omitted.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envelopes, ready, session.id, sessionCatalog]);

  const modeFor = useCallback((source: StudySourceDefinition) => {
    const envelope = envelopesRef.current[source.deck.id];
    return envelope?.modes[source.studyKey] ?? createModeState(source.deck.id, source.studyKey, source.deck.cards.length, source.deck.staged);
  }, []);

  const saveMode = useCallback((source: StudySourceDefinition, nextMode: StudyModeState, options?: { review?: MixedReviewTransaction; deleteReviewId?: string }) => {
    const currentEnvelope = envelopesRef.current[source.deck.id] ?? createEnvelope(source.deck.id);
    const nextEnvelope: DeckProgressEnvelope = { ...currentEnvelope, updatedAt: Math.max(Date.now(), nextMode.updatedAt), modes: { ...currentEnvelope.modes, [source.studyKey]: nextMode } };
    const nextEnvelopes = { ...envelopesRef.current, [source.deck.id]: nextEnvelope };
    envelopesRef.current = nextEnvelopes;
    setEnvelopes(nextEnvelopes);
    setSyncStatus(user ? "syncing" : "local");
    persistQueue.current = sharedStudyWrites.catch(() => undefined).then(async () => {
      if (checkpoint.blocked.current) return;
      await saveProgressEnvelope(nextEnvelope, user);
      if (options?.deleteReviewId) await deleteReviewEvent(user, options.deleteReviewId);
      if (options?.review) {
        const review = options.review;
        await upsertReviewEvent(user, { id: review.reviewId, deckId: source.deck.id, studyKey: source.studyKey, cardId: review.cardId, result: review.result, difficulty: review.difficulty, responseTimeMs: review.responseTimeMs, reviewedAt: nextMode.cards[review.cardId]?.history.at(-1)?.reviewedAt ?? Date.now() });
      }
      failedDecksRef.current.delete(source.deck.id);
      setSyncStatus(user ? "cloud" : "local");
    }).catch(() => { failedDecksRef.current.add(source.deck.id); setSyncStatus("error"); });
    sharedStudyWrites = persistQueue.current;
  }, [user, checkpoint.blocked]);

  useEffect(() => {
    let active = true;
    const deckIds = [...new Set([...sessionDeckIds, ...sources.map((source) => source.deck.id)])];
    setReady(false); setCurrent(null); setStartGateOpen(true); setSyncStatus("loading");
    void sharedStudyWrites.catch(() => undefined).then(() => Promise.all(deckIds.map(async (deckId) => ({ deckId, loaded: await loadProgressEnvelope(deckId, user) })))).then((loadedDecks) => {
      if (!active) return;
      const next: Record<string, DeckProgressEnvelope> = {};
      let syncError = false;
      for (const { deckId, loaded } of loadedDecks) {
        let envelope = loaded.envelope ?? createEnvelope(deckId);
        for (const source of sources.filter((item) => item.deck.id === deckId)) {
          if (!envelope.modes[source.studyKey]) envelope = { ...envelope, modes: { ...envelope.modes, [source.studyKey]: createModeState(deckId, source.studyKey, source.deck.cards.length, source.deck.staged) } };
        }
        next[deckId] = envelope;
        if (loaded.syncError) { syncError = true; failedDecksRef.current.add(deckId); }
      }
      envelopesRef.current = next; setEnvelopes(next); setReady(true); setSyncStatus(syncError ? "error" : user ? "cloud" : "local");
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckIdsKey, user?.id]);

  useEffect(() => {
    if (!ready) return;
    for (const source of sources) {
      const envelope = envelopesRef.current[source.deck.id] ?? createEnvelope(source.deck.id);
      if (envelope.modes[source.studyKey]) continue;
      saveMode(source, createModeState(source.deck.id, source.studyKey, source.deck.cards.length, source.deck.staged));
    }
  }, [ready, saveMode, selectionSignature, sources]);

  useEffect(() => {
    if (!ready) return;
    const refreshSessionCatalog = () => {
      const next = { ...envelopesRef.current };
      let changed = false;
      for (const deckId of sessionDeckIds) {
        const local = loadLocalEnvelope(deckId, user);
        if (!local) continue;
        const merged = mergeProgressEnvelopes(next[deckId] ?? null, local);
        if (!merged) continue;
        next[deckId] = merged;
        changed = true;
      }
      if (changed) { envelopesRef.current = next; setEnvelopes(next); }
    };
    window.addEventListener("storage", refreshSessionCatalog);
    window.addEventListener("focus", refreshSessionCatalog);
    return () => { window.removeEventListener("storage", refreshSessionCatalog); window.removeEventListener("focus", refreshSessionCatalog); };
  }, [ready, sessionDeckIds, user]);

  const confusableIndex = useMemo(() => buildConfusableIndex(
    sources.flatMap((source) => source.cards.map((card) => ({ key: candidateKey({ source, card }), card }))),
  ), [sources]);

  function regularCandidates() {
    const items: Candidate[] = [];
    for (const source of sources) {
      const state = modeFor(source);
      for (const card of availableCards(source, state)) items.push({ source, card });
    }
    return items;
  }

  function allCandidates() {
    return markedFlashRun ? [...markedFlashRun.cards] : regularCandidates();
  }

  function persistedCurrentCandidate() {
    let latest: { candidate: Candidate; updatedAt: number } | null = null;
    for (const source of sources) {
      const state = modeFor(source);
      if (!state.currentCardId) continue;
      const card = source.cards.find((item) => item.id === state.currentCardId);
      if (!card) continue;
      if (!latest || state.updatedAt > latest.updatedAt) latest = { candidate: { source, card }, updatedAt: state.updatedAt };
    }
    return latest?.candidate ?? null;
  }

  function personalizedScore(candidate: Candidate) {
    const state = modeFor(candidate.source);
    const base = priorityScore(candidate.card, state, { ignoreRecency: false });
    if (deck.language !== "greek" && deck.language !== "latin") return base;
    const intrinsic = intrinsicCardDifficulty({ language: sessionLanguage, source: candidate.source.label.includes("vocabulary") ? "Dickinson Vocabulary" : candidate.source.label.includes("chart") ? "Henle Whole Charts" : candidate.source.label.includes("Grammar") || candidate.source.label.includes("form") ? "Henle Grammar Forms" : candidate.source.label, cards: candidate.source.deck.cards }, candidate.card);
    return base + intrinsic * 0.12;
  }

  function clearForcedNext() {
    forcedNextRef.current = null;
    setForcedNextKey(null);
  }

  function chooseNext(exclude?: Candidate | null, mode: SelectionMode = selectionMode, personalized = false, explicitPool?: Candidate[]) {
    let candidates = explicitPool ? [...explicitPool] : allCandidates();
    if (!candidates.length) return null;

    if (!personalized && !markedFlashRun && !explicitPool && forcedNextRef.current) {
      const forced = candidates.find((candidate) => candidateKey(candidate) === forcedNextRef.current);
      if (forced && (!exclude || candidateKey(forced) !== candidateKey(exclude) || candidates.length === 1)) {
        clearForcedNext();
        if (mode === "shuffle") shuffleCycleRef.current = reconcileShuffleCycle(candidates.map(candidateKey), shuffleCycleRef.current, candidateKey(forced));
        return forced;
      }
      if (!forced) clearForcedNext();
    }

    if (mode === "sequential" && !personalized) {
      const reference = exclude ?? current;
      const currentIndex = reference ? candidates.findIndex((candidate) => candidateKey(candidate) === candidateKey(reference)) : -1;
      return candidates[nextSequentialIndex(candidates.length, currentIndex)] ?? null;
    }
    if (mode === "shuffle" && !personalized) {
      const byKey = new Map(candidates.map((candidate) => [candidateKey(candidate), candidate]));
      const next = nextShuffleKey([...byKey.keys()], shuffleCycleRef.current, { avoidKey: exclude ? candidateKey(exclude) : undefined });
      shuffleCycleRef.current = next.state;
      return next.key ? byKey.get(next.key) ?? null : null;
    }
    const confusableKeys = confusableSelectedKeys(confusableIndex, candidates.map(candidateKey));
    if (mode === "confusables" && !personalized && !markedFlashRun && confusableKeys.size >= 2) {
      candidates = candidates.filter((candidate) => confusableKeys.has(candidateKey(candidate)));
    } else if (mode === "adaptive" && !personalized) {
      candidates = constrainAdaptiveCoverage(candidates, session.id, (candidate) => getCardProgress(modeFor(candidate.source), candidate.card.id), adaptiveStrength);
    }
    if (exclude && candidates.length > 1) candidates = candidates.filter((candidate) => candidateKey(candidate) !== candidateKey(exclude));
    if (mode !== "sequential") {
      const activeSourceIds = [...new Set(candidates.map((candidate) => candidate.source.id))];
      const coverage = new Set(sourceIdsNeedingCoverage(activeSourceIds, recentSourceIdsRef.current));
      if (coverage.size < activeSourceIds.length) candidates = candidates.filter((candidate) => coverage.has(candidate.source.id));
      candidates = avoidRecentlyPresentedCandidates(candidates, modeFor, mode === "adaptive" ? adaptiveStrength : 2, recentCandidateKeysRef.current);
    }
    if (mode === "confusables" && !personalized && !markedFlashRun && exclude && candidates.length) {
      const matches = confusableIndex.get(candidateKey(exclude)) ?? [];
      const partners = new Set(matches.map((match) => match.key));
      const eligiblePartners = candidates.filter((candidate) => partners.has(candidateKey(candidate)));
      // Bring an easily confused partner into view, but do not bounce indefinitely
      // between the same two cards when the selected set contains alternatives.
      const recent = new Set(recentCandidateKeysRef.current.slice(-4));
      const freshPartner = eligiblePartners.find((candidate) => !recent.has(candidateKey(candidate)));
      if (freshPartner) return freshPartner;
    }
    if (personalized) {
      const reviewed = candidates.filter((candidate) => getCardProgress(modeFor(candidate.source), candidate.card.id).reviews > 0);
      const pool = reviewed.length ? reviewed : candidates;
      return [...pool].sort((a, b) => personalizedScore(b) - personalizedScore(a))[0] ?? null;
    }
    const strength = mode === "confusables" ? 2 : adaptiveStrength;
    const profile = ADAPTIVE_PROFILES[strength];
    const ranked = candidates.map((candidate) => {
      const state = modeFor(candidate.source);
      const progress = getCardProgress(state, candidate.card.id);
      return { candidate, score: priorityScore(candidate.card, state) + adaptiveNeedBoost(progress, strength) - adaptiveRepeatPenalty(progress, session.id, strength) };
    }).sort((a, b) => b.score - a.score).slice(0, Math.min(profile.rankedPoolSize, candidates.length));
    const max = ranked[0].score, weights = ranked.map(({ score }) => Math.exp((score - max) / profile.temperature));
    let chance = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
    for (let index = 0; index < ranked.length; index += 1) { chance -= weights[index]; if (chance <= 0) return ranked[index].candidate; }
    return ranked[0].candidate;
  }

  function present(candidate: Candidate) {
    const state = modeFor(candidate.source);
    saveMode(candidate.source, presentCard(state, candidate.card));
    recentSourceIdsRef.current = [...recentSourceIdsRef.current, candidate.source.id].slice(-24);
    recentCandidateKeysRef.current = [...recentCandidateKeysRef.current, candidateKey(candidate)].slice(-50);
    setCurrent(candidate);
  }
  function resetUi() { interruptedShuffleCandidateRef.current = null; setRevealed(false); setReviewFront(false); setBacktracking(false); setResult(null); setDifficulty(null); setCapturedTimeMs(null); setEditingTransaction(null); setPendingDeselectKey(null); }

  useEffect(() => {
    if (!ready || !checkpoint.ready) return;
    if (!restoredCheckpointRef.current) {
      restoredCheckpointRef.current = true;
      const saved = checkpoint.initial;
      if (saved && !resumeSession && saved.signature === selectionSignature && !sessionWasDeleted(envelopesRef.current, saved.session.id)) {
        const byKey = new Map(regularCandidates().map(candidate => [candidateKey(candidate), candidate]));
        const restored = byKey.get(saved.currentKey);
        if (restored) {
          sessionChoiceInitialized.current = true; setSession(workspace ?? saved.session);
          visitStartedAtRef.current = saved.visitStartedAt; setVisitStartedAt(saved.visitStartedAt); visitStartedRef.current = true;
          shuffleCycleRef.current = saved.shuffle; recentSourceIdsRef.current = saved.recentSourceIds; recentCandidateKeysRef.current = saved.recentCandidateKeys;
          forcedNextRef.current = saved.forcedNextKey && byKey.has(saved.forcedNextKey) ? saved.forcedNextKey : null;
          setForcedNextKey(forcedNextRef.current); setWarmup(saved.warmup);
          if (saved.markedFlash) {
            const allCards = saved.markedFlash.cycle.originalKeys.flatMap(key => byKey.get(key) ? [byKey.get(key)!] : []);
            const cards = saved.markedFlash.cycle.activeKeys.flatMap(key => byKey.get(key) ? [byKey.get(key)!] : []);
            if (cards.length === saved.markedFlash.cycle.activeKeys.length && allCards.length === saved.markedFlash.cycle.originalKeys.length) {
              setMarkedFlashRun({cards, allCards, cycle:saved.markedFlash.cycle, label:saved.markedFlash.label}); setMarkedFlashComplete(saved.markedFlash.complete);
            }
          }
          resetUi(); setLastTransaction(null); setStartGateOpen(true); setCurrent(restored);
          setNotice("Resumed saved study session, including this visit’s review progress."); return;
        }
      }
    }
    const savedToggleChangedSelection = savedTogglePendingRef.current;
    const deselectChangedSelection = deselectSelectionPendingRef.current;
    if (savedToggleChangedSelection) savedTogglePendingRef.current = false;
    if (deselectChangedSelection) deselectSelectionPendingRef.current = false;
    const internalSelectionChange = savedToggleChangedSelection || deselectChangedSelection;
    const retained = retainSelectedCandidate(current, sources);
    const forcedStillVisible = forcedNextRef.current && regularCandidates().some((candidate) => candidateKey(candidate) === forcedNextRef.current);
    if (forcedNextRef.current && !forcedStillVisible) clearForcedNext();
    if (internalSelectionChange && retained) {
      if (selectionMode === "shuffle") shuffleCycleRef.current = reconcileShuffleCycle(
        regularCandidates().map(candidateKey), shuffleCycleRef.current, candidateKey(retained),
      );
      setCurrent(retained);
      return;
    }
    if (markedFlashRun) return;
    resetUi(); if (!internalSelectionChange) setLastTransaction(null); setWarmup(null);
    if (!internalSelectionChange) setStartGateOpen(!visitStartedRef.current || selectionMode !== "shuffle");
    if (retained) {
      if (selectionMode === "shuffle") shuffleCycleRef.current = reconcileShuffleCycle(
        regularCandidates().map(candidateKey), shuffleCycleRef.current, candidateKey(retained),
      );
      recentSourceIdsRef.current = [retained.source.id]; setCurrent(retained); return;
    }
    recentSourceIdsRef.current = [];
    setCurrent(null);
    const selected = chooseNext(persistedCurrentCandidate());
    if (selected) present(selected);
    // Filter changes keep the current card whenever it remains in the new pool.
    // Save/Unsave and answer-side Deselect mutations are internal source updates
    // and must not reopen the Start gate. On initial load, the most recent
    // persisted current-card pointer represents an unanswered/abandoned card and
    // is advanced exactly like Skip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, checkpoint.ready, selectionSignature]);

  useEffect(() => {
    if (!ready || !checkpoint.ready || !current || editingTransaction) return;
    if (!sources.some(source => source.id === current.source.id && source.cards.some(card => card.id === current.card.id))) return;
    checkpoint.save({version:1, signature:selectionSignature, session, visitStartedAt:visitStartedAtRef.current,
      currentKey:candidateKey(current), shuffle:shuffleCycleRef.current, recentSourceIds:recentSourceIdsRef.current,
      recentCandidateKeys:recentCandidateKeysRef.current, forcedNextKey:forcedNextRef.current, warmup,
      markedFlash:markedFlashRun ? {label:markedFlashRun.label, cycle:markedFlashRun.cycle, complete:markedFlashComplete} : null});
  }, [ready, checkpoint.ready, checkpoint.save, current, editingTransaction, selectionSignature, session, sources, warmup, markedFlashRun, markedFlashComplete, forcedNextKey, envelopes, visitStartedAt]);

  useEffect(() => {
    if (!savedTogglePendingRef.current) return;
    const clearPending = window.setTimeout(() => { savedTogglePendingRef.current = false; }, 0);
    return () => window.clearTimeout(clearPending);
  }, [savedCardRefs]);

  const currentState = current ? modeFor(current.source) : null;
  const copy = current ? directionalCopy(current.card, current.source.direction) : null;
  const timer = useResponseTimer(current && currentState ? `${current.source.deck.id}:${current.source.studyKey}:${current.card.id}:${currentState.updatedAt}` : null, Boolean(current && currentState && !revealed && !editingTransaction && !startGateOpen && !markedFlashComplete));

  const states = useMemo(() => {
    const map = new Map<string, StudyModeState>();
    for (const source of sources) {
      const state = envelopes[source.deck.id]?.modes[source.studyKey];
      if (state) map.set(source.id, state);
    }
    return map;
  }, [envelopes, sources]);
  const visibleCandidates = useMemo(() => sources.flatMap((source) => { const state = states.get(source.id); return state ? availableCards(source, state).map((card) => ({ source, card })) : []; }), [sources, states]);
  const selectedCardCount = useMemo(() => new Set(sources.flatMap((source) =>
    source.cards.map((card) => `${source.deck.id}:${card.id}`))).size, [sources]);
  const lockedSelectedCount = Math.max(0, selectedCardCount - visibleCandidates.length);
  const confusableCardCount = useMemo(() =>
    confusableSelectedKeys(confusableIndex, visibleCandidates.map(candidateKey)).size,
  [confusableIndex, visibleCandidates]);
  const sessionProgress = useMemo(() => {
    const items = visibleCandidates.map(({ source, card }) => ({ progress: getCardProgress(states.get(source.id) ?? modeFor(source), card.id) }));
    return selectedPoolVisitProgress(items, visitStartedAtRef.current, selectedCardCount, workspace?.id);
  }, [modeFor, selectedCardCount, states, visibleCandidates, visitStartedAt, workspace?.id]);
  const stats = sessionProgress.stats;
  const priority = useMemo(() => visibleCandidates.map(({ source, card }) => ({ card, progress: getCardProgress(states.get(source.id) ?? modeFor(source), card.id), score: priorityScore(card, states.get(source.id) ?? modeFor(source), { ignoreRecency: true }) })).sort((a, b) => b.score - a.score).slice(0, 10), [modeFor, states, visibleCandidates]);
  const sourceByCard = useMemo(() => new Map(sources.flatMap((source) => source.cards.map((card) => [`${card.deckId}:${card.id}`, source] as const))), [sources]);
  const coverageRemaining = useMemo<SidebarStudyItem[]>(() => visibleCandidates
    .filter((candidate) => candidateKey(candidate) !== (current ? candidateKey(current) : ""))
    .filter(({ source, card }) => !reviewedDuringVisit(states.get(source.id) ?? modeFor(source), card.id, visitStartedAtRef.current, workspace?.id))
    .map((candidate) => ({ key: candidateKey(candidate), label: compactText(candidate.card.front) })), [current, modeFor, states, visibleCandidates, visitStartedAt, workspace?.id]);
  const everWrongCandidates = useMemo(() => visibleCandidates.filter(({ source, card }) =>
    wasMarkedDuringVisit(getCardProgress(states.get(source.id) ?? modeFor(source), card.id), visitStartedAtRef.current, "wrong", workspace?.id)), [visibleCandidates, states, modeFor, visitStartedAt, workspace?.id]);
  const markedHardCandidates = useMemo(() => visibleCandidates.filter(({ source, card }) =>
    wasMarkedDuringVisit(getCardProgress(states.get(source.id) ?? modeFor(source), card.id), visitStartedAtRef.current, "hard", workspace?.id)), [visibleCandidates, states, modeFor, visitStartedAt, workspace?.id]);
  const everWrongCards = useMemo<SidebarStudyItem[]>(() => everWrongCandidates.map((candidate) =>
    ({ key: candidateKey(candidate), label: markedFlashCardLabel(candidate) })), [everWrongCandidates]);
  const markedHardCards = useMemo<SidebarStudyItem[]>(() => markedHardCandidates.map((candidate) =>
    ({ key: candidateKey(candidate), label: markedFlashCardLabel(candidate) })), [markedHardCandidates]);
  const currentSaved = Boolean(current && savedCardRefs?.has(savedCardRef(current.source.deck.id, current.card.id)));
  const currentPendingDeselected = Boolean(current && pendingDeselectKey === candidateKey(current));

  function reveal() {
    if (clickPausedTimerRef.current || !current || revealed || editingTransaction || startGateOpen || markedFlashComplete) return;
    setBacktracking(false); setReviewFront(false);
    const responseTimeMs = timer.capture();
    const suggested = autoReviewDefaults(responseTimeMs, currentState ? getCardProgress(currentState, current.card.id) : undefined);
    setCapturedTimeMs(responseTimeMs); setResult(suggested.result); setDifficulty(suggested.difficulty); setRevealed(true);
  }
  function toggleReviewFace() { if (revealed) setReviewFront((value) => !value); }
  function changeOrder(next: SelectionMode) {
    if (markedFlashRun) return;
    setSelectionMode(next);
    shuffleCycleRef.current = emptyShuffleCycle();
    if (next === "confusables") {
      setNotice("Confusables: reviews selected cards with similar original-language forms or overlapping English meanings. Existing grades and progress are preserved.");
    }
    if (!current) return;
    resetUi(); setStartGateOpen(!visitStartedRef.current || next !== "shuffle");
    const selected = chooseNext(current, next, Boolean(warmup));
    if (selected) present(selected);
  }
  function finishMarkedFlashRun() {
    setMarkedFlashComplete(true);
    setStartGateOpen(true);
    setNotice(`${markedFlashRun?.label ?? "Marked cards"} flash complete. Choose which cards to flash next or return to the main deck.`);
  }
  function advanceMarkedFlash(from: Candidate) {
    if (!markedFlashRun) return false;
    const index = markedFlashRun.cards.findIndex((candidate) => candidateKey(candidate) === candidateKey(from));
    if (index < 0 || index + 1 >= markedFlashRun.cards.length) {
      finishMarkedFlashRun();
      return true;
    }
    const next = markedFlashRun.cards[index + 1];
    present(next);
    setNotice(`${markedFlashRun.label} flash · ${index + 2} of ${markedFlashRun.cards.length}`);
    return true;
  }
  function skip() {
    if (!current || editingTransaction || markedFlashComplete) return;
    const previous = current;
    if (markedFlashRun) {
      resetUi();
      advanceMarkedFlash(previous);
      return;
    }
    const selected = chooseNext(previous, selectionMode, Boolean(warmup));
    if (!selected) return;
    resetUi();
    setNotice(null);
    present(selected);
  }
  function toggleSavedCard() {
    if (!current || !onToggleSavedCard) return;
    savedTogglePendingRef.current = true;
    onToggleSavedCard(current.source.deck.id, current.card.id);
  }
  function deselectCurrentCard() {
    if (!current || !onDeselectCard || !revealed || reviewFront || markedFlashRun) return;
    const key = candidateKey(current);
    setPendingDeselectKey((value) => value === key ? null : key);
  }
  function clearResumeUrl() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("session") && !url.searchParams.has("sessionStartedAt")) return;
    url.searchParams.delete("session"); url.searchParams.delete("sessionStartedAt");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }
  function continueSession(id: string) {
    const previous = sessionCatalog.find((item) => item.id === id && !item.inferred);
    if (!previous) return;
    sessionChoiceInitialized.current = true;
    clearResumeUrl();
    setMarkedFlashRun(null); setMarkedFlashComplete(false); setWarmup(null); setSession({ id: previous.id, startedAt: previous.startedAt || Date.now(), name: previous.builtin ? sessionLabel(previous) : previous.name }); setLastTransaction(null); resetUi(); setStartGateOpen(true);
    setNotice(`Continuing ${sessionLabel(previous)}. Adaptive review still uses your full long-term history.`);
  }
  function startNewSession() {
    sessionChoiceInitialized.current = true;
    clearResumeUrl();
    visitStartedAtRef.current = Date.now(); setVisitStartedAt(visitStartedAtRef.current);
    setMarkedFlashRun(null); setMarkedFlashComplete(false); setWarmup(null); setSession(makeCustomSession()); setLastTransaction(null); resetUi(); setStartGateOpen(true);
    const selected = chooseNext(current, selectionMode, false, regularCandidates());
    if (selected) present(selected);
    setNotice("New session started. Card priorities still use your full long-term history.");
  }
  function resetCurrentVisit() {
    if (!current || editingTransaction || checkpoint.blocked.current) return;
    visitStartedAtRef.current = Math.max(Date.now(), visitStartedAtRef.current + 1);
    setVisitStartedAt(visitStartedAtRef.current);
    visitStartedRef.current = false;
    shuffleCycleRef.current = emptyShuffleCycle();
    recentSourceIdsRef.current = [];
    recentCandidateKeysRef.current = [];
    clearForcedNext();
    setMarkedFlashRun(null);
    setMarkedFlashComplete(false);
    setWarmup(null);
    setLastTransaction(null);
    resetUi();
    setStartGateOpen(true);
    const selected = chooseNext(current, selectionMode, false, regularCandidates());
    if (selected) present(selected);
    setNotice("Page visit reset. Long-term review history is unchanged.");
  }
  function startTiming() {
    if (!ready || !current || markedFlashComplete) return;
    visitStartedRef.current = true;
    setStartGateOpen(false);
  }

  function startWarmup() {
    if (!current || markedFlashRun) return;
    const meta = { ...makeCustomSession(), remaining: WARMUP_CARDS, total: WARMUP_CARDS };
    setWarmup(meta); setLastTransaction(null); resetUi(); startTiming();
    const selected = chooseNext(current, "adaptive", true);
    if (selected) present(selected);
    setNotice("Personalized warm-up started: five high-priority cards before the ranked session.");
  }
  function back() {
    if (!lastTransaction || markedFlashComplete) return;
    const source = sources.find((item) => item.id === lastTransaction.sourceId) ?? markedFlashRun?.cards.find((candidate) => candidate.source.id === lastTransaction.sourceId)?.source ?? lastTransaction.sourceSnapshot;
    if (!source) return;
    const card = source.deck.cards.find((item) => item.id === lastTransaction.cardId);
    if (!card) return;
    const transaction = lastTransaction;
    interruptedShuffleCandidateRef.current = selectionMode === "shuffle" && !markedFlashRun ? current : null;
    if (markedFlashRun) {
      // A Back correction removes the superseded answer from the current flash pass.
      setMarkedFlashRun((run) => run
        ? { ...run, cycle: recordMarkedFlashGrade(run.cycle, candidateKey({ source, card }), null) }
        : null);
    }
    setLastTransaction(null); setEditingTransaction(transaction); setResult(transaction.result); setDifficulty(transaction.difficulty); setCapturedTimeMs(transaction.responseTimeMs); setBacktracking(true); setRevealed(false); setReviewFront(false); setPendingDeselectKey(transaction.deselected ? candidateKey({ source, card }) : null); setCurrent({ source, card });
    saveMode(source, transaction.beforeState, { deleteReviewId: transaction.reviewId });
    requestAnimationFrame(() => requestAnimationFrame(() => setRevealed(true)));
    setNotice("Previous grade undone. Choose the corrected result and save it.");
  }
  function saveNext() {
    if (!current || !result || !difficulty || markedFlashComplete || checkpoint.blocked.current) return;
    const source = current.source, state = modeFor(source), reviewedAt = Date.now(), reviewId = editingTransaction?.reviewId ?? crypto.randomUUID(), responseTimeMs = capturedTimeMs ?? timer.capture();
    const beforeState = editingTransaction?.beforeState ?? structuredClone(state);
    const activityKind: StudyActivityKind = editingTransaction?.activityKind ?? (warmup ? "warmup" : "study");
    const activeMeta = activityKind === "warmup" && warmup ? warmup : session;
    const sessionId = editingTransaction?.sessionId ?? activeMeta.id, sessionStartedAt = editingTransaction?.sessionStartedAt ?? activeMeta.startedAt, sessionName = workspace && activityKind === "study" ? workspace.name : editingTransaction?.sessionName ?? activeMeta.name;
    let next = recordReview(state, current.card, { id: reviewId, result, difficulty, responseTimeMs, reviewedAt, sessionId, sessionStartedAt, sessionName, activityKind });
    next = maybeUnlockNextBatch(next, source.deck.cards, source.deck.staged, reviewedAt);
    const shouldDeselect = Boolean(onDeselectCard && pendingDeselectKey === candidateKey(current));
    const transaction: MixedReviewTransaction = { sourceSnapshot: source, deselected: shouldDeselect, reviewId, cardId: current.card.id, result, difficulty, responseTimeMs, beforeState, sourceId: source.id, deckId: source.deck.id, studyKey: source.studyKey, sessionId, sessionStartedAt, sessionName, activityKind };
    const corrected = Boolean(editingTransaction), unlocked = next.lastUnlock?.at === reviewedAt ? next.lastUnlock : null;
    saveMode(source, next, { review: transaction }); setLastTransaction(transaction);
    if (shouldDeselect && onDeselectCard && !editingTransaction?.deselected) {
      deselectSelectionPendingRef.current = true;
      onDeselectCard(source.deck.id, current.card.id);
    } else if (!shouldDeselect && editingTransaction?.deselected && onRestoreCard) {
      deselectSelectionPendingRef.current = true;
      onRestoreCard(source.deck.id, current.card.id);
    }
    const reviewedCandidate = current;
    const interruptedShuffleCandidate = retainSelectedCandidate(interruptedShuffleCandidateRef.current, sources);
    resetUi();

    if (markedFlashRun) {
      // Count only saved Wrong grades from this particular flash pass.
      // A later correction or Right answer removes the card from its wrong-only subset.
      setMarkedFlashRun((run) => run
        ? { ...run, cycle: recordMarkedFlashGrade(run.cycle, candidateKey(reviewedCandidate), result) }
        : null);
      advanceMarkedFlash(reviewedCandidate);
      return;
    }

    if (warmup && !editingTransaction) {
      if (warmup.remaining <= 1) {
        setWarmup(null); setStartGateOpen(true);
        const selected = chooseNext(current, selectionMode, false); if (selected) present(selected);
        setNotice("Warm-up complete. Your five reviews strengthened long-term memory but are excluded from ranked session scores. Continue the current session when ready.");
        return;
      }
      setWarmup({ ...warmup, remaining: warmup.remaining - 1 });
      const selected = chooseNext(current, "adaptive", true); if (selected) present(selected);
      setNotice(`Warm-up: ${warmup.remaining - 1} card${warmup.remaining - 1 === 1 ? "" : "s"} remaining.`);
      return;
    }

    // Sequential wraps to its first selected card automatically after the last.
    // Neither Sequential nor Shuffle has a round-completion gate.
    if (interruptedShuffleCandidate && candidateKey(interruptedShuffleCandidate) !== candidateKey(current)) {
      // Back corrections resume the already-drawn card instead of consuming another shuffle slot.
      present(interruptedShuffleCandidate);
    } else {
      const selected = chooseNext(current); if (selected && (!shouldDeselect || candidateKey(selected) !== candidateKey(current))) present(selected);
      else if (shouldDeselect) setCurrent(null);
    }
    if (unlocked) setNotice(`New vocabulary cards unlocked: ${unlocked.start}–${unlocked.end}.`);
    else if (corrected) setNotice("Previous grade corrected.");
    else setNotice(null);
  }

  function queueCoverageCard(key: string) {
    const candidate = visibleCandidates.find((item) => candidateKey(item) === key);
    if (!candidate) return;
    forcedNextRef.current = key;
    setForcedNextKey(key);
    setNotice(`${compactText(candidate.card.front)} is queued as the next card.`);
  }

  function startMarkedFlash(label: MarkedFlashRun["label"]) {
    const cards = label === "Ever wrong" ? everWrongCandidates : markedHardCandidates;
    if (!cards.length || markedFlashRun) return;
    clearForcedNext();
    setWarmup(null);
    setMarkedFlashComplete(false);
    setMarkedFlashRun({
      cards: [...cards],
      allCards: [...cards],
      cycle: beginMarkedFlashCycle(cards.map(candidateKey)),
      label,
    });
    setLastTransaction(null);
    resetUi();
    setStartGateOpen(true);
    present(cards[0]);
    setNotice(`${label} flash · 1 of ${cards.length}`);
  }

  function repeatMarkedFlash(scope: "all" | "wrong" = "all") {
    const run = markedFlashRun;
    if (!run) return;
    const cycle = restartMarkedFlashCycle(run.cycle, scope);
    if (!cycle) return; // Never start an empty wrong-only pass.
    const byKey = new Map(run.allCards.map((candidate) => [candidateKey(candidate), candidate]));
    const cards = cycle.activeKeys.map((key) => byKey.get(key)).filter((candidate): candidate is Candidate => Boolean(candidate));
    if (!cards.length) return;
    setMarkedFlashRun({ ...run, cards, cycle });
    setMarkedFlashComplete(false);
    setLastTransaction(null);
    resetUi();
    setStartGateOpen(true);
    present(cards[0]);
    setNotice(`${run.label} flash · 1 of ${cards.length}`);
  }

  function returnToLargerSessions() {
    const pool = regularCandidates();
    shuffleCycleRef.current = emptyShuffleCycle();
    setMarkedFlashRun(null);
    setMarkedFlashComplete(false);
    setLastTransaction(null);
    resetUi();
    setStartGateOpen(!visitStartedRef.current || selectionMode !== "shuffle");
    const selected = chooseNext(current, selectionMode, false, pool);
    if (selected) present(selected);
    setNotice("Returned to the original selected study pool.");
  }

  useEffect(() => {
    function requireRestart() { if (!revealed && !editingTransaction && !markedFlashComplete) setStartGateOpen(true); }
    function visibility() { if (document.visibilityState === "hidden") requireRestart(); }
    window.addEventListener("blur", requireRestart); document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("blur", requireRestart); document.removeEventListener("visibilitychange", visibility); };
  }, [editingTransaction, revealed, markedFlashComplete]);

  useEffect(() => {
    function pauseForPageClick(event: MouseEvent) {
      if (revealed || editingTransaction || startGateOpen || markedFlashComplete) return;
      // Skip and Back are explicit study-navigation controls: let their
      // handlers advance without leaving the NEXT card stuck at Start.
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-study-control="skip"], [data-study-control="back"], [data-study-control="card-order"]')) return;
      if (target?.closest('[data-study-control="audio"]')) return;
      clickPausedTimerRef.current = true;
      setStartGateOpen(true);
      queueMicrotask(() => { clickPausedTimerRef.current = false; });
    }
    document.addEventListener("click", pauseForPageClick, true);
    return () => document.removeEventListener("click", pauseForPageClick, true);
  }, [editingTransaction, revealed, startGateOpen, markedFlashComplete]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!ready || markedFlashComplete) return;
      const target = event.target as HTMLElement | null;
      const typingTarget = Boolean(target?.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='listbox']"));
      const controlsTarget = Boolean(target?.closest(".session-toolbar, .study-start-card"));
      if (event.key === "Enter" && !event.shiftKey && !typingTarget && !controlsTarget && !revealed && !editingTransaction && (!startGateOpen || !current) && lastTransaction) {
        event.preventDefault();
        back();
        return;
      }
      if (!current) return;
      if (onDeselectCard && current && studyDeselectShortcut({ key: event.key, showingAnswer: revealed && !reviewFront, typingTarget, controlsTarget, editing: Boolean(markedFlashRun) })) {
        event.preventDefault();
        deselectCurrentCard();
        return;
      }
      if (!typingTarget && !controlsTarget && event.key.toLowerCase() === "s" && onToggleSavedCard && current) {
        event.preventDefault();
        toggleSavedCard();
        return;
      }
      const shortcut = studyShortcut({ key: event.key, startGateOpen, revealed, result, difficulty, typingTarget, controlsTarget });
      if (!shortcut) return;
      if (shortcut.type === "start") { event.preventDefault(); startTiming(); return; }
      if (shortcut.type === "pause") { event.preventDefault(); setStartGateOpen(true); return; }
      if (shortcut.type === "reveal") { event.preventDefault(); reveal(); return; }
      if (shortcut.type === "flip") { event.preventDefault(); toggleReviewFace(); return; }
      if (shortcut.type === "result") { setResult(shortcut.value); return; }
      if (shortcut.type === "difficulty") { setDifficulty(shortcut.value); return; }
      event.preventDefault(); saveNext();
    }
    window.addEventListener("keydown", keydown); return () => window.removeEventListener("keydown", keydown);
  });

  if (!ready || !checkpoint.ready) return <div className="study-loading panel-surface" role="status"><span className="loading-mark">A</span><p>Preparing study…</p></div>;
  if (!current || !copy) return <div className="study-loading panel-surface" role="status"><span className="loading-mark">A</span><p>No cards match these selections. Open Choose cards and widen the study set.</p>{lastTransaction && <button type="button" className="small-outline-button" onClick={back}>Back <kbd>Enter</kbd></button>}</div>;
  const showingAnswer = revealed && !reviewFront;
  const gated = startGateOpen && !revealed && !editingTransaction && !markedFlashComplete;
  const sessionControlValue = "__current__";
  const selectableSessions = sessionCatalog.filter((item) => item.id !== session.id).sort((a, b) => Number(Boolean(b.builtin)) - Number(Boolean(a.builtin)) || b.lastReviewedAt - a.lastReviewedAt);
  const displayedTimer = timerDigits(capturedTimeMs ?? timer.elapsedMs);
  const timerToggleDisabled = revealed || Boolean(editingTransaction) || !currentState || markedFlashComplete;
  const confusableOther = selectionMode === "confusables" && !markedFlashRun
    ? confusablePartner(confusableIndex, candidateKey(current), visibleCandidates.map(candidateKey)) : null;
  const confusableOtherCard = confusableOther ? visibleCandidates.find((candidate) => candidateKey(candidate) === confusableOther.key) : null;
  const front = <><span className="card-side">Question</span>{renderFront ? renderFront(current.card, copy, current.source) : <span className="study-prompt">{copy.prompt}</span>}</>;
  const backFace = <><span className="card-side">Answer</span>{renderBack ? renderBack(current.card, copy, current.source) : <span className="answer-block"><strong className="study-answer">{copy.answer}</strong>{current.card.notes && <span className="answer-notes">{current.card.notes}</span>}</span>}{confusableOtherCard && <span className="answer-notes" style={{ fontSize: ".82rem" }}>Compare with: {confusableOtherCard.card.front} · {confusableOther?.reason}</span>}</>;
  const frontControls = <>
    <div className="card-overlay-actions">
      <button type="button" className="small-outline-button card-overlay-button" data-study-control="back" disabled={!lastTransaction || markedFlashComplete} onClick={back}><ArrowLeft /> Back <kbd>Enter</kbd></button>
      <button type="button" className="small-outline-button card-overlay-button" data-study-control="skip" disabled={Boolean(editingTransaction) || markedFlashComplete} onClick={skip}>Skip <SkipForward /></button>
    </div>
    {onDeselectCard && <div className="card-overlay-actions">
      <button type="button" className="small-outline-button card-overlay-button deselect-card-button" data-study-control="deselect-card" aria-pressed={currentPendingDeselected} disabled={Boolean(markedFlashRun)} onClick={deselectCurrentCard} title="Mark this card to leave the current Choose cards pool when you advance (D)"><ListMinus aria-hidden="true" /> {currentPendingDeselected ? "Deselected" : "Deselect card"} <kbd>D</kbd></button>
    </div>}
    {onToggleSavedCard && <div className="card-overlay-actions">
      <button type="button" className="small-outline-button card-overlay-button save-card-button" data-study-control="save-card" aria-pressed={currentSaved} onClick={toggleSavedCard} title="Save or unsave this card (S)"><Bookmark aria-hidden="true" /> {currentSaved ? "Saved" : "Save card"} <kbd>S</kbd></button>
    </div>}
  </>;

  return <>
    <div className="study-grid" data-testid="study-session" data-study-key={current.source.studyKey}>
      <section className={`study-panel panel-surface ${gated ? "is-gated" : ""}`} aria-label={`${deck.title} study card`}>
        {gated && <StudyStartGate onStart={startTiming} onWarmup={markedFlashRun ? undefined : startWarmup} />}
        <div className="study-toolbar session-toolbar">
          <div className="toolbar-control-group">
            <div className="toolbar-timer" aria-label={`Front-card response time ${displayedTimer} seconds`}>
              <span className="toolbar-timer-value">{displayedTimer}</span>
              <button type="button" className="toolbar-timer-toggle" data-study-control="timer" onClick={() => { if (startGateOpen) startTiming(); else setStartGateOpen(true); }} disabled={timerToggleDisabled} aria-label={startGateOpen ? "Play timer" : "Pause timer"} title={startGateOpen ? "Play timer" : "Pause timer"}>{startGateOpen ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>
            </div>
            <label className="compact-select-label"><span className="sr-only">Card order</span><select data-study-control="card-order" value={selectionMode} disabled={Boolean(markedFlashRun)} onChange={(event) => changeOrder(event.target.value as SelectionMode)}><option value="adaptive">Adaptive</option><option value="sequential">Sequential</option><option value="shuffle">Shuffle</option><option value="confusables" disabled={confusableCardCount < 2}>Confusables ({confusableCardCount})</option></select></label>
            {selectionMode === "adaptive" ? <label className="compact-select-label"><span className="sr-only">Adaptive repetition strength</span><select value={adaptiveStrength} disabled={Boolean(markedFlashRun)} onChange={(event) => setAdaptiveStrength(Number(event.target.value) as AdaptiveStrength)}><option value={1}>1: Diverse</option><option value={2}>2: Standard</option><option value={3}>3: Concentrated</option></select></label> : <span aria-hidden="true" />}
            {workspace ? <span className="compact-select-label">{workspace.name}</span> : <label className="compact-select-label"><span className="sr-only">Study session</span><select value={sessionControlValue} disabled={Boolean(editingTransaction) || Boolean(markedFlashRun)} onChange={(event) => { const value = event.target.value; if (value === "__new__") startNewSession(); else if (value !== "__current__") continueSession(value); }}><option value="__current__">{markedFlashRun ? `${markedFlashRun.label} flash` : currentSessionName}</option><option value="__new__">Start new custom session</option>{selectableSessions.map((item) => <option key={item.id} value={item.id} disabled={item.inferred}>{sessionLabel(item)}</option>)}</select></label>}
          </div>
        </div>
        {notice && <button className="inline-notice" type="button" onClick={() => setNotice(null)}>{notice}</button>}
        {selectionMode === "confusables" && confusableCardCount < 2 && !markedFlashRun && <p className="initial-completion-note" role="status">No matching vocabulary pairs remain in the selection. Broaden Choose cards or switch modes; regular Adaptive reviews continue in the meantime.</p>}
        <StudyCardFaces revealed={revealed} showingAnswer={showingAnswer} backtracking={backtracking} onReveal={reveal} onFlip={toggleReviewFace} front={front} back={backFace} frontControls={frontControls} />
        <StudyRatingControls revealed={revealed} result={result} difficulty={difficulty} editing={Boolean(editingTransaction)} onReveal={reveal} onResult={setResult} onDifficulty={setDifficulty} onSave={saveNext} />
      </section>
      <StudySidebar openStats={onOpenStats ? () => onOpenStats(session.id) : undefined} coverageLabel={deck.language === "other" ? "Cards left" : undefined} onResetVisit={resetCurrentVisit} resetVisitDisabled={Boolean(editingTransaction) || checkpoint.status === "conflict"} syncStatus={user ? <p className="initial-completion-note" role="status">Session: {checkpoint.status === "synced" ? "synced to account" : checkpoint.status === "saving" ? "saving…" : checkpoint.status === "conflict" ? "changed on another device — reload to resume" : "saved on this device; cloud retry when online"} {checkpoint.status === "conflict" && <button type="button" className="small-outline-button" onClick={() => window.location.reload()}>Resume account session</button>}</p> : null} copy={copy} direction={direction} stats={stats} sessionId={session.id} progressScope="visit" initialProgress={{ reviewed: sessionProgress.initialReviewed, total: sessionProgress.initialTotal, percent: sessionProgress.initialPercent, mastered: sessionProgress.initialMastered, masteryPercent: sessionProgress.initialMasteryPercent }} lockedSelectedCount={lockedSelectedCount} coverageRemaining={coverageRemaining} queuedCoverageKey={forcedNextKey} onQueueCoverage={queueCoverageCard} everWrongCards={everWrongCards} markedHardCards={markedHardCards} onFlashEverWrong={() => startMarkedFlash("Ever wrong")} onFlashMarkedHard={() => startMarkedFlash("Marked hard")} activeFlash={markedFlashRun?.label ?? null} priority={priority} priorityPrompt={priorityPrompt} cardCopy={(card) => { const source = sourceByCard.get(`${card.deckId}:${card.id}`); return directionalCopy(card, source?.direction ?? direction); }} />
    </div>
    {markedFlashComplete && markedFlashRun && <div className="wrong-bank-modal-backdrop" role="presentation">
      <section className="wrong-bank-modal" role="dialog" aria-modal="true" aria-labelledby="wrong-bank-complete-title">
        <p className="eyebrow">{markedFlashRun.label}</p>
        <h2 id="wrong-bank-complete-title">Flash session complete</h2>
        <p>You worked through all {markedFlashRun.cards.length} card{markedFlashRun.cards.length === 1 ? "" : "s"} in this {markedFlashRun.label} run. {markedFlashRun.label === "Ever wrong" ? `${markedFlashRun.cycle.wrongKeys.length} graded Wrong during this pass. You can repeat the original Ever wrong set, focus only on these new mistakes, or return to the main deck.` : "Repeat this set or return to the main deck."}</p>
        <div className="wrong-bank-modal-actions">
          {markedFlashRun.label === "Ever wrong" ? <>
            <button type="button" className="primary-button" onClick={() => repeatMarkedFlash("all")}>Reflash all ({markedFlashRun.allCards.length})</button>
            <button type="button" className="small-outline-button" disabled={markedFlashRun.cycle.wrongKeys.length === 0} onClick={() => repeatMarkedFlash("wrong")}>Reflash wrong again ({markedFlashRun.cycle.wrongKeys.length})</button>
            <button type="button" className="small-outline-button" onClick={returnToLargerSessions}>Return to main deck</button>
          </> : <>
            <button type="button" className="primary-button" onClick={() => repeatMarkedFlash("all")}>Do it again</button>
            <button type="button" className="small-outline-button" onClick={returnToLargerSessions}>Return to larger sessions</button>
          </>}
        </div>
      </section>
    </div>}
  </>;
}
