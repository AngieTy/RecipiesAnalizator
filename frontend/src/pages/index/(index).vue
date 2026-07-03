<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-md">
      <div class="text-h5">Moje przepisy</div>
      <q-btn
        color="primary"
        icon="add"
        label="Dodaj przepis"
        to="/import"
        no-caps
      />
    </div>

    <!-- Ładowanie -->
    <div v-if="store.loading" class="q-gutter-md">
      <q-card v-for="n in 3" :key="n" flat bordered>
        <q-card-section>
          <q-skeleton type="text" width="50%" class="text-h6" />
          <q-skeleton type="text" width="30%" />
        </q-card-section>
      </q-card>
    </div>

    <!-- Błąd -->
    <q-banner v-else-if="store.error" class="bg-red-1 text-red-9" rounded>
      <template #avatar>
        <q-icon name="error" color="negative" />
      </template>
      {{ store.error }}
      <template #action>
        <q-btn
          flat
          color="negative"
          label="Spróbuj ponownie"
          @click="store.fetchList()"
        />
      </template>
    </q-banner>

    <!-- Pusto -->
    <div
      v-else-if="store.recipes.length === 0"
      class="column items-center q-pa-xl text-grey"
    >
      <q-icon name="menu_book" size="64px" class="q-mb-md" />
      <div class="text-subtitle1 q-mb-md"
        >Nie masz jeszcze żadnych przepisów.</div
      >
      <q-btn
        color="primary"
        icon="add"
        label="Dodaj pierwszy"
        to="/import"
        no-caps
      />
    </div>

    <!-- Lista -->
    <div v-else class="q-gutter-md">
      <q-card
        v-for="recipe in store.recipes"
        :key="recipe.id"
        flat
        bordered
        clickable
        v-ripple
        @click="openRecipe(recipe.id)"
        class="cursor-pointer"
      >
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="text-h6">{{ recipe.title }}</div>
            <div class="text-caption text-grey">
              {{ recipe.servings }} porcji · {{ formatDate(recipe.createdAt) }}
            </div>
          </div>
          <q-badge
            :color="sourceColor(recipe.sourceType)"
            :label="sourceLabel(recipe.sourceType)"
          />
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { useRecipesStore } from "@/stores/recipes";

const store = useRecipesStore();
const router = useRouter();

onMounted(() => {
  // Odśwież tylko gdy dane nieświeże (np. po dodaniu przepisu invalidate()).
  if (!store.loaded) void store.fetchList();
});

function openRecipe(id: number): void {
  void router.push(`/recipe/${id}`);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

const SOURCE_LABELS: Record<string, string> = {
  instagram: "Instagram",
  website: "WWW",
  manual: "Ręcznie"
};

function sourceLabel(type: string): string {
  return SOURCE_LABELS[type] ?? type;
}

function sourceColor(type: string): string {
  return type === "instagram" ? "purple" : type === "website" ? "teal" : "grey";
}
</script>
