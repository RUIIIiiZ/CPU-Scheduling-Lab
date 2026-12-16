<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Snapshot } from '../core/types'
import { buildEventStream, isKeyEvent } from '../utils/scheduleEvents'

/**
 * 调度事件与状态转换日志（成员五）。
 *
 * 输入是「截至当前回放时刻」的快照切片，日志因此随回放索引增长或截断，
 * 不会把未来的事件提前显示，也不修改任何快照。
 * 每个时刻至少一条记录，明确区分「继续运行」与「实际发生的新调度」。
 */
const props = defineProps<{ history: Snapshot[] }>()

const onlyKey = ref(false)
const scroller = ref<HTMLElement | null>(null)

const currentTime = computed(() => props.history.at(-1)?.time ?? 0)
const allRows = computed(() => buildEventStream(props.history, currentTime.value))
const rows = computed(() => (onlyKey.value ? allRows.value.filter(isKeyEvent) : allRows.value))
const omitted = computed(() => allRows.value.length - rows.value.length)
const counts = computed(() => {
  const base = { arrival: 0, dispatch: 0, switch: 0, finish: 0, continue: 0, idle: 0, end: 0 }
  for (const row of allRows.value) base[row.tone]++
  return base
})

const TONE_LABEL: Record<string, string> = {
  arrival: '到达',
  dispatch: '获得CPU',
  switch: '让出CPU',
  finish: '完成',
  continue: '继续',
  idle: '空闲',
  end: '结束',
}

watch(
  currentTime,
  async () => {
    await nextTick()

    const container = scroller.value
    if (!container) return

    container.scrollTop = container.scrollHeight
  },
  { immediate: true },
)
</script>

<template>
  <section class="panel log">
    <div class="panel-head">
      <h2>调度事件日志</h2>
      <label class="filter">
        <input v-model="onlyKey" type="checkbox" />
        只看关键事件
      </label>
    </div>

    <ul class="legend">
      <li><b class="dot arrival"></b>到达 {{ counts.arrival }}</li>
      <li><b class="dot dispatch"></b>获得 CPU {{ counts.dispatch }}</li>
      <li><b class="dot switch"></b>让出 CPU {{ counts.switch }}</li>
      <li><b class="dot finish"></b>完成 {{ counts.finish }}</li>
      <li><b class="dot continue"></b>继续 {{ counts.continue }}</li>
      <li><b class="dot idle"></b>空闲 {{ counts.idle }}</li>
    </ul>

    <div ref="scroller" class="log-scroll">
      <ol v-if="rows.length" class="log-list">
        <li
          v-for="row in rows"
          :key="row.key"
          class="log-row"
          :class="[row.tone, { current: row.current }]"
        >
          <span class="t">t={{ row.time }}</span>
          <span class="tone">{{ TONE_LABEL[row.tone] }}</span>
          <span class="text">{{ row.text }}</span>
        </li>
      </ol>
      <p v-else class="hint">请先运行实验</p>
    </div>

    <p class="foot hint">
      共 {{ rows.length }} 条<template v-if="omitted > 0">（已折叠 {{ omitted }} 条逐时刻的继续运行与空闲记录）</template>
      · 高亮行为当前回放时刻 t = {{ currentTime }}
    </p>
  </section>
</template>

<style scoped>
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.panel-head h2 {
  margin: 0;
}
.filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #52657d;
  white-space: nowrap;
  cursor: pointer;
}
.filter input {
  accent-color: #245eaa;
}
.legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0 0 8px;
  padding: 0;
  font-size: 11px;
  color: #66798f;
}
.legend li {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: #94a3b4;
  display: inline-block;
}
.dot.arrival {
  background: #9b6610;
}
.dot.dispatch {
  background: #245eaa;
}
.dot.switch {
  background: #b45309;
}
.dot.finish {
  background: #13785b;
}
.dot.continue {
  background: #8fa0b4;
}
.dot.idle {
  background: #c2a35a;
}
.log-scroll {
  height: 300px;
  overflow-y: auto;
  overflow-anchor: none;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  border: 1px solid #e6ecf4;
  border-radius: 6px;
  background: #fbfcfe;
  padding: 4px;
}
.log-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.log-row {
  display: grid;
  grid-template-columns: 44px 62px 1fr;
  gap: 6px;
  align-items: start;
  padding: 4px 6px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: #33475f;
  border-left: 2px solid transparent;
}
.log-row + .log-row {
  margin-top: 1px;
}
.t {
  font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #7b8ca1;
}
.tone {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-align: center;
  border-radius: 3px;
  padding: 1px 0;
  color: #4a5e76;
  background: #eaeff6;
  align-self: start;
}
.text {
  word-break: break-word;
}
.log-row.arrival .tone {
  background: #fbf0da;
  color: #8a5b0d;
}
.log-row.dispatch .tone {
  background: #dfeafa;
  color: #1f4f92;
}
.log-row.switch .tone {
  background: #fdeadb;
  color: #9a4c07;
}
.log-row.finish .tone {
  background: #dcf0e8;
  color: #0f6449;
}
.log-row.continue {
  color: #5f7288;
}
.log-row.continue .tone {
  background: #eef1f5;
  color: #6b7d92;
}
.log-row.idle {
  color: #6b7d92;
}
.log-row.idle .tone {
  background: #f6efdc;
  color: #8a7535;
}
.log-row.end .tone {
  background: #e2e8ef;
  color: #3f546c;
}
.log-row.current {
  background: #eef4fd;
  border-left-color: #245eaa;
  font-weight: 600;
}
.log-row.current .t {
  color: #245eaa;
  font-weight: 700;
}
.foot {
  margin: 8px 0 0;
}
</style>
