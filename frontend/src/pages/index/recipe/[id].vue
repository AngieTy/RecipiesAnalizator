<template>
  <q-page padding>
    <q-btn
      flat
      dense
      no-caps
      icon="arrow_back"
      label="Przepisy"
      to="/"
      class="q-mb-md"
    />

    <div v-if="loading" class="q-gutter-md">
      <q-skeleton type="text" width="60%" class="text-h4" />
      <q-skeleton type="rect" height="200px" />
    </div>

    <q-banner v-else-if="error" class="bg-red-1 text-red-9" rounded>
      <template #avatar><q-icon name="error" color="negative" /></template>
      {{ error }}
    </q-banner>

    <template v-else-if="recipe">
      <div class="row items-center justify-between q-mb-xs">
        <div class="text-h4">{{ recipe.title }}</div>
        <q-badge
          :color="sourceColor(recipe.sourceType)"
          :label="sourceLabel(recipe.sourceType)"
        />
      </div>
      <div class="text-caption text-grey q-mb-md">
        {{ recipe.servings }} porcji · dodano {{ formatDate(recipe.createdAt) }}
        <template v-if="recipe.sourceUrl">
          ·
          <a :href="recipe.sourceUrl" target="_blank" rel="noopener">źródło</a>
        </template>
      </div>

      <!-- Składniki (tylko odczyt) -->
      <q-card flat bordered class="q-mb-md">
        <q-card-section>
          <div class="text-subtitle1 q-mb-sm">
            Składniki ({{ recipe.ingredients.length }})
          </div>
          <div class="ingredients-scroll">
            <q-markup-table flat dense class="ingredients-table">
              <thead>
                <tr>
                  <th class="text-left" style="width: 32px">#</th>
                  <th class="text-left">Nazwa</th>
                  <th class="text-left">Marka</th>
                  <th class="text-right">Ilość</th>
                  <th class="text-left">Jedn.</th>
                  <th class="text-right">Gramy</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ing in recipe.ingredients" :key="ing.id">
                  <td class="text-grey">{{ ing.order }}</td>
                  <td>{{ ing.name }}</td>
                  <td>{{ ing.brand ?? "—" }}</td>
                  <td class="text-right">{{ ing.amount ?? "—" }}</td>
                  <td>{{ ing.unit ?? "—" }}</td>
                  <td class="text-right">
                    {{
                      ing.amountInGrams != null ? `${ing.amountInGrams} g` : "—"
                    }}
                  </td>
                </tr>
              </tbody>
            </q-markup-table>
          </div>
        </q-card-section>
      </q-card>

      <!-- Oryginalny tekst -->
      <q-expansion-item
        v-if="recipe.rawText"
        icon="notes"
        label="Oryginalny tekst"
        header-class="text-grey-8"
        bordered
        class="rounded-borders"
      >
        <q-card flat bordered>
          <q-card-section class="text-body2" style="white-space: pre-wrap">
            {{ recipe.rawText }}
          </q-card-section>
        </q-card>
      </q-expansion-item>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { api, ApiError, type RecipeDetail } from "@/services/api";

const route = useRoute();
const recipe = ref<RecipeDetail | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

onMounted(async () => {
  // Cast: typed-router generuje typy tras dopiero przy quasar dev/build; tu
  // czytamy param bezpiecznie niezależnie od stanu generacji.
  const id = Number((route.params as Record<string, string>).id);
  if (!Number.isInteger(id) || id <= 0) {
    error.value = "Nieprawidłowy identyfikator przepisu.";
    loading.value = false;
    return;
  }
  try {
    recipe.value = await api.get(id);
  } catch (err) {
    error.value =
      err instanceof ApiError ? err.message : "Nie udało się pobrać przepisu.";
  } finally {
    loading.value = false;
  }
});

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

<style scoped>
.ingredients-scroll {
  overflow-x: auto;
}
.ingredients-table {
  min-width: 560px;
}
</style>
