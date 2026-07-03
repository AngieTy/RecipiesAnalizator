<template>
  <div>
    <div class="text-subtitle2 q-mb-sm text-grey-8">
      Składniki ({{ model.length }})
    </div>

    <div class="ingredients-scroll">
      <q-markup-table flat bordered dense class="ingredients-table">
        <thead>
          <tr>
            <th class="text-left" style="width: 32px">#</th>
            <th class="text-left" style="min-width: 160px">Nazwa</th>
            <th class="text-left" style="min-width: 110px">Marka</th>
            <th class="text-right" style="width: 90px">Ilość</th>
            <th class="text-left" style="width: 100px">Jedn.</th>
            <th class="text-right" style="width: 90px">Gramy</th>
            <th style="width: 40px"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(ing, idx) in model" :key="idx">
            <td class="text-grey">{{ idx + 1 }}</td>
            <td>
              <q-input
                v-model="ing.name"
                dense
                borderless
                placeholder="nazwa"
              />
            </td>
            <td>
              <q-input
                :model-value="ing.brand ?? ''"
                @update:model-value="ing.brand = str($event) || undefined"
                dense
                borderless
                placeholder="—"
              />
            </td>
            <td>
              <q-input
                :model-value="ing.amount ?? null"
                @update:model-value="ing.amount = num($event)"
                type="number"
                dense
                borderless
                input-class="text-right"
                placeholder="—"
              />
            </td>
            <td>
              <q-input
                :model-value="ing.unit ?? ''"
                @update:model-value="ing.unit = str($event) || undefined"
                dense
                borderless
                placeholder="—"
              />
            </td>
            <td>
              <q-input
                :model-value="ing.amountInGrams ?? null"
                @update:model-value="ing.amountInGrams = num($event)"
                type="number"
                dense
                borderless
                input-class="text-right"
                placeholder="—"
              />
            </td>
            <td class="text-center">
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="close"
                color="grey-6"
                @click="removeRow(idx)"
              >
                <q-tooltip>Usuń składnik</q-tooltip>
              </q-btn>
            </td>
          </tr>
        </tbody>
      </q-markup-table>
    </div>

    <q-btn
      flat
      dense
      no-caps
      icon="add"
      label="Dodaj składnik"
      color="primary"
      class="q-mt-sm"
      @click="addRow"
    />
  </div>
</template>

<script setup lang="ts">
import type { IngredientDraft } from "@/services/api";

// Edytowalna dwustronnie lista składników. Rodzic trzyma reaktywną tablicę —
// edytujemy pola in place, order przeliczamy przy add/remove.
const model = defineModel<IngredientDraft[]>({ required: true });

function str(v: string | number | null): string {
  return v == null ? "" : String(v).trim();
}

function num(v: string | number | null): number | undefined {
  if (v === "" || v == null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function reorder(): void {
  model.value.forEach((ing, i) => {
    ing.order = i + 1;
  });
}

function addRow(): void {
  model.value.push({ name: "", order: model.value.length + 1 });
}

function removeRow(idx: number): void {
  model.value.splice(idx, 1);
  reorder();
}
</script>

<style scoped>
.ingredients-scroll {
  overflow-x: auto;
}
.ingredients-table {
  min-width: 640px;
}
</style>
