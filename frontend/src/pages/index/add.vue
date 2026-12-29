<template>
  <q-page class="page">
    <h1 class="page-title q-mb-md">Dodaj przepis</h1>
    <q-form @submit="submit">
      <q-input
        v-model="input"
        type="textarea"
        outlined
        autogrow
        autofocus
        bg-color="white"
        label="Link z Instagrama albo tekst przepisu"
        hint="Możesz wkleić link i tekst razem. Link zapisze się jako źródło."
        input-style="min-height: 120px"
      />
      <q-btn
        type="submit"
        color="primary"
        unelevated
        no-caps
        size="lg"
        label="Zapisz i odczytaj"
        class="full-width q-mt-lg"
        :loading="saving"
        :disable="!input.trim()"
      />
    </q-form>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRoute, useRouter } from "vue-router";
import { api, errorMessage } from "@/services/api";
import { parseSource } from "@/utils/recipe";

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const input = ref("");
const saving = ref(false);

async function submit(): Promise<void> {
  if (saving.value || !input.value.trim()) return;
  saving.value = true;
  try {
    const recipe = await api.create(parseSource(input.value));
    // replace: „wstecz" z przepisu ma prowadzić do listy, a nie tutaj.
    await router.replace(`/recipe/${recipe.id}`);
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  } finally {
    saving.value = false;
  }
}

// „Udostępnij" w Androidzie otwiera tę stronę z treścią w adresie.
onMounted(() => {
  const { url, text, title } = route.query;
  const shared = [url, text, title].filter(v => typeof v === "string" && v);
  if (!shared.length) return;
  input.value = shared.join("\n");
  void submit();
});
</script>
