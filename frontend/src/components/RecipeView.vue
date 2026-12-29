<template>
  <h1 class="page-title">{{ displayTitle(recipe) }}</h1>
  <SourceLink :url="recipe.sourceUrl" />

  <dl v-if="facts.length" class="facts">
    <div v-for="[label, value] in facts" :key="label">
      <dt>{{ label }}</dt>
      <dd>{{ value }}</dd>
    </div>
  </dl>

  <q-toggle
    v-if="canKeepAwake"
    :model-value="awake"
    label="Nie wygaszaj ekranu"
    @update:model-value="setAwake"
  />

  <q-banner v-if="recipe.notes" rounded class="bg-amber-1 q-mt-md">
    <strong>Moje notatki</strong>
    <div class="raw-text">{{ recipe.notes }}</div>
  </q-banner>

  <h2 class="section-title">Składniki</h2>
  <template v-for="(section, s) in sections" :key="s">
    <h3 v-if="section.name" class="part">{{ section.name }}</h3>
    <q-list class="bg-white rounded-borders" separator bordered>
      <q-item v-for="(ing, i) in section.items" :key="i" tag="label">
        <q-item-section side>
          <q-checkbox v-model="done" :val="`i${s}-${i}`" />
        </q-item-section>
        <q-item-section
          class="big"
          :class="{ done: done.includes(`i${s}-${i}`) }"
        >
          <span>
            {{ ing.name }}
            <span v-if="ing.brand" class="muted">({{ ing.brand }})</span>
          </span>
        </q-item-section>
        <q-item-section side class="big text-right text-dark">
          <strong>{{ formatQuantity(ing).main }}</strong>
          <span v-if="formatQuantity(ing).grams" class="muted grams">
            {{ formatQuantity(ing).grams }}
          </span>
        </q-item-section>
      </q-item>
    </q-list>
  </template>

  <template v-if="recipe.steps.length">
    <h2 class="section-title">Przygotowanie</h2>
    <q-list class="bg-white rounded-borders" separator bordered>
      <q-item v-for="(step, i) in recipe.steps" :key="i" tag="label">
        <q-item-section side top>
          <q-checkbox v-model="done" :val="`s${i}`" />
        </q-item-section>
        <q-item-section
          class="big q-py-sm"
          :class="{ done: done.includes(`s${i}`) }"
        >
          {{ step }}
        </q-item-section>
      </q-item>
    </q-list>
  </template>

  <div v-if="recipe.tags.length" class="q-mt-lg">
    <q-chip v-for="tag in recipe.tags" :key="tag.id" color="grey-3">
      {{ tag.name }}
    </q-chip>
  </div>

  <q-expansion-item
    v-if="recipe.rawText"
    label="Oryginalny tekst"
    class="q-mt-md"
  >
    <div class="raw-text q-pa-md">{{ recipe.rawText }}</div>
  </q-expansion-item>

  <div class="row justify-between q-mt-lg">
    <q-btn
      outline
      no-caps
      color="primary"
      icon="edit"
      label="Edytuj"
      @click="emit('edit')"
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
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import SourceLink from "@/components/SourceLink.vue";
import type { Recipe } from "@/services/api";
import {
  displayTitle,
  formatQuantity,
  formatServings,
  toSections
} from "@/utils/recipe";

const { recipe } = defineProps<{ recipe: Recipe }>();
const emit = defineEmits<{ edit: []; remove: [] }>();

const sections = computed(() => toSections(recipe.ingredients));
const done = ref<string[]>([]);

const facts = computed(() =>
  (
    [
      ["Forma", recipe.pan],
      [
        "Piekarnik",
        [recipe.ovenTempC && `${recipe.ovenTempC}°C`, recipe.ovenMode]
          .filter(Boolean)
          .join(", ")
      ],
      ["Czas", recipe.bakeMinutes && `${recipe.bakeMinutes} min`],
      ["Ilość", recipe.servings && formatServings(recipe.servings)]
    ] as const
  ).filter(([, value]) => value)
);

// Blokada wygaszania znika, gdy karta traci widoczność, więc trzeba ją ponowić.
const canKeepAwake = "wakeLock" in navigator;
const awake = ref(false);
let lock: WakeLockSentinel | null = null;

async function setAwake(on: boolean): Promise<void> {
  awake.value = on;
  if (!on) {
    await lock?.release();
    lock = null;
    return;
  }
  try {
    lock = await navigator.wakeLock.request("screen");
  } catch {
    awake.value = false;
  }
}

function renewLock(): void {
  if (awake.value && document.visibilityState === "visible") {
    void setAwake(true);
  }
}
onMounted(() => document.addEventListener("visibilitychange", renewLock));
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", renewLock);
  void lock?.release();
});
</script>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 12px;
  margin: 8px 0;
}
.facts dt {
  color: #6b5a62;
}
.facts dd {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
}
.part {
  margin: 16px 0 6px;
  font-size: 1rem;
  line-height: 1.4;
  font-weight: 700;
  color: #a3214f;
}
.part::first-letter {
  text-transform: uppercase;
}
.big {
  font-size: 1.1rem;
  line-height: 1.45;
}
.grams {
  font-size: 0.95rem;
}
.done {
  text-decoration: line-through;
  color: #6b5a62;
}
</style>
