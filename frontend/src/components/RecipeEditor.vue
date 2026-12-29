<template>
  <q-form greedy @submit="emit('save', toInput())">
    <h1 class="page-title">
      {{ recipe.status === "review" ? "Sprawdź przepis" : "Edytuj przepis" }}
    </h1>
    <p v-if="recipe.status === 'review'" class="muted q-mb-none">
      Gramy przeliczone ze szklanek, łyżek i sztuk to szacunki.
    </p>
    <SourceLink :url="recipe.sourceUrl" />

    <q-expansion-item v-if="recipe.rawText" label="Oryginalny tekst" dense>
      <div class="raw-text q-pa-md bg-white">{{ recipe.rawText }}</div>
    </q-expansion-item>

    <div class="fields q-mt-md">
      <q-input
        v-model="form.title"
        class="wide"
        outlined
        bg-color="white"
        label="Nazwa"
        :rules="[v => !!v?.trim() || 'Podaj nazwę']"
        hide-bottom-space
      />
      <q-input
        v-model="form.pan"
        class="wide"
        outlined
        bg-color="white"
        label="Forma"
        placeholder="np. tortownica 24 cm"
      />
      <q-input
        v-model="form.ovenTempC"
        outlined
        bg-color="white"
        type="number"
        min="1"
        step="1"
        label="Temperatura"
        suffix="°C"
      />
      <q-input
        v-model="form.ovenMode"
        outlined
        bg-color="white"
        label="Tryb"
        placeholder="np. termoobieg"
      />
      <q-input
        v-model="form.bakeMinutes"
        outlined
        bg-color="white"
        type="number"
        min="1"
        step="1"
        label="Czas pieczenia"
        suffix="min"
      />
      <q-input
        v-model="form.servings"
        outlined
        bg-color="white"
        type="number"
        min="1"
        step="1"
        label="Porcje"
      />
    </div>

    <h2 class="section-title">Składniki</h2>
    <div v-for="(section, s) in form.sections" :key="section.key" class="part">
      <q-input
        v-model="section.name"
        dense
        label="Część wypieku"
        placeholder="np. spód, masa"
        input-class="text-weight-bold"
      />
      <div v-for="(ing, i) in section.items" :key="ing.key" class="ingredient">
        <q-input
          v-model="ing.name"
          class="name"
          dense
          outlined
          label="Składnik"
          :rules="[v => !!v?.trim() || 'Podaj nazwę lub usuń składnik']"
          hide-bottom-space
        />
        <q-btn
          flat
          round
          color="secondary"
          icon="close"
          :aria-label="`Usuń składnik ${ing.name}`"
          @click="removeIngredient(s, i)"
        />
        <div class="amounts">
          <q-input
            v-model="ing.amount"
            dense
            outlined
            type="number"
            min="0"
            step="any"
            label="Ilość"
          />
          <q-input v-model="ing.unit" dense outlined label="Miara" />
          <q-input
            v-model="ing.grams"
            dense
            outlined
            type="number"
            min="0"
            step="any"
            label="Gramy"
          />
          <q-input v-model="ing.brand" dense outlined label="Marka" />
        </div>
      </div>
      <q-btn
        flat
        no-caps
        color="primary"
        icon="add"
        label="Dodaj składnik"
        @click="section.items.push(blankIngredient())"
      />
    </div>
    <q-btn
      flat
      no-caps
      color="primary"
      icon="playlist_add"
      label="Dodaj część wypieku"
      @click="form.sections.push(blankSection())"
    />

    <h2 class="section-title">Przygotowanie</h2>
    <q-input
      v-model="form.steps"
      type="textarea"
      outlined
      autogrow
      bg-color="white"
      label="Kroki"
      hint="Każdy krok w osobnej linii"
      input-style="min-height: 120px"
    />

    <h2 class="section-title">Tagi i notatki</h2>
    <q-select
      v-model="form.tags"
      outlined
      bg-color="white"
      label="Tagi"
      hint="Wybierz z listy albo wpisz własny i naciśnij Enter"
      multiple
      use-chips
      use-input
      hide-dropdown-icon
      input-debounce="0"
      :options="tagOptions"
      @filter="filterTags"
      @new-value="addTag"
      @blur="addPendingTag"
      @input-value="pendingTag = $event"
    />
    <q-input
      v-model="form.notes"
      type="textarea"
      outlined
      autogrow
      bg-color="white"
      class="q-mt-md"
      label="Moje notatki"
      placeholder="np. następnym razem mniej cukru"
    />

    <q-btn
      type="submit"
      color="primary"
      unelevated
      no-caps
      size="lg"
      label="Zapisz przepis"
      class="full-width q-mt-lg"
      :loading="saving"
    />
    <div class="row justify-between q-mt-md">
      <q-btn
        flat
        no-caps
        color="secondary"
        :label="recipe.status === 'review' ? 'Dokończę później' : 'Anuluj'"
        @click="emit('cancel')"
      />
      <q-btn
        flat
        no-caps
        color="negative"
        icon="delete_outline"
        label="Usuń"
        @click="emit('remove')"
      />
    </div>
  </q-form>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import SourceLink from "@/components/SourceLink.vue";
import {
  api,
  type Ingredient,
  type Recipe,
  type RecipeInput
} from "@/services/api";
import { fold, toSections } from "@/utils/recipe";

const { recipe } = defineProps<{ recipe: Recipe; saving: boolean }>();
const emit = defineEmits<{
  save: [input: RecipeInput];
  cancel: [];
  remove: [];
}>();

// Pola formularza trzymają teksty, a toInput() zamienia je na liczby i null.
type Field = string | number | null;
interface IngredientForm {
  key: number;
  name: string;
  brand: Field;
  amount: Field;
  unit: Field;
  grams: Field;
}
interface SectionForm {
  key: number;
  name: string;
  items: IngredientForm[];
}

let nextKey = 0;
const toForm = (ing: Ingredient): IngredientForm => ({
  key: nextKey++,
  name: ing.name,
  brand: ing.brand,
  amount: ing.amount,
  unit: ing.unit,
  grams: ing.grams
});
const blankIngredient = (): IngredientForm => ({
  key: nextKey++,
  name: "",
  brand: null,
  amount: null,
  unit: null,
  grams: null
});
const blankSection = (): SectionForm => ({
  key: nextKey++,
  name: "",
  items: [blankIngredient()]
});

const form = reactive({
  title: recipe.title ?? "",
  pan: recipe.pan as Field,
  ovenTempC: recipe.ovenTempC as Field,
  ovenMode: recipe.ovenMode as Field,
  bakeMinutes: recipe.bakeMinutes as Field,
  servings: recipe.servings as Field,
  notes: recipe.notes as Field,
  steps: recipe.steps.join("\n"),
  tags: recipe.tags.map(t => t.name),
  sections: toSections(recipe.ingredients).map((s): SectionForm => ({
    key: nextKey++,
    name: s.name,
    items: s.items.map(toForm)
  }))
});

const text = (v: Field) => String(v ?? "").trim() || null;
const number = (v: Field) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return n > 0 ? n : null;
};
const integer = (v: Field) => {
  const n = number(v);
  return n === null ? null : Math.round(n) || null;
};

function toInput(): RecipeInput {
  return {
    title: form.title.trim(),
    pan: text(form.pan),
    ovenTempC: integer(form.ovenTempC),
    ovenMode: text(form.ovenMode),
    bakeMinutes: integer(form.bakeMinutes),
    servings: integer(form.servings),
    notes: text(form.notes),
    steps: form.steps
      .split("\n")
      .map(s => s.trim())
      .filter(Boolean),
    tags: [...form.tags],
    ingredients: form.sections.flatMap(s =>
      s.items.map(ing => ({
        section: text(s.name),
        name: ing.name.trim(),
        brand: text(ing.brand),
        amount: number(ing.amount),
        unit: text(ing.unit),
        grams: number(ing.grams)
      }))
    )
  };
}

const initial = JSON.stringify(toInput());
defineExpose({ isDirty: () => JSON.stringify(toInput()) !== initial });

function removeIngredient(s: number, i: number): void {
  const section = form.sections[s];
  section?.items.splice(i, 1);
  if (section?.items.length === 0) form.sections.splice(s, 1);
}

// ─── Tagi ────────────────────────────────────────────────────────────────

const knownTags = ref<string[]>([]);
const tagOptions = ref<string[]>([]);
const pendingTag = ref("");

onMounted(async () => {
  // Bez podpowiedzi nadal można wpisać własny tag.
  knownTags.value = await api
    .tags()
    .then(tags => tags.map(t => t.name))
    .catch(() => []);
});

function filterTags(value: string, update: (fn: () => void) => void): void {
  update(() => {
    tagOptions.value = knownTags.value.filter(t =>
      fold(t).includes(fold(value))
    );
  });
}

function pushTag(value: string): void {
  const name = value.trim().replace(/^#+/, "").trim().toLowerCase();
  if (name && !form.tags.includes(name)) form.tags.push(name);
}

function addTag(value: string, done: () => void): void {
  pushTag(value);
  done();
}

// Na telefonie łatwo pominąć Enter, więc wpisany tag nie może przepaść.
function addPendingTag(): void {
  pushTag(pendingTag.value);
  pendingTag.value = "";
}
</script>

<style scoped>
.fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.wide {
  grid-column: 1 / -1;
}
.part {
  background: white;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 4px;
  padding: 8px 12px;
  margin-bottom: 12px;
}
.ingredient {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px 4px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.12);
}
.amounts {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 480px) {
  .amounts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
