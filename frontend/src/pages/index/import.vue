<template>
  <q-page padding>
    <div class="text-h5 q-mb-md">Dodaj przepis</div>

    <q-stepper v-model="step" flat bordered animated color="primary">
      <!-- KROK 1: źródło + tekst -->
      <q-step :name="1" title="Źródło" icon="link" :done="step > 1">
        <div class="text-subtitle2 q-mb-sm">Zaimportuj z Instagrama</div>
        <q-input
          v-model="igUrl"
          label="Link do posta / reela na Instagramie"
          placeholder="https://www.instagram.com/p/..."
          outlined
          dense
          clearable
          @keyup.enter="doImport"
        >
          <template #append>
            <q-btn
              :loading="importing"
              color="purple"
              icon="download"
              label="Importuj opis"
              no-caps
              dense
              flat
              :disable="!igUrl"
              @click="doImport"
            />
          </template>
        </q-input>

        <div class="row items-center q-my-md text-grey">
          <q-separator class="col" />
          <span class="q-px-md">albo wklej opis ręcznie</span>
          <q-separator class="col" />
        </div>

        <q-input
          v-model="rawText"
          type="textarea"
          label="Opis / tekst przepisu"
          outlined
          autogrow
          input-style="min-height: 160px"
          :hint="`${rawText.length} znaków (min. 10 do ekstrakcji)`"
        />

        <q-stepper-navigation>
          <q-btn
            :loading="extracting"
            :disable="rawText.trim().length < 10"
            color="primary"
            icon="auto_awesome"
            label="Ekstrahuj składniki"
            no-caps
            @click="doExtract"
          />
        </q-stepper-navigation>
      </q-step>

      <!-- KROK 2: przegląd + zapis -->
      <q-step :name="2" title="Przegląd i zapis" icon="edit_note">
        <div class="row q-col-gutter-md q-mb-md">
          <q-input
            v-model="title"
            label="Tytuł przepisu"
            outlined
            dense
            class="col-12 col-sm-8"
            :error="title.trim().length === 0"
            error-message="Tytuł jest wymagany."
          />
          <q-input
            v-model.number="servings"
            type="number"
            label="Porcje"
            outlined
            dense
            min="1"
            class="col-6 col-sm-4"
          />
        </div>

        <IngredientsTable v-model="ingredients" />

        <q-banner
          v-if="sourceType === 'instagram'"
          dense
          class="bg-purple-1 text-purple-9 q-mt-md"
          rounded
        >
          <template #avatar><q-icon name="link" color="purple" /></template>
          Źródło: Instagram — {{ sourceUrl }}
        </q-banner>

        <q-stepper-navigation class="row q-gutter-sm">
          <q-btn
            flat
            color="grey-8"
            icon="arrow_back"
            label="Wstecz"
            no-caps
            @click="step = 1"
          />
          <q-space />
          <q-btn
            :loading="saving"
            :disable="!canSave"
            color="positive"
            icon="save"
            label="ZAPISZ"
            no-caps
            @click="doSave"
          />
        </q-stepper-navigation>
      </q-step>
    </q-stepper>
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import IngredientsTable from "@/components/IngredientsTable.vue";
import {
  api,
  ApiError,
  type IngredientDraft,
  type SourceType
} from "@/services/api";
import { useRecipesStore } from "@/stores/recipes";

const $q = useQuasar();
const router = useRouter();
const store = useRecipesStore();

const step = ref(1);

// KROK 1
const igUrl = ref("");
const rawText = ref("");
const importing = ref(false);
const extracting = ref(false);

// KROK 2
const title = ref("");
const servings = ref(1);
const ingredients = reactive<IngredientDraft[]>([]);
const sourceType = ref<SourceType>("manual");
const sourceUrl = ref<string | undefined>(undefined);
const saving = ref(false);

const canSave = computed(
  () =>
    title.value.trim().length > 0 &&
    ingredients.some(i => i.name.trim().length > 0)
);

async function doImport(): Promise<void> {
  if (!igUrl.value) return;
  importing.value = true;
  try {
    const preview = await api.importPreview(igUrl.value);
    rawText.value = preview.caption;
    sourceType.value = "instagram";
    sourceUrl.value = preview.sourceUrl;
    $q.notify({
      type: "positive",
      message: "Opis zaimportowany. Sprawdź i ekstrahuj składniki."
    });
  } catch (err) {
    // Import IG jest kruchy — każdy błąd to sygnał do ręcznego wklejenia.
    const msg =
      err instanceof ApiError
        ? err.message
        : "Import nie powiódł się. Wklej opis ręcznie.";
    $q.notify({
      type: "warning",
      message: msg,
      caption: "Możesz wkleić opis ręcznie w polu poniżej.",
      timeout: 6000
    });
  } finally {
    importing.value = false;
  }
}

async function doExtract(): Promise<void> {
  if (rawText.value.trim().length < 10) return;
  extracting.value = true;
  try {
    const result = await api.extract(rawText.value);
    title.value = result.title;
    servings.value = result.servings ?? 1;
    ingredients.splice(0, ingredients.length, ...result.ingredients);
    // Gdy nie było importu z IG — źródło ręczne.
    if (sourceType.value !== "instagram") sourceType.value = "manual";
    step.value = 2;
  } catch (err) {
    const msg =
      err instanceof ApiError
        ? err.message
        : "Ekstrakcja nie powiodła się. Spróbuj ponownie.";
    $q.notify({ type: "negative", message: msg });
  } finally {
    extracting.value = false;
  }
}

async function doSave(): Promise<void> {
  if (!canSave.value) return;
  saving.value = true;
  try {
    const cleaned: IngredientDraft[] = ingredients
      .filter(i => i.name.trim().length > 0)
      .map((i, idx) => ({ ...i, name: i.name.trim(), order: idx + 1 }));

    const recipe = await api.save({
      title: title.value.trim(),
      servings: servings.value,
      sourceType: sourceType.value,
      sourceUrl: sourceType.value === "instagram" ? sourceUrl.value : undefined,
      rawText: rawText.value,
      ingredients: cleaned
    });

    store.invalidate(); // lista odświeży się przy wejściu
    $q.notify({ type: "positive", message: `Zapisano: ${recipe.title}` });
    void router.push(`/recipe/${recipe.id}`);
  } catch (err) {
    const msg =
      err instanceof ApiError
        ? err.message
        : "Zapis nie powiódł się. Spróbuj ponownie.";
    $q.notify({ type: "negative", message: msg });
  } finally {
    saving.value = false;
  }
}
</script>
