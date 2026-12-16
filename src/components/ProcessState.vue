<script setup lang="ts">
import { computed } from 'vue'
import type { Snapshot, Status } from '../core/types'

const props = defineProps<{ snapshot: Snapshot | null }>()
const statusLabels: Record<Status, string> = {
  NEW: '未到达',
  READY: '就绪',
  RUNNING: '运行',
  FINISHED: '已完成',
}
const rows = computed(() => {
  const snapshot = props.snapshot
  return snapshot?.processes.map(process => ({
    process,
    transitions: snapshot.transitions.filter(transition => transition.processId === process.id),
  })) ?? []
})
</script>

<template>
  <section class="process-state-panel">
    <h2>进程状态</h2>
    <p v-if="!snapshot" class="hint">请先运行实验</p>
    <div v-else class="process-table-wrap">
    <table>
      <caption>t = {{ snapshot.time }} · 调度后，当前时间单位执行前</caption>
      <thead>
        <tr>
          <th scope="col">进程</th>
          <th scope="col">状态</th>
          <th scope="col">剩余</th>
          <th scope="col">等待</th>
          <th scope="col">进度</th>
          <th scope="col">本时刻转换</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ process, transitions } in rows" :key="process.id" :class="{ changed: transitions.length > 0 }">
          <th scope="row" class="process-id">{{ process.id }}</th>
          <td><span :class="['state', process.status]">{{ statusLabels[process.status] }}</span></td>
          <td>{{ process.remaining }}</td>
          <td>{{ process.waiting }}</td>
          <td>
            <span class="progress-value">{{ process.executed }} / {{ process.burst }}</span>
            <progress :value="process.executed" :max="process.burst" :aria-label="`${process.id} 执行进度`" />
          </td>
          <td>
            <ul v-if="transitions.length" :key="snapshot.time" class="changes" role="list">
              <li v-for="(transition, index) in transitions" :key="index">
                <strong>{{ transition.from }} → {{ transition.to }}</strong>
                <span class="change-reason">{{ transition.reason }}</span>
              </li>
            </ul>
            <span v-else class="hint" aria-label="无转换">—</span>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
  </section>
</template>

<style scoped>
caption {
  margin-bottom: 6px;
  color: #526781;
  font-size: 12px;
  text-align: left;
}

th[scope="col"] {
  white-space: nowrap;
}

.process-id {
  color: #203047;
  overflow-wrap: anywhere;
}

.changed {
  background: #edf5ff;
}

.state,
.progress-value {
  font-size: 12px;
  white-space: nowrap;
}

.progress-value {
  display: block;
  font-variant-numeric: tabular-nums;
}

progress {
  display: block;
  width: 60px;
}

.changes {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  color: #204e8b;
  font-size: 12px;
  list-style: none;
  animation: highlight 200ms ease-out;
}

.change-reason {
  display: block;
  color: #435a74;
}

@keyframes highlight {
  from { background: #cfe3ff; }
  to { background: transparent; }
}

@media (prefers-reduced-motion: reduce) {
  .changes {
    animation: none;
  }
}
.process-table-wrap { max-height:265px; overflow:auto; scrollbar-gutter:stable; overscroll-behavior:contain; }
.process-table-wrap table { min-width:460px; }
.state { display:inline-block; padding:3px 7px; border-radius:999px; }
.state.NEW { background:#edf1f5; }
.state.READY { background:#fff1d6; }
.state.RUNNING { background:#e5efff; }
.state.FINISHED { background:#e2f3ea; }
</style>
