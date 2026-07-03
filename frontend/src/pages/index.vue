<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-toolbar-title class="row items-center no-wrap">
          <q-icon name="restaurant_menu" size="26px" class="q-mr-sm" />
          <span class="cursor-pointer" @click="router.push('/')">
            Recipe Analyzer
          </span>
        </q-toolbar-title>

        <q-btn flat no-caps icon="list" label="Przepisy" :to="'/'" exact />
        <q-btn flat no-caps icon="add" label="Dodaj" :to="'/import'" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";

const router = useRouter();
</script>
