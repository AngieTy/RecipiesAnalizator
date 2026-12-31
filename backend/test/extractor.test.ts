import { expect, test } from "vitest";
import { cleanExtraction, type Extraction } from "../src/extractor.js";
import { ReadError } from "../src/readError.js";

const raw: Extraction = {
  title: " Sernik ",
  servings: 0,
  pan: "",
  ovenTempC: 162.6,
  ovenMode: null,
  bakeMinutes: null,
  ingredients: [
    {
      section: " ",
      name: " sól ",
      brand: "",
      amount: 0,
      unit: "szczypta",
      grams: -1,
    },
    {
      section: null,
      name: "",
      brand: null,
      amount: 1,
      unit: null,
      grams: null,
    },
  ],
  steps: ["Wymieszaj ", ""],
  tags: ["#Sernik", "sernik ", "Bez  Pieczenia"],
};

test("czyści zera, puste teksty i powtórzone tagi", () => {
  expect(cleanExtraction(raw)).toEqual({
    title: "Sernik",
    servings: null,
    pan: null,
    ovenTempC: 163,
    ovenMode: null,
    bakeMinutes: null,
    ingredients: [
      {
        section: null,
        name: "sól",
        brand: null,
        amount: null,
        unit: "szczypta",
        grams: null,
      },
    ],
    steps: ["Wymieszaj"],
    tags: ["sernik", "bez pieczenia"],
  });
});

test("tekst bez składników to nieudany odczyt", () => {
  expect(() => cleanExtraction({ ...raw, ingredients: [] })).toThrow(ReadError);
});
