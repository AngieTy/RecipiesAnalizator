import type { Ingredient, RecipeListItem } from "@/services/api";

// ─── Szukanie ────────────────────────────────────────────────────────────

/** "Żółtko" i "zoltko" mają się znaleźć nawzajem. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** Każde słowo musi wystąpić w tytule, składnikach lub tagach. */
export function filterRecipes(
  recipes: RecipeListItem[],
  query: string,
  tag: string | null
): RecipeListItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return recipes.filter(r => {
    if (tag && !r.tags.some(t => t.name === tag)) return false;
    const haystack = fold(
      [
        displayTitle(r),
        ...r.ingredients.map(i => i.name),
        ...r.tags.map(t => t.name)
      ].join("\n")
    );
    return words.every(w => haystack.includes(w));
  });
}

/** Tagi od najczęściej używanego. */
export function tagsByUse(recipes: RecipeListItem[]): string[] {
  const counts = new Map<string, number>();
  for (const r of recipes) {
    for (const t of r.tags) counts.set(t.name, (counts.get(t.name) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pl"))
    .map(([name]) => name);
}

// ─── Części wypieku ──────────────────────────────────────────────────────

export interface Section {
  name: string;
  items: Ingredient[];
}

/** Kolejne składniki z tej samej części trafiają do jednej grupy. */
export function toSections(ingredients: Ingredient[]): Section[] {
  const sections: Section[] = [];
  for (const ing of ingredients) {
    const name = ing.section ?? "";
    const last = sections.at(-1);
    if (last && last.name === name) last.items.push(ing);
    else sections.push({ name, items: [ing] });
  }
  return sections;
}

// ─── Wyświetlanie ────────────────────────────────────────────────────────

const FRACTIONS: Record<string, string> = {
  "0.25": "¼",
  "0.5": "½",
  "0.75": "¾"
};

const decimal = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
const plural = new Intl.PluralRules("pl-PL");

export function formatAmount(n: number): string {
  const whole = Math.floor(n);
  const fraction = FRACTIONS[String(Math.round((n - whole) * 100) / 100)];
  if (!fraction) return decimal.format(n);
  return whole ? `${whole} ${fraction}` : fraction;
}

export function formatServings(n: number): string {
  const forms: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: "porcja",
    few: "porcje"
  };
  return `${n} ${forms[plural.select(n)] ?? "porcji"}`;
}

// Miara jest zapisana w mianowniku. Kolejność: 2 szklanki, 5 szklanek, ½ szklanki.
const UNIT_FORMS: Record<string, [few: string, many: string, part: string]> = {
  szklanka: ["szklanki", "szklanek", "szklanki"],
  łyżka: ["łyżki", "łyżek", "łyżki"],
  łyżeczka: ["łyżeczki", "łyżeczek", "łyżeczki"],
  sztuka: ["sztuki", "sztuk", "sztuki"],
  szczypta: ["szczypty", "szczypt", "szczypty"],
  garść: ["garście", "garści", "garści"],
  kostka: ["kostki", "kostek", "kostki"],
  opakowanie: ["opakowania", "opakowań", "opakowania"]
};

function formatUnit(unit: string | null, amount: number | null): string | null {
  const forms = unit === null ? undefined : UNIT_FORMS[unit];
  if (!forms || amount === null) return unit;
  const rule = plural.select(amount);
  if (rule === "one") return unit;
  return forms[rule === "few" ? 0 : rule === "many" ? 1 : 2];
}

/** Ilość z przepisu i gramy, bez powtarzania ich, gdy znaczą to samo. */
export function formatQuantity(ing: Ingredient): {
  main: string;
  grams: string;
} {
  const main = [
    ing.amount !== null && formatAmount(ing.amount),
    formatUnit(ing.unit, ing.amount)
  ]
    .filter(Boolean)
    .join(" ");
  const grams = ing.grams === null ? "" : `${decimal.format(ing.grams)} g`;
  return ing.unit === "g" || !main
    ? { main: main || grams, grams: "" }
    : { main, grams };
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Tytułu nie ma, dopóki przepis nie jest odczytany. */
export function displayTitle(r: {
  title: string | null;
  sourceType: string;
  sourceUrl: string | null;
}): string {
  if (r.title) return r.title;
  if (r.sourceType === "instagram") return "Przepis z Instagrama";
  return r.sourceUrl ? `Przepis z ${hostOf(r.sourceUrl)}` : "Wklejony przepis";
}

// ─── Dodawanie ───────────────────────────────────────────────────────────

/** Sam link albo tekst, w którym link jest źródłem przepisu. */
export function parseSource(input: string): { url?: string; text?: string } {
  const trimmed = input.trim();
  const url = trimmed.match(/https?:\/\/[^\s<>"]+/)?.[0];
  if (!url) return { text: trimmed };
  const rest = trimmed.replace(url, "").trim();
  // Krótki dopisek przy udostępnianiu ("Zobacz ten post") to nie przepis.
  return rest.length < 80 ? { url } : { url, text: rest };
}
