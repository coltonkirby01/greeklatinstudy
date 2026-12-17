import { LoaderCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/auth-context";
import { latinPlaybackRate } from "./latin-verb-playback-rate";
import { studyAudioShortcutAllowed } from "../study/study-shortcuts";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "../../lib/supabase-config";

type LatinRecording = string[][];
type Clip = { path: string; pauseAfter: number };
type Playback = { clips: Clip[]; next: number; current: HTMLAudioElement | null; timer?: number; paused: boolean; complete: boolean; waiting: boolean };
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
async function requestRecording(id: string, accessToken: string, progress: (clips: Clip[]) => void) {
  const response = await fetch(`${supabaseUrl}/functions/v1/latin-audio`, {
    method: "POST",
    headers: { apikey: supabaseAnonKey!, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({ assetId: id }),
  });
  let groups: unknown;
  if (response.ok && response.body && response.headers.get("Content-Type")?.includes("application/x-ndjson")) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    function onLine(line: string) {
      if (!line.trim()) return;
      const event = JSON.parse(line) as {
        type?: string; clips?: Array<{path?: unknown; columnEnd?: unknown}>;
        groups?: unknown; error?: string;
      };
      if (event.type === "error") throw new Error(event.error || "Couldn’t finish the Latin recording.");
      if (event.type === "ready") groups = event.groups;
      if (event.type === "progress" && Array.isArray(event.clips) && event.clips.length <= 216) {
        const clips = event.clips.map(clip => ({ path: clip.path, pauseAfter: clip.columnEnd === true ? columnGap : formGap }));
        if (clips.every(clip => validRecording([[clip.path]]))) progress(clips as Clip[]);
      }
    }
    try {
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.forEach(onLine);
        if (done) { onLine(buffer); break; }
      }
    } finally { reader.releaseLock(); }
  } else {
    const data = await response.json().catch(() => ({})) as { error?: string; groups?: unknown };
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Couldn’t prepare the Medieval Latin recording.");
    groups = data.groups;
  }
  if (!validRecording(groups)) throw new Error("Couldn’t finish the Medieval Latin recording.");
  const savedGroups = groups;
  recordingCache.set(id, { promise: Promise.resolve(savedGroups), checkedAt: Date.now() });
  window.dispatchEvent(new CustomEvent(recordingReadyEvent, { detail: { id, groups: savedGroups } }));
  return savedGroups;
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
      if (!clip) {
        if (!queue.complete) { queue.waiting = true; return; }
        clearPlayback(); setPlaying(false); return;
      }
      queue.waiting = false;
      const ready = prepared.current;
      const audio = ready?.path === clip.path ? ready.audio : preload(clip.path);
      if (ready?.path === clip.path) prepared.current = null;
      audio.playbackRate = latinPlaybackRate(assetId);
      audio.preservesPitch = true;
      queue.current = audio;
      audio.onended = () => {
        if (playback.current !== queue) return;
        queue.current = null;
        queue.next++;
        if (queue.complete && queue.next >= queue.clips.length) { clearPlayback(); setPlaying(false); return; }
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
  function startClips(clips: Clip[], complete: boolean) {
    clearPlayback();
    const queue = { clips, next: 0, current: null, paused: false, complete, waiting: false };
    playback.current = queue;
    setPlaying(true);
    playCurrent(queue);
  }
  function playable(groups: LatinRecording) {
    return groups.flatMap(group => group.map((path, i) => ({
      path, pauseAfter: i === group.length - 1 ? columnGap : formGap,
    })));
  }
  function appendClips(clips: Clip[], complete: boolean) {
    if (!visible()) return;
    const queue = playback.current;
    if (!queue) { startClips(clips, complete); return; }
    queue.clips = clips;
    queue.complete = complete;
    if (queue.waiting && !queue.paused) playCurrent(queue);
  }
  function toggle() {
    if (!visible() || recording === undefined) return;
    setNotice("");
    const queue = playback.current;
    if (queue) {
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
    if (recording) { startClips(playable(recording), true); return; }
    if (pending.current || !canGenerate || !session?.access_token) return;
    const request = {};
    pending.current = request;
    setGenerating(true);
    // A finished clip can start while later forms are still being recorded.
    void requestRecording(assetId, session.access_token, clips => {
      if (pending.current === request) appendClips(clips, false);
    }).then((groups) => {
      if (pending.current !== request) return;
      setRecording(groups);
      appendClips(playable(groups), true);
    }).catch((error: unknown) => {
      if (pending.current !== request) return;
      clearPlayback();
      setPlaying(false);
      setNotice(error instanceof Error ? error.message : "Latin audio is unavailable.");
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
  const action = playing ? "Pause" : playback.current ? "Play" : generating ? "Recording…" : recording ? "Play" : "Record & play";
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
      disabled={generating && !playback.current} aria-label={`${action} Medieval Latin audio. Keyboard shortcut A.`} onClick={toggle}>
      {playing ? <Pause aria-hidden="true" /> : generating && !playback.current ? <LoaderCircle aria-hidden="true" /> : <Play aria-hidden="true" />}
      A · {action}
    </button>}
    {status && <small role="status" style={{ fontSize: "0.75rem" }}>{status}</small>}
  </div>;
}
