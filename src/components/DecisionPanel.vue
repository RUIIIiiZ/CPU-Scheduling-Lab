<script setup lang="ts">
import { computed } from 'vue'
import type { Snapshot } from '../core/types'
import { progressOf, summarize } from '../utils/scheduleEvents'

/**
 * 实时计算与调度决策面板（成员五）。
 *
 * 数据全部来自统一引擎产出的 Snapshot：decision 是调度前上下文算出的结果，
 * 状态与队列是调度后的结果，两者在界面上分开显示，避免把「算出来的依据」
 * 误当成「已经发生的事实」。组件不重新推导决策，也不修改 props。
 */
const props = defineProps<{ snapshot: Snapshot | null }>()

const current = computed(() => props.snapshot)
const summary = computed(() => (props.snapshot ? summarize(props.snapshot) : null))
const decision = computed(() => props.snapshot?.decision ?? null)
const chosen = computed(() => decision.value?.selected ?? null)
const calculations = computed(() => decision.value?.calculations ?? [])
/** 被选中的进程是否出现在候选计算里：非抢占继续运行时它仍在 RUNNING，不在就绪队列。 */
const chosenHasMetric = computed(() => calculations.value.some(m => m.processId === chosen.value))
const progress = computed(() => (props.snapshot ? progressOf(props.snapshot) : null))
const percent = computed(() => {
  const p = progress.value
  if (!p || p.total === 0) return 0
  return Math.round((p.done / p.total) * 100)
})

/** 未舍入的数值参与比较，展示时最多保留三位小数。 */
function format(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(3)
}
</script>

<template>
  <section class="panel decision">
    <div class="panel-head">
      <h2>实时计算与调度决策</h2>
      <span v-if="current" class="time-chip">t = {{ current.time }}</span>
    </div>

    <p v-if="!current" class="hint">请先运行实验</p>

    <template v-else>
      <div class="verdict" :class="summary!.kind">
        <span class="badge">{{ summary!.badge }}</span>
        <span class="verdict-main">{{ current.running ?? '空闲' }}</span>
        <span class="verdict-note">{{ current.running ? '占用 CPU' : '没有进程运行' }}</span>
      </div>
      <p class="detail">{{ summary!.detail }}</p>

      <p class="reason">
        <span class="label">选择原因</span>
        <span>{{ decision!.reason }}</span>
      </p>

      <div class="calc">
        <p class="calc-title">
          候选计算
          <span class="count">{{ calculations.length }} 项</span>
          <span class="note">数值列为算法实际比较依据，方向见选择原因</span>
        </p>

        <ul v-if="calculations.length" class="cands">
          <li
            v-for="m in calculations"
            :key="m.processId + '-' + m.name"
            class="cand"
            :class="{ chosen: m.processId === chosen }"
          >
            <div class="cand-head">
              <span class="pid">{{ m.processId }}</span>
              <span class="mname">{{ m.name }}</span>
              <span class="mval">{{ format(m.value) }}</span>
              <span v-if="m.processId === chosen" class="mark">选中</span>
            </div>
            <code class="expr">{{ m.expression }}</code>
          </li>
        </ul>
        <p v-else class="hint">本时刻没有就绪候选，没有可比较的指标。</p>
        <p v-if="calculations.length && chosen !== null && !chosenHasMetric" class="hint runner">
          当前运行者 {{ chosen }} 处于 RUNNING 状态，不在就绪队列中，因此没有候选计算记录；上面的数值只针对就绪进程。
        </p>
      </div>

      <div class="progress">
        <div class="progress-line">
          <span>执行进度 {{ progress!.done }} / {{ progress!.total }} 单位</span>
          <span>{{ percent }}%</span>
        </div>
        <div class="bar" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
          <i :style="{ width: percent + '%' }"></i>
        </div>
        <p class="hint">已完成 {{ progress!.finished }} / {{ progress!.count }} 个进程</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.decision {
  height: 480px;
  overflow-y: auto;
  overflow-anchor: none;
  scrollbar-gutter: stable;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.panel-head h2 {
  margin: 0;
}
.time-chip {
  font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #245eaa;
  background: #e9f0fb;
  border: 1px solid #ccddf5;
  border-radius: 999px;
  padding: 3px 8px;
  white-space: nowrap;
}
.verdict {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  border-left: 3px solid #62758c;
  background: #f3f6fa;
  flex-wrap: wrap;
}
.verdict.dispatch {
  border-left-color: #245eaa;
  background: #eef4fc;
}
.verdict.continue {
  border-left-color: #7a8ba0;
  background: #f4f6f9;
}
.verdict.idle {
  border-left-color: #9b6610;
  background: #fbf5e8;
}
.verdict.finished {
  border-left-color: #13785b;
  background: #eef7f3;
}
.badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #42566e;
  background: white;
  border: 1px solid #d3dce8;
  border-radius: 4px;
  padding: 2px 6px;
}
.verdict-main {
  font-size: 17px;
  font-weight: 700;
  color: #1d3450;
}
.verdict-note {
  font-size: 12px;
  color: #5a6f88;
}
.detail {
  font-size: 12px;
  color: #52657d;
  margin: 8px 0 10px;
  line-height: 1.55;
}
.reason {
  font-size: 13px;
  line-height: 1.6;
  color: #24374d;
  background: #f7f9fc;
  border: 1px solid #e6ecf4;
  border-radius: 6px;
  padding: 9px 10px;
  margin: 0 0 12px;
}
.label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #62758c;
  margin-bottom: 3px;
}
.calc-title {
  font-size: 12px;
  font-weight: 600;
  color: #42566e;
  margin: 0 0 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.count {
  font-weight: 500;
  color: #6a7f97;
}
.note {
  flex-basis: 100%;
  font-weight: 400;
  font-size: 11px;
  color: #78899d;
}
.cands {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cand {
  border: 1px solid #e3e9f1;
  border-radius: 6px;
  padding: 7px 9px;
  background: white;
}
.cand.chosen {
  border-color: #245eaa;
  background: #f2f7fe;
  box-shadow: inset 3px 0 0 #245eaa;
}
.cand-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.pid {
  font-weight: 700;
  color: #1d3450;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.mname {
  font-size: 12px;
  color: #5b7089;
}
.mval {
  margin-left: auto;
  font: 700 14px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #245eaa;
}
.mark {
  font-size: 10px;
  font-weight: 700;
  color: white;
  background: #245eaa;
  border-radius: 3px;
  padding: 2px 5px;
}
.expr {
  display: block;
  margin-top: 4px;
  font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #4b5f77;
  word-break: break-word;
  white-space: normal;
}
.progress {
  margin-top: 12px;
  border-top: 1px dashed #e2e8f0;
  padding-top: 10px;
}
.progress-line {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #52657d;
}
.bar {
  height: 6px;
  border-radius: 999px;
  background: #e8edf4;
  margin: 6px 0;
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  background: #245eaa;
  transition: width 0.2s ease;
}
</style>
