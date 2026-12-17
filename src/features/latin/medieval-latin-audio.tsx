import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { studyAudioShortcutAllowed } from "../study/study-shortcuts";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "../../lib/supabase-config";

type CourseAudioAsset = {
  id: string;
  mime_type: string;
  storage_path: string | null;
};

type RememberedPath = { path: string; checkedAt: number };
type MemoryAsset = { promise: Promise<CourseAudioAsset | null>; checkedAt: number };

const assetCache = new Map<string, MemoryAsset>();
let activeBrowserLatinSpeech: { utterance: SpeechSynthesisUtterance; stop: () => void } | null = null;
const storageCacheVersion = "medieval-latin-audio-v1";
const persistentPathMaxAgeMs = 5 * 60 * 1_000;

function persistentCacheKey(assetId: string) {
  return `${storageCacheVersion}:${assetId}`;
}

function readPersistentPath(assetId: string): RememberedPath | null {
  try {
    const raw = window.localStorage.getItem(persistentCacheKey(assetId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedPath>;
    if (typeof parsed.path !== "string" || typeof parsed.checkedAt !== "number") return null;
    if (Date.now() - parsed.checkedAt > persistentPathMaxAgeMs) return null;
    return { path: parsed.path, checkedAt: parsed.checkedAt };
  } catch {
    return null;
  }
}

function writePersistentPath(assetId: string, path: string) {
  try {
    window.localStorage.setItem(persistentCacheKey(assetId), JSON.stringify({ path, checkedAt: Date.now() } satisfies RememberedPath));
  } catch {
    // Storage can be disabled; the in-memory cache still avoids repeated lookups.
  }
}

function publicAudioUrl(asset: CourseAudioAsset) {
  if (!supabaseUrl || !asset.storage_path) return "";
  const encodedPath = asset.storage_path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/course-audio/${encodedPath}`;
}

async function fetchCachedAsset(assetId: string) {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  const remembered = readPersistentPath(assetId);
  if (remembered) return { id: assetId, mime_type: "audio/mpeg", storage_path: remembered.path } satisfies CourseAudioAsset;

  const url = new URL(`${supabaseUrl}/rest/v1/course_audio_assets`);
  url.searchParams.set("id", `eq.${assetId}`);
  url.searchParams.set("select", "id,mime_type,storage_path");
  url.searchParams.set("limit", "1");
  const response = await fetch(url, { headers: { apikey: supabaseAnonKey, Accept: "application/json" } });
  if (!response.ok) return null;
  const asset = ((await response.json()) as CourseAudioAsset[])[0];
  if (!asset?.storage_path) return null;
  writePersistentPath(assetId, asset.storage_path);
  return asset;
}

function loadCachedAsset(assetId: string) {
  const cached = assetCache.get(assetId);
  if (cached && Date.now() - cached.checkedAt <= persistentPathMaxAgeMs) return cached.promise;
  if (cached) assetCache.delete(assetId);

  const promise = fetchCachedAsset(assetId).catch(() => null).then((asset) => {
    if (!asset) assetCache.delete(assetId);
    return asset;
  });
  assetCache.set(assetId, { promise, checkedAt: Date.now() });
  return promise;
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='listbox']"));
}

/**
 * Latin audio uses cached Medieval Latin MP3s when present. Vocabulary with
 * no cached recording can use the browser\'s speech engine on explicit Play/A.
 * It never calls the course-audio Edge Function or generates paid recordings.
 */
export function MedievalLatinAudio({ assetId, label, spokenText }: { assetId: string; label: string; spokenText?: string }) {
  const [asset, setAsset] = useState<CourseAudioAsset | null | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setAsset(undefined);
    setPlaying(false);
    void loadCachedAsset(assetId).then((loaded) => { if (active) setAsset(loaded); });
    return () => { active = false; };
  }, [assetId]);

  // The question and answer faces each have their own player. A flip or
  // card change stops either cached MP3 playback or local browser speech.
  function stopBrowserSpeech() {
    const utterance = speechRef.current;
    if (!utterance) return;
    speechRef.current = null;
    if (activeBrowserLatinSpeech?.utterance === utterance) {
      activeBrowserLatinSpeech = null;
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
    setPlaying(false);
  }

  useEffect(() => {
    const audio = audioRef.current;
    const face = controlRef.current?.closest(".flashcard-face");
    if (!face) return;
    const observer = new MutationObserver(() => {
      if (face.getAttribute("aria-hidden") === "true") {
        audio?.pause();
        stopBrowserSpeech();
      }
    });
    observer.observe(face, { attributes: true, attributeFilter: ["aria-hidden"] });
    return () => {
      observer.disconnect();
      audio?.pause();
      stopBrowserSpeech();
    };
  }, [asset, spokenText]);

  function togglePlayback() {
    if (controlRef.current?.closest(".flashcard-face")?.getAttribute("aria-hidden") === "true") return;
    const audio = audioRef.current;
    if (audio) {
      if (!audio.paused) { audio.pause(); return; }
      if (audio.ended) audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
      return;
    }

    // Browser speech is a free fallback for vocabulary with no cached Latin
    // recording. It never requests ElevenLabs generation or stores audio.
    if (!spokenText || !("speechSynthesis" in window) ||
        typeof SpeechSynthesisUtterance === "undefined") return;
    if (speechRef.current) { stopBrowserSpeech(); return; }
    activeBrowserLatinSpeech?.stop();

    // Unicode macrons are great for study but can be read literally by
    // platform voices. Remove only the diacritics from synthesized speech.
    const speechWords = spokenText.normalize("NFD").replace(/\p{M}/gu, "");
    const utterance = new SpeechSynthesisUtterance(speechWords);
    utterance.lang = "la";
    utterance.rate = 0.85;
    const voices = window.speechSynthesis.getVoices();
    const latinVoice = voices.find((voice) => /^la(?:-|_|$)/i.test(voice.lang)) ??
      // When Latin is unavailable, Italian is often more intelligible for
      // traditional Latin than the browser's default English voice. It remains
      // an approximation of the site's normalized Medieval Latin system.
      voices.find((voice) => /^it(?:-|_|$)/i.test(voice.lang));
    if (latinVoice) {
      utterance.voice = latinVoice;
      utterance.lang = latinVoice.lang;
    }
    speechRef.current = utterance;

    const finish = () => {
      if (speechRef.current === utterance) speechRef.current = null;
      if (activeBrowserLatinSpeech?.utterance === utterance) activeBrowserLatinSpeech = null;
      setPlaying(false);
    };
    const stop = () => {
      if (activeBrowserLatinSpeech?.utterance === utterance) {
        window.speechSynthesis.cancel();
      }
      finish();
    };
    utterance.onstart = () => setPlaying(true);
    utterance.onend = finish;
    utterance.onerror = finish;
    activeBrowserLatinSpeech = { utterance, stop };
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "a" || event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const control = controlRef.current;
      const face = control?.closest(".flashcard-face");
      const revealed = face?.closest(".flashcard-scene")?.getAttribute("data-answer-revealed") === "true";
      if (!control || (!audioRef.current && !spokenText) ||
          !studyAudioShortcutAllowed({ faceHidden: face?.getAttribute("aria-hidden") === "true", revealed })) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePlayback();
    }
    window.addEventListener("keydown", keydown, true);
    return () => window.removeEventListener("keydown", keydown, true);
  });

  const src = asset ? publicAudioUrl(asset) : "";
  const browserSpeechAvailable = Boolean(spokenText && typeof window !== "undefined" &&
    "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined");
  if (!src && !browserSpeechAvailable) return null;

  const preventReservedStudyKeys = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === " " || event.key === "Enter") event.preventDefault();
  };

  return <div
    ref={controlRef}
    data-study-control="audio"
    role="group"
    aria-label={`${src ? "Medieval Latin audio" : "Approximate browser Latin pronunciation"} for ${label}`}
    onClick={(event) => event.stopPropagation()}
    onKeyDownCapture={preventReservedStudyKeys}
    onKeyUpCapture={preventReservedStudyKeys}
    style={{ width: "100%", marginTop: "0.75rem", display: "flex", justifyContent: "center", alignItems: "center", position: "relative" }}
  >
    {src && <audio
      ref={audioRef}
      preload="auto"
      src={src}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      aria-hidden="true"
      tabIndex={-1}
      style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
    />}
    <button
      type="button"
      className="small-outline-button"
      aria-keyshortcuts="A"
      aria-label={`${playing ? "Pause" : "Play"} ${src ? "Medieval Latin recording" : "approximate browser Latin pronunciation"}. Keyboard shortcut A.`}
      onClick={togglePlayback}
    >
      {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      A · {playing ? "Pause" : "Play"}
    </button>
  </div>;
}
