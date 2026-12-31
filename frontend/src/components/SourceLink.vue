<template>
  <a
    v-if="url"
    :href="url"
    target="_blank"
    rel="noopener noreferrer"
    class="text-primary inline-block q-py-sm"
  >
    <q-icon name="open_in_new" class="q-mr-xs" />Otwórz przepis na
    {{ hostOf(url) }}
  </a>
</template>

<script setup lang="ts">
import { hostOf } from "@/utils/recipe";

defineProps<{ url: string | null }>();
</script>
