import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient } from "./anthropic.js";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 4096;

export const ingredientSchema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  amount: z.number().positive().optional(),
  unit: z.string().optional(),
  amountInGrams: z.number().positive().optional(),
  order: z.number().int().min(1),
});

export const extractedRecipeSchema = z.object({
  title: z.string().min(1),
  servings: z.number().int().positive().optional(),
  ingredients: z.array(ingredientSchema),
  instructions: z.string().min(1),
});

export type ExtractedRecipe = z.infer<typeof extractedRecipeSchema>;

const SAVE_RECIPE_TOOL: Anthropic.Tool = {
  name: "save_recipe",
  description:
    "Zapisuje wyodrębniony przepis kulinarny. Wywołaj to narzędzie zawsze po przeanalizowaniu tekstu — to jedyny sposób zwrócenia wyniku.",
  input_schema: {
    type: "object",
    properties: {
      title: {
        type: "string",
        description:
          "Zwięzły tytuł przepisu (np. 'Sernik klasyczny z rodzynkami').",
      },
      servings: {
        type: "integer",
        description:
          "Liczba porcji jeśli podana w tekście (np. 'na 8 porcji', 'porcji: 12', 'dla 4 osób'). Pomiń jeśli nie podano.",
      },
      ingredients: {
        type: "array",
        description: "Lista składników w kolejności występowania w przepisie.",
        items: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description:
                "Nazwa składnika BEZ marki (np. 'twaróg półtłusty', 'mleko UHT'). Zachowaj język źródła.",
            },
            brand: {
              type: "string",
              description:
                "Marka składnika jeśli podana (np. 'Wieluń', 'Łaciate', 'Kujawski'). Pomiń jeśli brak.",
            },
            amount: {
              type: "number",
              description:
                "Ilość jako liczba. Pomiń to pole jeśli ilość nie jest podana.",
            },
            unit: {
              type: "string",
              description:
                "Jednostka miary. Jeśli źródło po polsku — używaj 'g', 'kg', 'ml', 'l', 'łyżka', 'łyżeczka', 'szklanka' (250ml), 'sztuka', 'opakowanie'. Jeśli po angielsku — używaj 'cup_us' (240ml), 'tablespoon_us', 'teaspoon_us', 'oz', 'lb'. Pomiń jeśli nie podano.",
            },
            amountInGrams: {
              type: "number",
              description:
                "Oszacowana waga w gramach. Wypełnij ZAWSZE gdy ilość jest podana — na podstawie typowej gęstości tego składnika (np. 1 szklanka mąki ~138g, 1 łyżka cukru ~12g, 1 jajko M ~50g, 1 szklanka mleka ~250g). Dla wagi już w gramach/kg/oz/lb — przelicz na gramy. Pomiń tylko gdy ilość jest nominalna ('garść', 'szczypta', 'do smaku') albo gdy ilość brak.",
            },
            order: {
              type: "integer",
              description: "Kolejność na liście, numerowana od 1.",
            },
          },
          required: ["name", "order"],
        },
      },
      instructions: {
        type: "string",
        description:
          "Pełna instrukcja przygotowania jako spójny tekst, kroki oddzielone nową linią. WAŻNE: jeśli w oryginalnym tekście są temperatury w stopniach Fahrenheita (°F) — przelicz je na Celsjusze (°C) i zapisz tylko wartość metryczną.",
      },
    },
    required: ["title", "ingredients", "instructions"],
  },
};

const SYSTEM_PROMPT = `Jesteś ekspertem od ekstrakcji przepisów kulinarnych. Twoim zadaniem jest analiza tekstu (głównie po polsku, czasem po angielsku) i wyodrębnienie z niego ustrukturyzowanych informacji o przepisie.

ZASADY OGÓLNE:
- Zachowaj oryginalne nazwy składników w języku źródła.
- Liczby zapisz jako liczbę (np. 250, 0.5), nie jako tekst.
- Pole "order" numeruj składniki od 1 w kolejności występowania w przepisie.
- W "instructions" zapisz wszystkie kroki przygotowania jako spójny tekst — kroki rozdzielaj nową linią.
- Tytuł powinien być zwięzły i opisowy.

NAZWY I MARKI SKŁADNIKÓW:
- Jeśli składnik zawiera markę (np. "twaróg półtłusty Wieluń", "mleko UHT Łaciate", "olej Kujawski") — wyodrębnij markę do pola "brand", a w "name" zostaw tylko nazwę bez marki ("twaróg półtłusty", "mleko UHT", "olej").
- Jeśli marki nie ma — pomiń pole "brand".

JEDNOSTKI MIARY:
- Polski tekst → używaj polskich jednostek: "g", "kg", "ml", "l", "łyżka" (15ml), "łyżeczka" (5ml), "szklanka" (250ml), "sztuka", "opakowanie".
- Angielski tekst → używaj amerykańskich: "cup_us" (240ml), "tablespoon_us" (15ml), "teaspoon_us" (5ml), "oz" (28.35g), "lb" (453.59g), "fl_oz_us".
- NIE mieszaj — w jednym przepisie używaj spójnie jednego systemu zgodnie z językiem oryginału.

WAGA W GRAMACH (amountInGrams):
- ZAWSZE wypełniaj pole "amountInGrams" jeśli składnik ma podaną ilość.
- Wykorzystaj wiedzę o typowych gęstościach i wagach jednostkowych:
  • 1 szklanka mąki pszennej ~138g, mąki ziemniaczanej ~165g, cukru ~213g, cukru pudru ~140g, kakao ~125g, ryżu ~200g
  • 1 szklanka mleka/wody ~250g, śmietany 18% ~252g, miodu ~355g, oleju ~230g
  • 1 łyżka mąki ~8g, cukru ~12g, masła ~15g, oleju ~14g, miodu ~21g
  • 1 łyżeczka soli ~6g, cukru ~4g, proszku do pieczenia ~4g
  • 1 jajko M ~50g (bez skorupki ~43g), 1 cebula średnia ~150g, 1 cytryna ~100g, 1 ząbek czosnku ~5g
  • 1 cup_us mąki ~120g, cukru ~200g; 1 stick masła US = 113g
  • Dla wagi w gramach/kg/oz/lb — po prostu przelicz na gramy.
- Pomiń pole "amountInGrams" tylko gdy: ilość nie jest podana, ilość jest nominalna ("garść", "szczypta", "do smaku"), albo składnik jest niepoliczalny.

TEMPERATURY:
- WAŻNE: jeśli w tekście są temperatury w Fahrenheitach (°F, "F", "Fahrenheit") — ZAWSZE przelicz na Celsjusze i zapisz w "instructions" tylko wartość metryczną (np. "350°F" → "175°C").
- Wzór: °C = (°F − 32) × 5/9. Zaokrąglij do 5°C dla typowych wartości piekarnikowych.

LICZBA PORCJI (servings):
- Jeśli tekst wspomina liczbę porcji ("na 8 porcji", "porcji: 12", "dla 4 osób", "na 6 osób") — wpisz tę liczbę do pola "servings".
- Jeśli nie wspomniano — pomiń pole.

Zawsze wywołuj narzędzie save_recipe — to jedyny sposób zwrócenia wyniku.`;

export class ExtractionError extends Error {
  readonly code = "extraction_failed";
}

export async function extractRecipe(rawText: string): Promise<ExtractedRecipe> {
  const client = getAnthropicClient();

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [
      {
        ...SAVE_RECIPE_TOOL,
        cache_control: { type: "ephemeral" },
      },
    ],
    tool_choice: { type: "tool", name: "save_recipe" },
    messages: [
      {
        role: "user",
        content: rawText,
      },
    ],
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
  );

  if (!toolUse || toolUse.name !== "save_recipe") {
    throw new ExtractionError(
      "Model nie zwrócił wywołania narzędzia save_recipe.",
    );
  }

  const parsed = extractedRecipeSchema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new ExtractionError(
      `Walidacja odpowiedzi nieudana: ${parsed.error.message}`,
    );
  }

  return parsed.data;
}
