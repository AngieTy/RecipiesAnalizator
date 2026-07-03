import { defineStore, acceptHMRUpdate } from "pinia";
import { ref } from "vue";
import { api, ApiError, type Recipe } from "@/services/api";

// Lekki store tylko na listę przepisów — współdzieloną między stroną listy
// a odświeżeniem po zapisie. Wizard importu trzyma stan lokalnie (ref/reactive).
export const useRecipesStore = defineStore("recipes", () => {
  const recipes = ref<Recipe[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const loaded = ref(false);

  async function fetchList(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      recipes.value = await api.list();
      loaded.value = true;
    } catch (err) {
      error.value =
        err instanceof ApiError
          ? err.message
          : "Nie udało się pobrać listy przepisów.";
    } finally {
      loading.value = false;
    }
  }

  // Wywoływane po zapisie nowego przepisu — kolejne wejście na listę odświeży.
  function invalidate(): void {
    loaded.value = false;
  }

  return { recipes, loading, error, loaded, fetchList, invalidate };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useRecipesStore, import.meta.hot));
}
