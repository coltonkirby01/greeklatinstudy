import fs from "node:fs";
import { expect, it } from "vitest";
import { latinRowsToCards, parseCsv } from "../src/data/builtin-decks";
import { latinPlaybackRate } from "../src/features/latin/latin-verb-playback-rate";

it("speeds up exactly the Dickinson verbs in frequency ranks 1–300", () => {
  const cards = latinRowsToCards(parseCsv(fs.readFileSync("public/data/dickinson-latin-core.csv", "utf8")));
  const faster = cards.filter(card => latinPlaybackRate(card.id) > 1);
  expect(faster).toHaveLength(62);
  expect(faster.map(card => card.id)).toEqual(cards.filter(card =>
    card.frequencyRank >= 1 && card.frequencyRank <= 300 && card.partOfSpeech.startsWith("Verb:"))
    .map(card => card.id));
  expect(faster.every(card => latinPlaybackRate(card.id) === 1.10)).toBe(true);
  expect(latinPlaybackRate("latin-passive-indicative-present-1st")).toBe(1);
});
