<template>
  <q-page class="page">
    <p v-if="error" class="text-negative">{{ error }}</p>

    <div v-else-if="!recipe" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="40px" />
    </div>

    <div v-else-if="reading" class="text-center q-py-xl" role="status">
      <q-spinner color="primary" size="48px" />
      <p class="text-subtitle1 text-weight-bold q-mt-md q-mb-xs">
        Odczytuję przepis
      </p>
      <p class="muted">
        Zwykle trwa to kilkanaście sekund.
        <template v-if="recipe.sourceUrl">Link jest już zapisany.</template>
      </p>
    </div>

    <RecipeFailed
      v-else-if="recipe.status === 'failed' || recipe.status === 'reading'"
      :recipe
      @read="read"
      @remove="remove"
    />

    <RecipeEditor
      v-else-if="recipe.status === 'review' || editing"
      ref="editor"
      :recipe
      :saving
      @save="save"
      @cancel="stopEditing"
      @remove="remove"
    />

    <RecipeView
      v-else
      :recipe
      @edit="router.push({ query: { edit: '1' } })"
      @remove="remove"
    />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { Dialog, useQuasar } from "quasar";
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter
} from "vue-router";
import RecipeEditor from "@/components/RecipeEditor.vue";
import RecipeFailed from "@/components/RecipeFailed.vue";
import RecipeView from "@/components/RecipeView.vue";
import {
  api,
  errorMessage,
  type Recipe,
  type RecipeInput
} from "@/services/api";

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const id = Number((route.params as { id: string }).id);

const recipe = ref<Recipe | null>(null);
const error = ref<string | null>(null);
const reading = ref(false);
const saving = ref(false);
const editor = useTemplateRef("editor");
// Edycja jest w adresie, żeby „wstecz" w telefonie zamykało formularz.
const editing = computed(() => route.query.edit === "1");
let leaveFreely = false;

onMounted(async () => {
  try {
    recipe.value = await api.get(id);
  } catch (err) {
    error.value = errorMessage(err);
    return;
  }
  if (recipe.value.status === "reading") await read();
});

async function read(text?: string): Promise<void> {
  reading.value = true;
  try {
    recipe.value = await api.read(id, text);
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  } finally {
    reading.value = false;
  }
}

async function save(input: RecipeInput): Promise<void> {
  saving.value = true;
  try {
    const saved = await api.save(id, input);
    leaveFreely = true;
    await stopEditing();
    recipe.value = saved;
    $q.notify({ type: "positive", message: "Zapisano." });
    window.scrollTo(0, 0);
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  } finally {
    saving.value = false;
    leaveFreely = false;
  }
}

async function stopEditing(): Promise<void> {
  if (editing.value) await router.replace({ query: {} });
  else if (!leaveFreely) await router.push("/");
}

async function remove(): Promise<void> {
  try {
    await api.remove(id);
    leaveFreely = true;
    await router.replace("/");
    $q.notify({
      message: "Przepis jest w koszu.",
      actions: [
        {
          label: "Cofnij",
          noCaps: true,
          color: "white",
          handler: () => void undoRemove()
        }
      ]
    });
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  }
}

async function undoRemove(): Promise<void> {
  try {
    await api.restore(id);
    await router.push(`/recipe/${id}`);
  } catch (err) {
    $q.notify({ type: "negative", message: errorMessage(err) });
  }
}

/** Pyta tylko wtedy, gdy coś zostało zmienione. */
function confirmLeave(): true | Promise<boolean> {
  if (leaveFreely || !editor.value?.isDirty()) return true;
  return new Promise(resolve => {
    Dialog.create({
      title: "Porzucić zmiany?",
      message: "Poprawki w tym przepisie nie są zapisane.",
      cancel: { label: "Wróć do edycji", flat: true, noCaps: true },
      ok: { label: "Porzuć", color: "negative", unelevated: true, noCaps: true }
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
}
onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);
</script>
