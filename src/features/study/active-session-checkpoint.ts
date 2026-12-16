import type { StudyLanguage } from "./synced-study-settings";
import { useEffect, useCallback, useRef, useState } from "react";
import type { Json } from "../../lib/database.types";
import type { MarkedFlashCycle } from "./marked-flash-cycle";
import type { ShuffleCycleState } from "./shuffle-cycle";
import { canonicalSettingsJson } from "./synced-study-settings";
type Language = StudyLanguage;
type Meta = { id: string; startedAt: number; name?: string };
export type Checkpoint = {
  version: 1; signature: string; session: Meta; visitStartedAt: number; currentKey: string;
  shuffle: ShuffleCycleState; recentSourceIds: string[]; recentCandidateKeys: string[];
  forcedNextKey: string | null; warmup: (Meta & { remaining: number; total: number }) | null;
  markedFlash: { label: "Ever wrong" | "Marked hard"; cycle: MarkedFlashCycle; complete: boolean } | null;
};
type Cloud = { revision: string; checkpoint: Checkpoint };
type Local = Cloud & { baseRevision: string | null; dirty: boolean };
type Status = "loading" | "local" | "saving" | "synced" | "offline" | "conflict";
const keyFor = (language: Language, user: string | null, scope?: string) => "greeklatinstudy:active-session:v1:" + (user ?? "guest") + ":" + language + (scope ? ":" + scope : "");
const deckKey = (language: Language, scope?: string) => "account-active-session:" + language + (scope ? ":" + scope : "");
const obj = (v: unknown): v is Record<string, unknown> => Boolean(v && typeof v === "object" && !Array.isArray(v));
const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === "string");
const meta = (v: unknown): v is Meta => obj(v) && typeof v.id === "string" && typeof v.startedAt === "number" && Number.isFinite(v.startedAt) && v.startedAt > 0 && (v.name === undefined || typeof v.name === "string");
export function parseCheckpoint(v: unknown): Checkpoint | null {
  if (!obj(v) || v.version !== 1 || typeof v.signature !== "string" || !meta(v.session) || typeof v.visitStartedAt !== "number" || !Number.isFinite(v.visitStartedAt) || v.visitStartedAt <= 0 || typeof v.currentKey !== "string" || !obj(v.shuffle) || typeof v.shuffle.signature !== "string" || !strs(v.shuffle.remaining) || !strs(v.shuffle.lastOrder) || !strs(v.recentSourceIds) || !strs(v.recentCandidateKeys) || (v.forcedNextKey !== null && typeof v.forcedNextKey !== "string")) return null;
  if (v.warmup !== null) {
    const w = v.warmup;
    if (!obj(w) || typeof w.remaining !== "number" || typeof w.total !== "number" || !meta(w)) return null;
  }
  if (v.markedFlash !== null) {
    const f = v.markedFlash;
    if (!obj(f) || (f.label !== "Ever wrong" && f.label !== "Marked hard") || typeof f.complete !== "boolean" || !obj(f.cycle) || !strs(f.cycle.originalKeys) || !strs(f.cycle.activeKeys) || !strs(f.cycle.wrongKeys)) return null;
    const c = f.cycle as MarkedFlashCycle;
    if (!c.activeKeys.every(k => c.originalKeys.includes(k)) || !c.wrongKeys.every(k => c.activeKeys.includes(k))) return null;
  }
  return v as Checkpoint;
}
function parseCloud(v: unknown): Cloud | null {
  if (!obj(v) || typeof v.revision !== "string") return null;
  const checkpoint = parseCheckpoint(v.checkpoint);
  return checkpoint ? { revision: v.revision, checkpoint } : null;
}
function loadLocal(key: string): Local | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    const c = parseCloud(v);
    return c && obj(v) && (v.baseRevision === null || typeof v.baseRevision === "string") && typeof v.dirty === "boolean" ? { ...c, baseRevision: v.baseRevision, dirty: v.dirty } : null;
  } catch { return null; }
}
function store(key: string, value: Local) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Cloud can still persist. */ } }
export function checkpointDecision(local: Local | null, cloud: Cloud | null) {
  if (!local) return cloud ? "cloud" : "empty";
  if (!local.dirty) return cloud ? "cloud" : "local";
  if (cloud?.revision === local.revision) return "cloud";
  return (cloud?.revision ?? null) === local.baseRevision ? "local" : "conflict";
}
async function readCloud(language: Language, userId: string, scope?: string) {
  const { supabase } = await import("../../lib/supabase");
  if (!supabase) throw Error("Cloud unavailable");
  const { data, error } = await supabase.from("user_deck_states").select("state").eq("user_id", userId).eq("deck_id", deckKey(language, scope)).maybeSingle();
  if (error) throw error;
  const cloud = parseCloud(data?.state);
  if (data && !cloud) throw Error("Unrecognized checkpoint");
  return cloud;
}
async function compareAndSave(language: Language, userId: string, value: Cloud, base: string | null, scope?: string) {
  const { supabase } = await import("../../lib/supabase");
  if (!supabase) throw Error("Cloud unavailable");
  const state = value as unknown as Json, updated_at = new Date().toISOString();
  if (base === null) {
    const { error } = await supabase.from("user_deck_states").insert({ user_id: userId, deck_id: deckKey(language, scope), state, updated_at });
    if (error?.code === "23505") return false;
    if (error) throw error;
    return true;
  }
  const { data, error } = await supabase.from("user_deck_states").update({ state, updated_at }).eq("user_id", userId).eq("deck_id", deckKey(language, scope)).eq("state->>revision", base).select("deck_id").maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
// The existing authenticated RLS table is reused, but checkpoints have their own keys,
// independent of historical reviews and account selection settings.
export function useActiveStudyCheckpoint(language: Language, userId: string | null, beforeUpload: () => Promise<void>, scope?: string) {
  const key = keyFor(language, userId, scope);
  const [loaded, setLoaded] = useState<{ key: string; checkpoint: Checkpoint | null } | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const entry = useRef<Local | null>(null), blocked = useRef(false), writing = useRef(false), generation = useRef(0);
  const before = useRef(beforeUpload);
  before.current = beforeUpload;
  const flush = useCallback(async () => {
    if (!userId || blocked.current || writing.current || !entry.current?.dirty) return;
    const run = generation.current;
    writing.current = true; setStatus("saving");
    try {
      while (run === generation.current && !blocked.current && entry.current?.dirty) {
        const pending: Local = entry.current;
        const remote = await readCloud(language, userId, scope);
        if (run !== generation.current) return;
        if (remote?.revision !== pending.revision) {
          if ((remote?.revision ?? null) !== pending.baseRevision) { blocked.current = true; setStatus("conflict"); return; }
          await before.current();
          if (run !== generation.current) return;
          if (!await compareAndSave(language, userId, { revision: pending.revision, checkpoint: pending.checkpoint }, pending.baseRevision, scope)) { if (run === generation.current) { blocked.current = true; setStatus("conflict"); } return; }
        }
        if (run !== generation.current) return;
        const latest: Local = entry.current ?? pending;
        entry.current = { ...latest, baseRevision: pending.revision, dirty: latest.revision !== pending.revision };
        store(key, entry.current);
      }
      if (run === generation.current) setStatus("synced");
    } catch { if (run === generation.current) setStatus("offline"); }
    finally { if (run === generation.current) writing.current = false; }
  }, [key, language, userId, scope]);
  useEffect(() => {
    const run = ++generation.current;
    const local = loadLocal(key);
    entry.current = local; blocked.current = false; writing.current = false;
    setLoaded(null); setStatus("loading");
    if (!userId) { setLoaded({key, checkpoint: local?.checkpoint ?? null}); setStatus("local"); return; }
    void readCloud(language, userId, scope).then(cloud => {
      if (run !== generation.current) return;
      const decision = checkpointDecision(local, cloud);
      if (decision === "conflict" && local) {
        store(key + ":conflict-backup", local);
        if (!cloud) { blocked.current = true; setLoaded({key, checkpoint:local.checkpoint}); setStatus("conflict"); return; }
      }
      if (cloud && (decision === "cloud" || decision === "conflict")) {
        entry.current = {...cloud, baseRevision:cloud.revision, dirty:false}; store(key, entry.current);
      }
      setLoaded({key, checkpoint:entry.current?.checkpoint ?? null});
      setStatus(decision === "conflict" ? "conflict" : entry.current?.dirty ? "offline" : "synced");
      if (decision === "conflict") blocked.current = true;
    }).catch(() => { if (run === generation.current) { setLoaded({key, checkpoint:local?.checkpoint ?? null}); setStatus("offline"); } });
    return () => { generation.current += 1; };
  }, [key, language, userId, scope]);
  const save = useCallback((checkpoint: Checkpoint) => {
    if (loaded?.key !== key || blocked.current) return;
    if (canonicalSettingsJson(entry.current?.checkpoint) !== canonicalSettingsJson(checkpoint)) {
      entry.current = {checkpoint, revision:crypto.randomUUID(), baseRevision:entry.current?.baseRevision ?? null, dirty:Boolean(userId)};
      store(key, entry.current);
    }
    if (userId) void flush();
  }, [loaded, key, userId, flush]);
  useEffect(() => {
    if (!userId || loaded?.key !== key) return;
    const refresh = () => {
      if (blocked.current || writing.current) return;
      if (entry.current?.dirty) { void flush(); return; }
      const run = generation.current;
      void readCloud(language, userId, scope).then(cloud => {
        if (run !== generation.current || writing.current || entry.current?.dirty) return;
        if ((cloud?.revision ?? null) !== (entry.current?.baseRevision ?? null)) { blocked.current = true; setStatus("conflict"); }
        else setStatus("synced");
      }).catch(() => { if (run === generation.current) setStatus("offline"); });
    };
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("online", refresh); window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", visible); };
  }, [flush, key, language, loaded, userId, scope]);
  return { ready: loaded?.key === key, initial: loaded?.key === key ? loaded.checkpoint : null, save, status, blocked };
}
