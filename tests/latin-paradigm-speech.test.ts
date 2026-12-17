import fs from "node:fs";
import { expect, it } from "vitest";
import { latinExampleSpokenText, latinParadigmSpokenText } from "../src/features/latin/latin-paradigm-speech";

it("reads the entire singular column before the plural without speaking stem marks", () => {
  expect(latinParadigmSpokenText(2, [
    { cells: ["laud-or", "laud-āmur"] },
    { cells: ["laud-āris", "laud-āminī"] },
    { cells: ["laud-ātur", "laud-antur"] },
  ])).toBe("laudor, laudāris, laudātur. laudāmur, laudāminī, laudantur");
});

it("reads full alternatives but skips shorthand gender endings", () => {
  expect(latinParadigmSpokenText(3, [
    { cells: ["grav-is (grav-e)", "ācer / ācr-is / ācr-e", "laudātus (a, um) sim"] },
  ])).toBe("gravis, grave. ācer, ācris, ācre. laudātus sim");
  expect(latinExampleSpokenText("amāre → amāns, amantis")).toBe("amāre, amāns, amantis");
});

it("has usable spoken forms for all shipped Latin charts", () => {
  const files = fs.readdirSync("public/data").filter(name => /^latin-.*-paradigms\.json$/u.test(name));
  let count = 0;
  for (const file of files) {
    for (const card of JSON.parse(fs.readFileSync(`public/data/${file}`, "utf8"))) {
      const text = latinParadigmSpokenText(card.columns.length, card.rows);
      expect(text, card.id).toMatch(/^\p{L}/u);
      expect(text, card.id).not.toMatch(/[()\-\/]/u);
      expect(text.split(". "), card.id).toHaveLength(card.columns.length);
      count++;
    }
  }
  expect(count).toBe(62);
});
