<script setup lang="ts">
import { computed } from 'vue'
import type { Snapshot } from '../core/types'

const props = defineProps<{ snapshot: Snapshot | null }>()
const running = computed(() => props.snapshot?.processes.find(
  process => process.id === props.snapshot?.running,
))
const dispatched = computed(() => props.snapshot?.transitions.some(
  transition => transition.processId === running.value?.id && transition.to === 'RUNNING',
))
</script>

<template>
  <section class="cpu-panel">
    <h2>CPU 当前运行进程</h2>
    <p v-if="!snapshot" class="hint">请先运行实验</p>
    <div v-else-if="running" class="cpu-slot" :class="{ dispatched }">
      <div class="cpu-heading">
        <strong class="big">{{ running.id }}</strong>
        <span v-if="dispatched" class="dispatch-label">本时刻获得 CPU</span>
      </div>
      <progress :value="running.executed" :max="running.burst" :aria-label="`${running.id} 执行进度`" />
      <p class="cpu-progress">已执行 {{ running.executed }} / {{ running.burst }} · 剩余 {{ running.remaining }}</p>
      <p class="quantum-readout">{{ snapshot.remainingQuantum !== null ? `剩余时间片：${snapshot.remainingQuantum}` : '非时间片调度' }}</p>
    </div>
    <div v-else class="cpu-slot idle">
      <strong class="big">Idle</strong>
      <p class="cpu-progress">{{ snapshot.finished ? '全部进程已完成' : '当前没有可运行进程' }}</p>
    </div>
  </section>
</template>

<style scoped>
.cpu-slot {
  padding: 10px 12px;
  border: 1px solid #c6d9ee;
  border-radius: 6px;
  background: #f0f6fd;
}

.cpu-slot.dispatched {
  border-color: #245eaa;
}

.cpu-slot.idle {
  border-color: #dce3ed;
  background: #f4f6f9;
}

.idle strong {
  color: #526781;
}

.cpu-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 8px;
}

.big {
  overflow-wrap: anywhere;
}

.dispatch-label,
.cpu-progress {
  color: #435a74;
  font-size: 12px;
}

.cpu-progress {
  margin: 2px 0 0;
}

progress {
  width: 100%;
}
.cpu-slot { min-height:134px; border-radius:10px; }
.quantum-readout { color:#245eaa; font-size:12px; font-weight:600; margin:6px 0 0; }
</style>
