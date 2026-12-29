<template>
  <q-layout view="hHh lpR fFf">
    <q-header>
      <q-toolbar>
        <q-btn
          flat
          no-caps
          to="/"
          icon="menu_book"
          label="Przepisy"
          class="text-weight-bold"
        />
        <q-space />
        <q-btn flat round to="/trash" icon="delete_outline" aria-label="Kosz" />
        <q-btn flat round to="/add" icon="add" aria-label="Dodaj przepis" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>
