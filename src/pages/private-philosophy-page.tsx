import { useEffect, useState } from "react";
import {
  mergePhilosophyCards,
  parsePhilosophyExport,
  refreshSeedQuestions,
  PHILOSOPHY_CARDS_KEY,
  serializePhilosophyCards,
} from "../features/philosophy/philosophy-cards";
import { PhilosophyPage } from "./philosophy-page";

const DECK_DATA = `${import.meta.env.BASE_URL}data/philosophy-collection-v1.json`;
const SEED_FLAG = "greek-latin-study:philosophy-seed-v1-loaded";

type EncryptedDeck = { version: number; algorithm: string; compression: string; iv: string; ciphertext: string };
type GateStatus = "opening" | "ready" | "denied";

function base64UrlBytes(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid private key.");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function openEncryptedDeck(keyString: string) {
  const rawKey = base64UrlBytes(keyString);
  if (rawKey.length !== 32) throw new Error("Invalid private key.");
  const response = await fetch(DECK_DATA, { cache: "no-store" });
  if (!response.ok) throw new Error("The private card collection is unavailable.");
  const encrypted = await response.json() as EncryptedDeck;
  if (encrypted.version !== 1 || encrypted.algorithm !== "AES-256-GCM" || encrypted.compression !== "gzip") {
    throw new Error("Unsupported card collection format.");
  }
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const compressed = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlBytes(encrypted.iv) }, key, base64UrlBytes(encrypted.ciphertext));
  const decompressed = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const plaintext = await new Response(decompressed).text();
  const value = JSON.parse(plaintext) as { previousFronts?: unknown; previousCards?: unknown; previousRevisionCards?: unknown; cardRevisionHistory?: unknown };
  const cards = parsePhilosophyExport(value);
  const previousFronts = new Map<string, string>();
  if (value.previousFronts && typeof value.previousFronts === "object" && !Array.isArray(value.previousFronts)) {
    for (const [id, front] of Object.entries(value.previousFronts)) {
      if (typeof front === "string") previousFronts.set(id, front);
    }
  }
  const history = Array.isArray(value.cardRevisionHistory) ? value.cardRevisionHistory : [];
  const previousCards = [value.previousCards, value.previousRevisionCards, ...history].flatMap((cards) =>
    cards === undefined ? [] : parsePhilosophyExport({ version: 1, cards }),
  );
  return { cards, previousFronts, previousCards };
}

export function PrivatePhilosophyPage() {
  const [status, setStatus] = useState<GateStatus>("opening");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function open() {
      try {
        const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
        if (!key) throw new Error("The complete private link is required to open this study room.");
        const { cards: starterCards, previousFronts, previousCards } = await openEncryptedDeck(key);
        if (!active) return;
        const saved = localStorage.getItem(PHILOSOPHY_CARDS_KEY);
        const localCards = saved ? parsePhilosophyExport(JSON.parse(saved) as unknown) : [];
        const firstLoad = localStorage.getItem(SEED_FLAG) !== "1";
        const refreshed = refreshSeedQuestions(localCards, starterCards, previousFronts, previousCards);
        if (firstLoad || refreshed !== localCards) {
          const cards = firstLoad ? mergePhilosophyCards(starterCards, refreshed) : refreshed;
          localStorage.setItem(PHILOSOPHY_CARDS_KEY, serializePhilosophyCards(cards));
        }
        if (firstLoad) localStorage.setItem(SEED_FLAG, "1");
        if (active) setStatus("ready");
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "This private link could not be opened.");
        setStatus("denied");
      }
    }
    void open();
    return () => { active = false; };
  }, []);

  if (status === "ready") return <PhilosophyPage />;
  return <main className="page-shell article-page"><section className="prose-panel panel-surface" role="status">
    <h1>{status === "opening" ? "Opening private study room…" : "Private study room"}</h1>
    <p>{status === "opening" ? "Verifying the private link and loading your philosophy deck." : message}</p>
  </section></main>;
}
