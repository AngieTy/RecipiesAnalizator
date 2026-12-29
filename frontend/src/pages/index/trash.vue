<template>
  <q-page class="page">
    <h1 class="page-title q-mb-md">Kosz</h1>

    <p v-if="error" class="text-negative">{{ error }}</p>
    <div v-else-if="!recipes" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="40px" />
    </div>
    <p v-else-if="!recipes.length" class="muted">Kosz jest pusty.</p>
    <q-list v-else separator bordered class="bg-white rounded-borders">
      <q-item v-for="recipe in recipes" :key="recipe.id" class="q-py-md">
        <q-item-section class="text-subtitle1">
          {{ displayTitle(recipe) }}
        </q-item-section>
        <q-item-section side>
          <q-btn
            flat
            no-caps
            color="primary"
            label="Przywróć"
            @click="restore(recipe.id)"
          />
        </q-item-section>
      </q-item>
    </q-list>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { api, errorMessage, type RecipeListItem } from "@/services/api";
import { displayTitle } from "@/utils/recipe";

const $q = useQuasar();
const recipes = ref<RecipeListItem[] | null>(null);
const error = ref<string | null>(null);

onMounted(async () => {
  try {
    recipes.value = await api.list(true);
  } catch (err) {
    error.value = errorMessage(err);
  }
});

async function restore(id: number): Promise<void> {
  try {
    await api.restore(id);
    recipes.value = recipes.value?.filter(r => r.id !== id) ?? null;
    $q.notify({ type: "positive", message: "Przepis przywrócony." });
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  }
}
</script>
