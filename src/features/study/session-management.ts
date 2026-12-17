import { PHILOSOPHY_DECK_ID, LITERATURE_DECK_ID } from "../philosophy/philosophy-cards";
import { builtinSessionDeckIds, builtinSourceLabel } from "./builtin-study-catalog";
import type { DeckProgressEnvelope, ReviewRecord } from "./types";

export type StudySessionLanguage = "Greek" | "Latin" | "Philosophy" | "Russian Literature";

export type ManagedSession = {
  id: string;
  language: StudySessionLanguage;
  sources: string[];
  startedAt: number;
  lastReviewedAt: number;
  reviews: number;
  name?: string;
  inferred?: boolean;
  reviewIds?: string[];
  builtin?: boolean;
};

export type SessionMutation = {
  envelope: DeckProgressEnvelope;
  changed: boolean;
  reviewIds: string[];
};

type SessionReview = {
  language: StudySessionLanguage;
  source: string;
  review: ReviewRecord;
};

export type BuiltinSessionKind = "learner" | "reviewer";
const STUDY_SESSION_LANGUAGES = ["Greek", "Latin", "Philosophy", "Russian Literature"] as const;
const BUILTIN_SESSION_KINDS = ["learner", "reviewer"] as const;

export function builtinSessionId(language: StudySessionLanguage, kind: BuiltinSessionKind) {
  return `builtin-${language.toLowerCase().replaceAll(" ", "-")}-${kind}`;
}

export function builtinSessionNameFromId(id: string) {
  if (STUDY_SESSION_LANGUAGES.some(language => id === builtinSessionId(language, "learner"))) return "Learner";
  if (STUDY_SESSION_LANGUAGES.some(language => id === builtinSessionId(language, "reviewer"))) return "Reviewer";
  return null;
}

export function isBuiltinSessionId(id: string) { return builtinSessionNameFromId(id) !== null; }

export function builtinManagedSessions(language: StudySessionLanguage): ManagedSession[] {
  return BUILTIN_SESSION_KINDS.map((kind) => ({
    id: builtinSessionId(language, kind),
    language,
    sources: [],
    startedAt: 0,
    lastReviewedAt: 0,
    reviews: 0,
    name: kind === "learner" ? "Learner" : "Reviewer",
    builtin: true,
  }));
}

export function sessionDeckIdsForLanguage(language: StudySessionLanguage) {
  return language === "Philosophy" ? [PHILOSOPHY_DECK_ID] : language === "Russian Literature" ? [LITERATURE_DECK_ID] : builtinSessionDeckIds(language);
}

export function deckLanguage(deckId: string): StudySessionLanguage {
  if (deckId === LITERATURE_DECK_ID) return "Russian Literature";
  if (deckId === PHILOSOPHY_DECK_ID) return "Philosophy";
  return deckId.startsWith("greek-") || deckId.startsWith("alpha-omega-") ? "Greek" : "Latin";
}

function sourceLabel(deckId: string, studyKey: string) { return (deckId === PHILOSOPHY_DECK_ID || deckId === LITERATURE_DECK_ID) ? (studyKey === "reverse" ? "Answer → Question" : "Question → Answer") : builtinSourceLabel(deckId, studyKey); }

export function sessionCustomNameFromReviews(reviews: Array<Pick<ReviewRecord, "sessionName" | "reviewedAt">>) {
  let latest: { name: string; reviewedAt: number } | null = null;
  for (const review of reviews) {
    const name = review.sessionName?.trim();
    if (!name) continue;
    if (!latest || review.reviewedAt >= latest.reviewedAt) latest = { name, reviewedAt: review.reviewedAt };
  }
  return latest?.name;
}

function summarizeChronologicalSession(id: string, language: StudySessionLanguage, entries: SessionReview[], inferred: boolean): ManagedSession {
  const sources: string[] = [];
  const reviewIds: string[] = [];
  let startedAt = Number.POSITIVE_INFINITY;
  let lastReviewedAt = 0;
  let latestName: { name: string; reviewedAt: number } | null = null;

  for (const entry of entries) {
    if (!sources.includes(entry.source)) sources.push(entry.source);
    const review = entry.review;
    reviewIds.push(review.id);
    startedAt = Math.min(startedAt, review.sessionStartedAt ?? review.reviewedAt);
    lastReviewedAt = Math.max(lastReviewedAt, review.reviewedAt);
    const name = review.sessionName?.trim();
    if (name && (!latestName || review.reviewedAt >= latestName.reviewedAt)) latestName = { name, reviewedAt: review.reviewedAt };
  }

  return {
    id,
    language,
    sources,
    startedAt,
    lastReviewedAt,
    reviews: entries.length,
    name: builtinSessionNameFromId(id) ?? latestName?.name,
    inferred,
    reviewIds,
    builtin: isBuiltinSessionId(id),
  };
}

export function collectManagedSessions(envelopes: Record<string, DeckProgressEnvelope | null>) {
  const reviewsByLanguage: Record<StudySessionLanguage, SessionReview[]> = { Greek: [], Latin: [], Philosophy: [], "Russian Literature": [] };
  for (const [deckId, envelope] of Object.entries(envelopes)) {
    if (!envelope) continue;
    const language = deckLanguage(deckId);
    const target = reviewsByLanguage[language];
    for (const [studyKey, mode] of Object.entries(envelope.modes)) {
      const source = sourceLabel(deckId, studyKey);
      for (const progress of Object.values(mode.cards)) {
        for (const review of progress.history) {
          if (review.activityKind === "warmup" || review.statsExcluded) continue;
          target.push({ language, source, review });
        }
      }
    }
  }

  const sessions: ManagedSession[] = [];
  for (const language of STUDY_SESSION_LANGUAGES) {
    const languageReviews = reviewsByLanguage[language].sort((a, b) => a.review.reviewedAt - b.review.reviewedAt);
    const explicit = new Map<string, SessionReview[]>();
    const legacy: SessionReview[] = [];
    for (const entry of languageReviews) {
      const sessionId = entry.review.sessionId;
      if (!sessionId) {
        legacy.push(entry);
        continue;
      }
      const entries = explicit.get(sessionId);
      if (entries) entries.push(entry);
      else explicit.set(sessionId, [entry]);
    }

    for (const [id, entries] of explicit) sessions.push(summarizeChronologicalSession(id, language, entries, false));

    let inferredIndex = 0;
    let bucket: SessionReview[] = [];
    const closeBucket = () => {
      if (!bucket.length) return;
      sessions.push(summarizeChronologicalSession(`legacy-${language}-${inferredIndex++}`, language, bucket, true));
      bucket = [];
    };
    for (const entry of legacy) {
      const previous = bucket.at(-1)?.review;
      if (previous && entry.review.reviewedAt - previous.reviewedAt > 30 * 60_000) closeBucket();
      bucket.push(entry);
    }
    closeBucket();
  }

  return sessions.sort((a, b) => b.startedAt - a.startedAt || b.lastReviewedAt - a.lastReviewedAt);
}

function builtinAliasKind(session: ManagedSession): BuiltinSessionKind | null {
  if (session.inferred) return null;
  const name = session.name?.trim().toLowerCase();
  if (name === "learner") return "learner";
  if (name === "reviewer") return "reviewer";
  return null;
}

function mergeManagedSessionSummaries(current: ManagedSession, incoming: ManagedSession): ManagedSession {
  const starts = [current.startedAt, incoming.startedAt].filter((value) => value > 0);
  return {
    ...current,
    sources: [...new Set([...current.sources, ...incoming.sources])],
    startedAt: starts.length ? Math.min(...starts) : 0,
    lastReviewedAt: Math.max(current.lastReviewedAt, incoming.lastReviewedAt),
    reviews: current.reviews + incoming.reviews,
    reviewIds: [...new Set([...(current.reviewIds ?? []), ...(incoming.reviewIds ?? [])])],
    name: current.name ?? incoming.name,
    inferred: Boolean(current.inferred && incoming.inferred),
    builtin: Boolean(current.builtin || incoming.builtin),
  };
}

export function managedSessionsForLanguage(envelopes: Record<string, DeckProgressEnvelope | null>, language: StudySessionLanguage) {
  const existing = collectManagedSessions(envelopes).filter((session) => session.language === language);
  const byId = new Map<string, ManagedSession>();

  for (const session of existing) {
    const aliasKind = builtinAliasKind(session);
    const canonicalId = aliasKind ? builtinSessionId(language, aliasKind) : session.id;
    const canonicalName = aliasKind ? (aliasKind === "learner" ? "Learner" : "Reviewer") : session.name;
    const canonical: ManagedSession = { ...session, id: canonicalId, name: canonicalName, builtin: aliasKind ? true : session.builtin };
    const current = byId.get(canonicalId);
    byId.set(canonicalId, current ? mergeManagedSessionSummaries(current, canonical) : canonical);
  }

  for (const builtin of builtinManagedSessions(language)) {
    const current = byId.get(builtin.id);
    byId.set(builtin.id, current ? { ...current, name: builtin.name, builtin: true } : builtin);
  }
  return [...byId.values()].sort((a, b) => Number(Boolean(b.builtin)) - Number(Boolean(a.builtin)) || b.lastReviewedAt - a.lastReviewedAt || b.startedAt - a.startedAt);
}

export function automaticManagedSessionName(session: ManagedSession, formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })) {
  const focus = session.sources.length === 1 ? session.sources[0] : session.sources.length === 2 ? session.sources.join(" + ") : "Mixed study";
  return `${session.language} · ${focus} · ${formatter.format(session.startedAt)}`;
}

export function displayManagedSessionName(session: ManagedSession) {
  return builtinSessionNameFromId(session.id) ?? (session.name?.trim() || automaticManagedSessionName(session));
}

function mutateReviewsInEnvelope(
  envelope: DeckProgressEnvelope,
  matches: (review: ReviewRecord) => boolean,
  mutate: (review: ReviewRecord) => ReviewRecord,
  now: number,
): SessionMutation {
  const next = structuredClone(envelope);
  let changed = false;
  const reviewIds: string[] = [];

  for (const mode of Object.values(next.modes)) {
    let modeChanged = false;
    for (const progress of Object.values(mode.cards)) {
      progress.history = progress.history.map((review) => {
        if (!matches(review)) return review;
        changed = true;
        modeChanged = true;
        reviewIds.push(review.id);
        return mutate(review);
      });
    }
    if (modeChanged) mode.updatedAt = Math.max(mode.updatedAt, now);
  }

  if (changed) next.updatedAt = Math.max(next.updatedAt, now);
  return { envelope: next, changed, reviewIds: [...new Set(reviewIds)] };
}

function excludeSessionReviewsInEnvelope(
  envelope: DeckProgressEnvelope,
  matches: (review: ReviewRecord) => boolean,
  now: number,
): SessionMutation {
  const mutation = mutateReviewsInEnvelope(
    envelope,
    matches,
    (review) => {
      const { sessionId: _sessionId, sessionStartedAt: _sessionStartedAt, sessionName: _sessionName, ...learningReview } = review;
      return { ...learningReview, statsExcluded: true };
    },
    now,
  );
  if (!mutation.changed) return mutation;
  const sessionDeletedReviewIds = [...new Set([...(mutation.envelope.sessionDeletedReviewIds ?? []), ...mutation.reviewIds])];
  return { ...mutation, envelope: { ...mutation.envelope, sessionDeletedReviewIds } };
}

export function renameSessionInEnvelope(envelope: DeckProgressEnvelope, sessionId: string, name: string, now = Date.now()): SessionMutation {
  if (isBuiltinSessionId(sessionId)) return { envelope, changed: false, reviewIds: [] };
  return mutateReviewsInEnvelope(
    envelope,
    (review) => review.sessionId === sessionId && review.activityKind !== "warmup",
    (review) => ({ ...review, sessionName: name }),
    now,
  );
}

export function renameReviewsInEnvelope(envelope: DeckProgressEnvelope, reviewIds: readonly string[], name: string, now = Date.now()): SessionMutation {
  const ids = new Set(reviewIds);
  return mutateReviewsInEnvelope(
    envelope,
    (review) => ids.has(review.id) && review.activityKind !== "warmup" && !review.statsExcluded,
    (review) => ({ ...review, sessionName: name }),
    now,
  );
}

export function deleteSessionFromEnvelope(envelope: DeckProgressEnvelope, sessionId: string, now = Date.now()): SessionMutation {
  if (isBuiltinSessionId(sessionId)) return { envelope, changed: false, reviewIds: [] };
  const mutation = excludeSessionReviewsInEnvelope(
    envelope,
    (review) => review.sessionId === sessionId && review.activityKind !== "warmup",
    now,
  );
  if (!mutation.changed) return mutation;
  const deletedSessionIds = [...new Set([...(mutation.envelope.deletedSessionIds ?? []), sessionId])];
  return { ...mutation, envelope: { ...mutation.envelope, deletedSessionIds } };
}

export function deleteReviewsFromEnvelope(envelope: DeckProgressEnvelope, reviewIds: readonly string[], now = Date.now()): SessionMutation {
  const ids = new Set(reviewIds);
  return excludeSessionReviewsInEnvelope(
    envelope,
    (review) => ids.has(review.id) && review.activityKind !== "warmup" && !review.statsExcluded,
    now,
  );
}

// Backward-compatible export used by Stats. Deleting a session now removes its
// session/Stats identity while preserving the underlying review evidence used by
// mastery, scheduling, response-time memory, and adaptive learning.
export const deleteReviewsFromStatsInEnvelope = deleteReviewsFromEnvelope;
