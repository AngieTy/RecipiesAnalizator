import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient } from "./anthropic.js";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 4096;

export const ingredientSchema = z.object({
  name: z.string().min(1),
  amount: z.number().positive().optional(),
  unit: z.string().optional(),
  order: z.number().int().min(1),
});

export const extractedRecipeSchema = z.object({
  title: z.string().min(1),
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
      ingredients: {
        type: "array",
        description: "Lista składników w kolejności występowania w przepisie.",
        items: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description:
                "Nazwa składnika w oryginalnej formie (po polsku jeśli źródło jest po polsku).",
            },
            amount: {
              type: "number",
              description:
                "Ilość jako liczba. Pomiń to pole jeśli ilość nie jest podana.",
            },
            unit: {
              type: "string",
              description:
                "Jednostka miary (g, kg, ml, l, łyżka, łyżeczka, szklanka, sztuka). Pomiń jeśli nie podano.",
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
          "Pełna instrukcja przygotowania jako spójny tekst, kroki oddzielone nową linią.",
      },
    },
    required: ["title", "ingredients", "instructions"],
  },
};

const SYSTEM_PROMPT = `Jesteś ekspertem od ekstrakcji przepisów kulinarnych. Twoim zadaniem jest analiza tekstu (głównie po polsku, czasem po angielsku) i wyodrębnienie z niego ustrukturyzowanych informacji o przepisie.

ZASADY:
- Zachowaj oryginalne nazwy składników w języku źródła.
- Liczby zapisz jako liczbę (np. 250, 0.5), nie jako tekst.
- Jednostki standaryzuj do najczęściej używanej formy: g, kg, ml, l, łyżka, łyżeczka, szklanka, sztuka.
- Jeśli ilość nie jest podana — pomiń pole "amount" w danym składniku.
- Jeśli jednostka nie jest podana — pomiń pole "unit".
- Pole "order" numeruj składniki od 1 w kolejności występowania w przepisie.
- W "instructions" zapisz wszystkie kroki przygotowania jako spójny tekst — kroki rozdzielaj nową linią.
- Tytuł powinien być zwięzły i opisowy.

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
