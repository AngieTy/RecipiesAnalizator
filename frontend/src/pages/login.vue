<template>
  <main class="page">
    <h1 class="page-title q-mb-md">Moje przepisy</h1>
    <q-form @submit="submit">
      <q-input
        v-model="password"
        type="password"
        name="password"
        autocomplete="current-password"
        outlined
        autofocus
        bg-color="white"
        label="Hasło"
        :error="!!error"
        :error-message="error"
        @update:model-value="error = ''"
      />
      <q-btn
        type="submit"
        color="primary"
        unelevated
        no-caps
        size="lg"
        label="Zaloguj się"
        class="full-width q-mt-md"
        :loading="sending"
        :disable="!password"
      />
    </q-form>
  </main>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, errorMessage } from "@/services/api";

const route = useRoute();
const router = useRouter();
const password = ref("");
const error = ref("");
const sending = ref(false);

async function submit(): Promise<void> {
  if (sending.value || !password.value) return;
  sending.value = true;
  try {
    await api.login(password.value);
    const { next } = route.query;
    await router.replace(
      typeof next === "string" && next.startsWith("/") ? next : "/"
    );
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    sending.value = false;
  }
}
</script>
