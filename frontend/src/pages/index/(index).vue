<template>
  <q-page class="page">
    <q-input
      v-model="store.query"
      type="search"
      outlined
      clearable
      bg-color="white"
      placeholder="Nazwa, składnik lub tag"
      aria-label="Szukaj przepisu"
      @clear="store.query = ''"
    >
      <template #prepend><q-icon name="search" /></template>
    </q-input>

    <div v-if="tags.length" class="tag-row q-mt-sm" aria-label="Tagi">
      <q-chip
        v-for="name in tags"
        :key="name"
        clickable
        :color="store.tag === name ? 'primary' : 'grey-3'"
        :text-color="store.tag === name ? 'white' : 'dark'"
        :aria-pressed="store.tag === name"
        @click="store.tag = store.tag === name ? null : name"
      >
        {{ name }}
      </q-chip>
    </div>

    <q-banner v-if="store.error" rounded class="bg-red-1 text-negative q-mt-md">
      {{ store.error }}
      <template #action>
        <q-btn flat no-caps label="Spróbuj ponownie" @click="store.load()" />
      </template>
    </q-banner>

    <div v-if="!store.recipes && !store.error" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="40px" />
    </div>

    <template v-else-if="store.recipes">
      <div v-if="!store.recipes.length" class="text-center q-py-xl">
        <p class="text-subtitle1">Nie masz jeszcze żadnych przepisów.</p>
        <q-btn
          color="primary"
          unelevated
          no-caps
          icon="add"
          label="Dodaj pierwszy"
          to="/add"
        />
      </div>

      <div v-else-if="!found.length" class="text-center q-py-xl">
        <p class="text-subtitle1">Nic nie pasuje do wyszukiwania.</p>
        <q-btn
          flat
          no-caps
          color="primary"
          label="Pokaż wszystkie"
          @click="showAll"
        />
      </div>

      <q-list
        v-else
        separator
        bordered
        class="bg-white rounded-borders q-mt-md"
      >
        <q-item
          v-for="recipe in found"
          :key="recipe.id"
          clickable
          :to="`/recipe/${recipe.id}`"
          class="q-py-md"
        >
          <q-item-section>
            <q-item-label class="text-subtitle1 text-weight-bold">
              {{ displayTitle(recipe) }}
            </q-item-label>
            <q-item-label v-if="details(recipe)" class="muted">
              {{ details(recipe) }}
            </q-item-label>
            <q-item-label v-if="recipe.tags.length" class="muted">
              {{ recipe.tags.map(t => t.name).join(", ") }}
            </q-item-label>
          </q-item-section>
          <q-item-section v-if="STATUS[recipe.status]" side>
            <q-badge
              :color="STATUS[recipe.status]?.color"
              :label="STATUS[recipe.status]?.label"
              class="q-pa-xs"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import type { RecipeListItem, RecipeStatus } from "@/services/api";
import { useRecipesStore } from "@/stores/recipes";
import { displayTitle, filterRecipes, tagsByUse } from "@/utils/recipe";

const store = useRecipesStore();
onMounted(() => store.load());

const tags = computed(() => tagsByUse(store.recipes ?? []));
const found = computed(() =>
  filterRecipes(store.recipes ?? [], store.query ?? "", store.tag)
);

const STATUS: Partial<Record<RecipeStatus, { label: string; color: string }>> =
  {
    reading: { label: "Do odczytania", color: "secondary" },
    review: { label: "Do sprawdzenia", color: "secondary" },
    failed: { label: "Nieodczytany", color: "negative" }
  };

function details(r: RecipeListItem): string {
  return [
    r.pan,
    r.ovenTempC && `${r.ovenTempC}°C`,
    r.bakeMinutes && `${r.bakeMinutes} min`
  ]
    .filter(Boolean)
    .join(" · ");
}

function showAll(): void {
  store.query = "";
  store.tag = null;
}
</script>

<style scoped>
.tag-row {
  display: flex;
  overflow-x: auto;
  scrollbar-width: thin;
}
.tag-row > * {
  flex-shrink: 0;
}
</style>
