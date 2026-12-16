import { Play, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/** Use only an on-device voice. Never send private card text to a speech provider. */
export function PhilosophyCardAudio({ text }: { text: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [playing, setPlaying] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const active = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const update = () => setVoice(speech.getVoices().find(item => item.localService && /^en(?:-|$)/i.test(item.lang)) ?? null);
    update();
    speech.addEventListener("voiceschanged", update);
    return () => speech.removeEventListener("voiceschanged", update);
  }, []);
  const stop = useCallback(() => {
    if (!active.current) return;
    active.current = null;
    window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);
  const toggle = useCallback(() => {
    if (!voice || control.current?.closest("[inert], .is-gated")) return;
    if (active.current) { stop(); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    const finish = () => {
      if (active.current !== utterance) return;
      active.current = null;
      setPlaying(false);
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    active.current = utterance;
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  }, [text, voice, stop]);
  useEffect(() => {
    const face = control.current?.closest(".flashcard-face");
    const observer = face ? new MutationObserver(() => { if (face.hasAttribute("inert")) stop(); }) : null;
    if (face && observer) observer.observe(face, { attributes: true, attributeFilter: ["inert"] });
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
        event.key.toLowerCase() !== "a" || !control.current || control.current.closest("[inert], .is-gated") ||
        (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable], .session-toolbar, .study-start-card"))) return;
      event.preventDefault();
      toggle();
    };
    if (voice) window.addEventListener("keydown", keydown);
    return () => { observer?.disconnect(); window.removeEventListener("keydown", keydown); stop(); };
  }, [stop, toggle, voice]);
  if (!voice) return null;

  const reserveStudyKeys = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === " " || event.key === "Enter") event.preventDefault();
  };
  return <div ref={control} data-study-control="audio" onClick={event => event.stopPropagation()}
    onKeyDownCapture={reserveStudyKeys} onKeyUpCapture={reserveStudyKeys}
    style={{ width: "100%", marginTop: ".75rem", display: "flex", justifyContent: "center" }}>
    <button type="button" className="small-outline-button" aria-keyshortcuts="A" onClick={toggle}
      aria-label={playing ? "Stop reading this card" : "Read this card aloud"}>
      {playing ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />} A · {playing ? "Stop" : "Play"}
    </button>
  </div>;
}
