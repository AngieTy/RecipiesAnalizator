import { defineStore } from "pinia";
import { ref } from "vue";
import { api, errorMessage, type RecipeListItem } from "@/services/api";

// Lista, szukany tekst i tag przetrwają wejście w przepis i powrót.
export const useRecipesStore = defineStore("recipes", () => {
  const recipes = ref<RecipeListItem[] | null>(null);
  const error = ref<string | null>(null);
  const query = ref("");
  const tag = ref<string | null>(null);

  async function load(): Promise<void> {
    try {
      recipes.value = await api.list();
      error.value = null;
    } catch (err) {
      error.value = errorMessage(err);
    }
  }

  return { recipes, error, query, tag, load };
});
