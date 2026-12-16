<script setup lang="ts">
import { computed } from 'vue'
import type { Snapshot } from '../core/types'

const props = defineProps<{ snapshot: Snapshot | null }>()
const processesById = computed(() => new Map(
  props.snapshot?.processes.map(process => [process.id, process]),
))
</script>

<template>
  <section class="queue-panel">
    <h2>就绪队列 <small v-if="snapshot" class="queue-count">{{ snapshot.readyQueue.length }}</small></h2>
    <p v-if="!snapshot" class="hint">请先运行实验</p>
    <p v-else-if="snapshot.readyQueue.length === 0" class="queue-empty">队列为空</p>
    <ol v-else class="queue" role="list">
      <li v-for="(id, index) in snapshot.readyQueue" :key="id" class="queue-entry">
        <span class="position">{{ index + 1 }}</span>
        <strong class="process-id">{{ id }}</strong>
        <span class="remaining">剩余 {{ processesById.get(id)?.remaining }}</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.queue {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.queue-entry {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 2px 8px;
  padding: 6px 10px;
  border: 1px solid #e2c893;
  border-radius: 6px;
  background: #fff8e9;
}

.position {
  font-variant-numeric: tabular-nums;
  color: #775310;
}

.process-id {
  overflow-wrap: anywhere;
}

.remaining {
  grid-column: 2;
  font-size: 12px;
  color: #684b18;
}

.queue-empty {
  margin: 0;
  padding: 10px 12px;
  border: 1px dashed #b9c7d7;
  border-radius: 6px;
  color: #526781;
  background: #f4f6f9;
}
.queue { max-height:180px; overflow-y:auto; scrollbar-gutter:stable; overscroll-behavior:contain; }
.queue-count { font:600 12px/1.5 system-ui,sans-serif; color:#895b13; background:#fff1d6; padding:2px 8px; border-radius:999px; }
</style>
