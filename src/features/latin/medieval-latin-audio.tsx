import { LoaderCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/auth-context";
import { studyAudioShortcutAllowed } from "../study/study-shortcuts";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "../../lib/supabase-config";

type LatinRecording = string[][];
type Clip = { path: string; pauseAfter: number };
type Playback = { clips: Clip[]; next: number; current: HTMLAudioElement | null; timer?: number; paused: boolean };
const checkAge = 2 * 60 * 1000;
const recordingCache = new Map<string, { promise: Promise<LatinRecording | null>; checkedAt: number }>();
const recordingReadyEvent = "latin-recording-ready";
const formGap = 110;
const columnGap = 350;

function validRecording(value: unknown): value is LatinRecording {
  return Array.isArray(value) && value.length > 0 && value.length <= 8 && value.every(group =>
    Array.isArray(group) && group.length > 0 && group.length <= 36 && group.every(path =>
      typeof path === "string" && path.length <= 350 && /^[-\p{L}\p{N}_|./]+\.mp3$/u.test(path) &&
      path.split("/").every(segment => segment !== "." && segment !== ".." && segment !== ""),
    ),
  );
}

function audioUrl(path: string) {
  return `${supabaseUrl}/storage/v1/object/public/course-audio/${path.split("/").map(encodeURIComponent).join("/")}`;
}
function preload(path: string) {
  const audio = new Audio(audioUrl(path));
  audio.preload = "auto";
  return audio;
}
async function metadata(table: string, column: string, id: string, select: string) {
  const url = new URL(`${supabaseUrl}/rest/v1/${table}`);
  url.searchParams.set(column, `eq.${id}`);
  url.searchParams.set("select", select);
  url.searchParams.set("limit", "1");
  const response = await fetch(url, {
    headers: { apikey: supabaseAnonKey!, Accept: "application/json" },
    signal: AbortSignal.timeout(7000),
  });
  return response.ok ? (await response.json() as Array<Record<string, unknown>>)[0] : undefined;
}
async function fetchCachedRecording(id: string): Promise<LatinRecording | null> {
  if (!isSupabaseConfigured) return null;
  const [prior, manifest] = await Promise.all([
    metadata("course_audio_assets", "id", id, "storage_path").catch(() => undefined),
    metadata("latin_audio_manifests", "asset_id", id, "groups").catch(() => undefined),
  ]);
  const legacy = [[prior?.storage_path]];
  return validRecording(legacy) ? legacy : validRecording(manifest?.groups) ? manifest.groups : null;
}
function loadRecording(id: string) {
  const cached = recordingCache.get(id);
  if (cached && Date.now() - cached.checkedAt < checkAge) return cached.promise;
  const promise = fetchCachedRecording(id);
  recordingCache.set(id, { promise, checkedAt: Date.now() });
  return promise;
}
async function requestRecording(id: string, accessToken: string) {
  const response = await fetch(`${supabaseUrl}/functions/v1/latin-audio`, {
    method: "POST",
    headers: { apikey: supabaseAnonKey!, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ assetId: id }),
  });
  const data = await response.json().catch(() => ({})) as { error?: string; groups?: unknown };
  if (!response.ok || !validRecording(data.groups)) {
    throw new Error(typeof data.error === "string" ? data.error : "Couldn’t prepare the Medieval Latin recording.");
  }
  recordingCache.set(id, { promise: Promise.resolve(data.groups), checkedAt: Date.now() });
  window.dispatchEvent(new CustomEvent(recordingReadyEvent, { detail: { id, groups: data.groups } }));
  return data.groups;
}
function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='listbox']"));
}

/** Only an explicit Play/A can synthesize, and only the signed-in owner can request it. */
export function MedievalLatinAudio({ assetId, label }: { assetId: string; label: string }) {
  const { session, isAdmin, loading } = useAuth();
  const canGenerate = Boolean(isSupabaseConfigured && isAdmin && session?.access_token);
  const [recording, setRecording] = useState<LatinRecording | null | undefined>(undefined);
  const [generating, setGenerating] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const controlRef = useRef<HTMLDivElement | null>(null);
  const playback = useRef<Playback | null>(null);
  const prepared = useRef<{ path: string; audio: HTMLAudioElement } | null>(null);
  const pending = useRef<object | null>(null);

  function visible() {
    return Boolean(controlRef.current && controlRef.current.closest(".flashcard-face")?.getAttribute("aria-hidden") !== "true");
  }
  function clearPlayback() {
    const current = playback.current;
    playback.current = null;
    if (!current) return;
    if (current.timer !== undefined) window.clearTimeout(current.timer);
    if (current.current) {
      current.current.onended = null;
      current.current.onerror = null;
      current.current.pause();
    }
  }
  function playCurrent(queue: Playback) {
    if (playback.current !== queue || !visible()) return;
    if (!queue.current) {
      const clip = queue.clips[queue.next];
      if (!clip) { clearPlayback(); setPlaying(false); return; }
      const ready = prepared.current;
      const audio = ready?.path === clip.path ? ready.audio : preload(clip.path);
      if (ready?.path === clip.path) prepared.current = null;
      queue.current = audio;
      audio.onended = () => {
        if (playback.current !== queue) return;
        queue.current = null;
        queue.next++;
        if (queue.next >= queue.clips.length) { clearPlayback(); setPlaying(false); return; }
        if (!queue.paused) {
          queue.timer = window.setTimeout(() => {
            queue.timer = undefined;
            playCurrent(queue);
          }, clip.pauseAfter);
        }
      };
      audio.onerror = () => {
        if (playback.current !== queue) return;
        clearPlayback();
        setPlaying(false);
        setNotice("The recording couldn’t play. Press A to try again.");
      };
    }
    void queue.current.play().catch(() => {
      if (playback.current !== queue || queue.paused) return;
      queue.paused = true;
      setPlaying(false);
      setNotice("Recording ready. Press A again to play.");
    });
  }
  function start(groups: LatinRecording) {
    clearPlayback();
    const clips = groups.flatMap(group => group.map((path, i) => ({
      path, pauseAfter: i === group.length - 1 ? columnGap : formGap,
    })));
    const queue = { clips, next: 0, current: null, paused: false };
    playback.current = queue;
    setPlaying(true);
    playCurrent(queue);
  }
  function toggle() {
    if (!visible() || pending.current || recording === undefined) return;
    setNotice("");
    if (recording) {
      const queue = playback.current;
      if (!queue) { start(recording); return; }
      queue.paused = !queue.paused;
      setPlaying(!queue.paused);
      if (queue.paused) {
        if (queue.timer !== undefined) window.clearTimeout(queue.timer);
        queue.timer = undefined;
        queue.current?.pause();
      } else {
        playCurrent(queue);
      }
      return;
    }
    if (!canGenerate || !session?.access_token) return;
    const request = {};
    pending.current = request;
    setGenerating(true);
    // Another tab may have just prepared the clip; the server checks its cache before charging.
    void requestRecording(assetId, session.access_token).then((groups) => {
      if (pending.current !== request) return;
      setRecording(groups);
      if (visible()) start(groups);
    }).catch((error: unknown) => {
      if (pending.current === request) setNotice(error instanceof Error ? error.message : "Latin audio is unavailable.");
    }).finally(() => {
      if (pending.current !== request) return;
      pending.current = null;
      setGenerating(false);
    });
  }

  useEffect(() => {
    let active = true;
    clearPlayback();
    pending.current = null;
    prepared.current = null;
    setRecording(undefined);
    setGenerating(false);
    setPlaying(false);
    setNotice("");
    void loadRecording(assetId).then(groups => {
      if (!active) return;
      setRecording(groups);
      if (groups?.[0]?.[0]) prepared.current = { path: groups[0][0], audio: preload(groups[0][0]) };
    });
    const onReady = (event: Event) => {
      const ready = (event as CustomEvent<{ id: string; groups: LatinRecording }>).detail;
      if (ready.id === assetId) setRecording(ready.groups);
    };
    window.addEventListener(recordingReadyEvent, onReady);
    const face = controlRef.current?.closest(".flashcard-face");
    const observer = face && new MutationObserver(() => {
      if (face.getAttribute("aria-hidden") !== "true") return;
      clearPlayback();
      setPlaying(false);
    });
    if (face && observer) observer.observe(face, { attributes: true, attributeFilter: ["aria-hidden"] });
    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener(recordingReadyEvent, onReady);
      pending.current = null;
      clearPlayback();
      prepared.current = null;
    };
  }, [assetId]);

  const available = recording !== undefined && (Boolean(recording) || canGenerate);
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "a" || event.repeat || event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const control = controlRef.current;
      const face = control?.closest(".flashcard-face");
      const revealed = face?.closest(".flashcard-scene")?.getAttribute("data-answer-revealed") === "true";
      if (!control || !available ||
          !studyAudioShortcutAllowed({ faceHidden: face?.getAttribute("aria-hidden") === "true", revealed })) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggle();
    }
    window.addEventListener("keydown", keydown, true);
    return () => window.removeEventListener("keydown", keydown, true);
  });

  const preventReservedStudyKeys = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === " " || event.key === "Enter") event.preventDefault();
  };
  const action = generating ? "Recording…" : playing ? "Pause" : recording ? "Play" : "Record & play";
  const status = notice || (recording === undefined || loading
    ? "Checking for a Medieval Latin recording…"
    : !recording && !canGenerate
      ? session ? "No cached Medieval Latin recording for this card yet." : "No recording yet. Sign in as the site owner to record."
      : !recording && !generating ? "First play creates and saves the recording." : "");
  return <div ref={controlRef} data-study-control="audio" role="group" aria-label={`Medieval Latin audio for ${label}`}
    onClick={event => event.stopPropagation()} onKeyDownCapture={preventReservedStudyKeys}
    onKeyUpCapture={preventReservedStudyKeys}
    style={{ width: "100%", marginTop: "0.65rem", display: "grid", justifyItems: "center", gap: "0.2rem" }}>
    {(available || generating) && <button type="button" className="small-outline-button" aria-keyshortcuts="A"
      disabled={generating} aria-label={`${action} Medieval Latin audio. Keyboard shortcut A.`} onClick={toggle}>
      {generating ? <LoaderCircle aria-hidden="true" /> : playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      A · {action}
    </button>}
    {status && <small role="status" style={{ fontSize: "0.75rem" }}>{status}</small>}
  </div>;
}
