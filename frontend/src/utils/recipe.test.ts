import { expect, test } from "vitest";
import type { Ingredient, RecipeListItem } from "../services/api";
import {
  filterRecipes,
  formatAmount,
  formatQuantity,
  formatServings,
  parseSource,
  tagsByUse,
  toSections
} from "./recipe";

const recipe = (
  id: number,
  title: string | null,
  ingredients: string[],
  tags: string[]
) =>
  ({
    id,
    title,
    sourceType: "instagram",
    sourceUrl: null,
    ingredients: ingredients.map(name => ({ name })),
    tags: tags.map((name, i) => ({ id: i, name }))
  }) as RecipeListItem;

const recipes = [
  recipe(1, "Sernik babci", ["mascarpone", "żółtka"], ["sernik"]),
  recipe(2, "Brownie", ["czekolada", "żółtka"], ["czekolada", "ciasto"]),
  recipe(3, "Sernik na zimno", ["twaróg"], ["sernik", "bez pieczenia"])
];
const ids = (query: string, tag: string | null = null) =>
  filterRecipes(recipes, query, tag).map(r => r.id);

test("szuka po tytule, składniku i tagu, bez polskich znaków", () => {
  expect(ids("sernik mascarpone")).toEqual([1]);
  expect(ids("ZOLTKA")).toEqual([1, 2]);
  expect(ids("bez pieczenia")).toEqual([3]);
  expect(ids("", "sernik")).toEqual([1, 3]);
  expect(ids("babci", "czekolada")).toEqual([]);
});

test("tagi są ułożone od najczęstszego", () => {
  expect(tagsByUse(recipes)).toEqual([
    "sernik",
    "bez pieczenia",
    "ciasto",
    "czekolada"
  ]);
});

const ing = (over: Partial<Ingredient>): Ingredient => ({
  section: null,
  name: "x",
  brand: null,
  amount: null,
  unit: null,
  grams: null,
  ...over
});

test("grupuje składniki według części wypieku", () => {
  const sections = toSections([
    ing({ section: "spód", name: "masło" }),
    ing({ section: "spód", name: "mąka" }),
    ing({ name: "cukier" })
  ]);
  expect(sections.map(s => [s.name, s.items.length])).toEqual([
    ["spód", 2],
    ["", 1]
  ]);
});

test("formatuje ilości po polsku", () => {
  expect(formatAmount(0.75)).toBe("¾");
  expect(formatAmount(1.5)).toBe("1 ½");
  expect(formatAmount(2.3)).toBe("2,3");
  expect([1, 3, 12].map(formatServings)).toEqual([
    "1 porcja",
    "3 porcje",
    "12 porcji"
  ]);
  expect(formatQuantity(ing({ amount: 200, unit: "g", grams: 200 }))).toEqual({
    main: "200 g",
    grams: ""
  });
  expect(formatQuantity(ing({ amount: 2, unit: "łyżka", grams: 20 }))).toEqual({
    main: "2 łyżki",
    grams: "20 g"
  });
  const cups = (amount: number) =>
    formatQuantity(ing({ amount, unit: "szklanka" })).main;
  expect([1, 5, 0.5, 1.5].map(cups)).toEqual([
    "1 szklanka",
    "5 szklanek",
    "½ szklanki",
    "1 ½ szklanki"
  ]);
  expect(formatQuantity(ing({ unit: "szczypta" }))).toEqual({
    main: "szczypta",
    grams: ""
  });
});

test("rozpoznaje link, tekst i link z przepisem", () => {
  const url = "https://www.instagram.com/p/ABC/?igsh=x";
  expect(parseSource(` ${url} `)).toEqual({ url });
  expect(parseSource(`Zobacz ten post ${url}`)).toEqual({ url });
  expect(parseSource("Sernik: 200 g masła")).toEqual({
    text: "Sernik: 200 g masła"
  });
  const text = "Sernik: 200 g masła, 500 g mascarpone. ".repeat(3).trim();
  expect(parseSource(`${text}\n${url}`)).toEqual({ url, text });
});
