<template>
  <h1 class="page-title">{{ displayTitle(recipe) }}</h1>
  <SourceLink :url="recipe.sourceUrl" />

  <q-banner rounded class="bg-red-1 text-negative q-my-md">
    {{ recipe.readError ?? "Przepis nie jest jeszcze odczytany." }}
  </q-banner>

  <q-input
    v-model="text"
    type="textarea"
    outlined
    autogrow
    bg-color="white"
    label="Wklej tekst przepisu"
    input-style="min-height: 160px"
  />
  <q-btn
    color="primary"
    unelevated
    no-caps
    size="lg"
    label="Odczytaj wklejony tekst"
    class="full-width q-mt-md"
    :disable="text.trim().length < 10"
    @click="emit('read', text)"
  />

  <div class="row justify-between q-mt-md">
    <q-btn
      flat
      no-caps
      color="primary"
      icon="refresh"
      label="Spróbuj ponownie"
      @click="emit('read')"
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
import { ref } from "vue";
import SourceLink from "@/components/SourceLink.vue";
import type { Recipe } from "@/services/api";
import { displayTitle } from "@/utils/recipe";

const props = defineProps<{ recipe: Recipe }>();
const emit = defineEmits<{ read: [text?: string]; remove: [] }>();

const text = ref(props.recipe.rawText ?? "");
</script>
