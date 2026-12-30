<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { buildProcessColorMap, processColor } from '../utils/processColors'
import type { SimulationInput } from '../core/types'
import { cloneCaseInput, experimentCases, type ExperimentCase } from '../experiments/cases'
import {
  compareRegisteredAlgorithms,
  comparisonToCsv,
  downloadTextFile,
  serializeComparisonReport,
  type AlgorithmComparisonRow,
  type SummaryStats,
} from '../experiments/export'

type MetricKey = 'avgWaiting' | 'avgTurnaround' | 'avgResponse' | 'maxWaiting'

const props = defineProps<{
  /** 可选外部输入：当 App.vue 传入当前实验输入时，可一键同步比较。 */
  input?: SimulationInput | null
  /** 答辩案例加载后，由父组件请求同步工作台的输入。 */
  syncRequest?: number
}>()

const metricMeta: Record<MetricKey, { label: string; unit: string }> = {
  avgWaiting: { label: '平均等待时间', unit: '单位' },
  avgTurnaround: { label: '平均周转时间', unit: '单位' },
  avgResponse: { label: '平均响应时间', unit: '单位' },
  maxWaiting: { label: '最大等待时间', unit: '单位' },
}

const metricKeys: MetricKey[] = ['avgWaiting', 'avgTurnaround', 'avgResponse', 'maxWaiting']

const selectedCaseId = ref<string>(experimentCases[1]?.id ?? experimentCases[0].id)
const useExternalInput = ref<boolean>(false)
const customQuantum = ref<number>(experimentCases[1]?.input.quantum ?? 2)
const activeMetric = ref<MetricKey>('avgWaiting')
const exportNotice = ref<string>('')

const selectedCase = computed<ExperimentCase>(() => {
  return experimentCases.find(item => item.id === selectedCaseId.value) ?? experimentCases[0]
})

watch(selectedCase, next => {
  customQuantum.value = next.input.quantum
})

watch(
  () => props.input,
  next => {
    if (!next) {
      useExternalInput.value = false
    }
  },
)

watch(() => props.syncRequest, () => {
  if (props.input) {
    useExternalInput.value = true
    exportNotice.value = ''
  }
})

const activeInput = computed<SimulationInput>(() => {
  if (useExternalInput.value && props.input) {
    return {
      quantum: props.input.quantum,
      processes: props.input.processes.map(p => ({ ...p })),
    }
  }
  const cloned = cloneCaseInput(selectedCase.value)
  const q = Number.isInteger(customQuantum.value) && customQuantum.value >= 1
    ? customQuantum.value
    : cloned.quantum
  return { ...cloned, quantum: q }
})

const comparisonState = computed(() => {
  try {
    const report = compareRegisteredAlgorithms(activeInput.value, {
      caseId: useExternalInput.value ? 'custom' : selectedCase.value.id,
      caseTitle: useExternalInput.value ? '当前实验配置' : `${selectedCase.value.code} ${selectedCase.value.title}`,
    })
    return { report, error: '' }
  } catch (err) {
    return { report: null, error: err instanceof Error ? err.message : String(err) }
  }
})

const report = computed(() => comparisonState.value.report)
const compareError = computed(() => comparisonState.value.error)

const registeredRows = computed<AlgorithmComparisonRow[]>(() => {
  return report.value?.rows.filter(row => row.registered && row.summary !== null) ?? []
})

const bestValues = computed<Record<MetricKey, number | null>>(() => {
  const rows = registeredRows.value
  if (rows.length === 0) {
    return { avgWaiting: null, avgTurnaround: null, avgResponse: null, maxWaiting: null }
  }
  return {
    avgWaiting: Math.min(...rows.map(r => r.summary!.avgWaiting)),
    avgTurnaround: Math.min(...rows.map(r => r.summary!.avgTurnaround)),
    avgResponse: Math.min(...rows.map(r => r.summary!.avgResponse)),
    maxWaiting: Math.min(...rows.map(r => r.summary!.maxWaiting)),
  }
})

const chartMax = computed<number>(() => {
  const values = registeredRows.value.map(row => row.summary![activeMetric.value])
  return Math.max(...values, 1)
})

const maxTimelineSpan = computed<number>(() => {
  const spans = registeredRows.value.map(row => row.summary!.totalTime)
  return Math.max(...spans, 1)
})

const processColorMap = computed(() => buildProcessColorMap(activeInput.value.processes.map(p => p.id)))

function isBest(summary: SummaryStats, key: MetricKey): boolean {
  const best = bestValues.value[key]
  return best !== null && Math.abs(summary[key] - best) < 1e-9
}

function barWidth(value: number): string {
  if (value <= 0) return '0%'
  const pct = Math.min(100, (value / chartMax.value) * 100)
  return `${pct.toFixed(1)}%`
}

function segmentWidth(duration: number): string {
  return `${((duration / maxTimelineSpan.value) * 100).toFixed(3)}%`
}

function segmentBg(processId: string | null): string {
  return processColor(processColorMap.value, processId)
}

function formatNum(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function selectPreset(caseId: string) {
  useExternalInput.value = false
  selectedCaseId.value = caseId
  exportNotice.value = ''
}

function handleExportCsv() {
  if (!report.value) return
  const csv = comparisonToCsv(report.value)
  const slug = (report.value.caseId ?? 'compare').toLowerCase()
  const filename = `scheduling-comparison-${slug}-q${report.value.input.quantum}.csv`
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8')
  exportNotice.value = `已导出 ${filename}`
}

function handleExportJson() {
  if (!report.value) return
  const json = serializeComparisonReport(report.value)
  const slug = (report.value.caseId ?? 'compare').toLowerCase()
  const filename = `scheduling-comparison-${slug}-q${report.value.input.quantum}.json`
  downloadTextFile(filename, json, 'application/json;charset=utf-8')
  exportNotice.value = `已导出 ${filename}`
}
</script>

<template>
  <section class="compare-panel">
    <div class="compare-head">
      <div>
        <h2>六算法综合性能比较</h2>
        <p class="subtitle">在相同进程配置下比较六种算法，所有指标均由公共仿真引擎计算。</p>
      </div>
      <div class="head-right">
        <span v-if="report" class="status-pill">
          已接入 {{ report.registeredCount }} / {{ report.totalAlgorithms }} 种算法
        </span>
        <button type="button" :disabled="!report" @click="handleExportCsv">导出对比 CSV</button>
        <button type="button" :disabled="!report" @click="handleExportJson">导出对比 JSON</button>
      </div>
    </div>

    <div class="case-bar">
      <div class="controls">
        <button
          v-if="props.input"
          type="button"
          :class="{ active: useExternalInput }"
          @click="useExternalInput = true"
        >
          同步当前页面输入
        </button>
        <button
          v-for="item in experimentCases"
          :key="item.id"
          type="button"
          :class="{ active: !useExternalInput && selectedCaseId === item.id }"
          @click="selectPreset(item.id)"
        >
          {{ item.code }} · {{ item.title }}
        </button>
      </div>

      <div class="case-meta">
        <div class="case-desc">
          <template v-if="useExternalInput && props.input">
            <strong>当前自定义输入</strong>
            <span class="hint">实时同步页面编辑区的进程表与时间片。</span>
          </template>
          <template v-else>
            <strong>{{ selectedCase.code }} · {{ selectedCase.title }}</strong>
            <span class="cat-tag">{{ selectedCase.category }}</span>
            <p class="hint">{{ selectedCase.summary }} {{ selectedCase.focus }}</p>
          </template>
        </div>

        <div v-if="!useExternalInput" class="quantum-box">
          <label>
            RR 时间片
            <input v-model.number="customQuantum" type="number" min="1" step="1">
          </label>
          <div class="quantum-chips">
            <button
              v-for="q in (selectedCase.quantumOptions ?? [1, 2, 4])"
              :key="q"
              type="button"
              class="mini-btn"
              :class="{ active: customQuantum === q }"
              @click="customQuantum = q"
            >
              q={{ q }}
            </button>
          </div>
        </div>
      </div>

      <div class="input-chips">
        <span
          v-for="p in activeInput.processes"
          :key="p.id"
          class="proc-chip"
        >
          <i class="dot" :style="{ background: processColorMap.get(p.id) }"></i>
          <strong>{{ p.id }}</strong>
          到达 {{ p.arrival }} · 执行 {{ p.burst }} · 优先级 {{ p.priority }}
        </span>
      </div>
    </div>

    <p v-if="exportNotice" class="notice">{{ exportNotice }}</p>
    <p v-if="compareError" class="error" role="alert">当前输入无法执行对比：{{ compareError }}</p>

    <template v-if="report">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>算法</th>
              <th>状态</th>
              <th>平均响应</th>
              <th>平均周转</th>
              <th>平均等待</th>
              <th>最大等待</th>
              <th>总时长</th>
              <th>CPU 利用率</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in report.rows"
              :key="row.algorithm"
              :class="{ pending: !row.registered }"
            >
              <td class="alg-name">{{ row.algorithm }}</td>
              <td>
                <span class="state-badge" :class="row.registered ? 'ready' : 'todo'">
                  {{ row.registered ? '已接入' : '待注册' }}
                </span>
              </td>
              <template v-if="row.registered && row.summary">
                <td :class="{ best: isBest(row.summary, 'avgResponse') }">
                  {{ formatNum(row.summary.avgResponse) }}
                </td>
                <td :class="{ best: isBest(row.summary, 'avgTurnaround') }">
                  {{ formatNum(row.summary.avgTurnaround) }}
                </td>
                <td :class="{ best: isBest(row.summary, 'avgWaiting') }">
                  {{ formatNum(row.summary.avgWaiting) }}
                </td>
                <td :class="{ best: isBest(row.summary, 'maxWaiting') }">
                  {{ row.summary.maxWaiting }}
                </td>
                <td>{{ row.summary.totalTime }}</td>
                <td>{{ (row.summary.cpuUtilization * 100).toFixed(1) }}%</td>
              </template>
              <template v-else>
                <td colspan="6" class="hint">算法尚未注册至 registry.ts，注册后自动纳入同输入比较。</td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="visual-grid">
        <div class="sub-card">
          <div class="sub-head">
            <h3>指标柱状对照</h3>
            <div class="metric-tabs">
              <button
                v-for="key in metricKeys"
                :key="key"
                type="button"
                class="mini-btn"
                :class="{ active: activeMetric === key }"
                @click="activeMetric = key"
              >
                {{ metricMeta[key].label }}
              </button>
            </div>
          </div>

          <ul class="bar-list">
            <li v-for="row in report.rows" :key="row.algorithm" class="bar-row">
              <span class="bar-label">{{ row.algorithm }}</span>
              <div v-if="row.registered && row.summary" class="bar-track">
                <span
                  class="bar-fill"
                  :class="{ best: isBest(row.summary, activeMetric) }"
                  :style="{ width: barWidth(row.summary[activeMetric]) }"
                ></span>
              </div>
              <div v-else class="bar-track empty">
                <span class="hint">待注册</span>
              </div>
              <span class="bar-val">
                {{ row.registered && row.summary ? formatNum(row.summary[activeMetric]) : '—' }}
              </span>
            </li>
          </ul>
        </div>

        <div class="sub-card">
          <div class="sub-head">
            <h3>同输入甘特图对照</h3>
            <span class="hint">时间轴 0 – {{ maxTimelineSpan }}</span>
          </div>

          <div class="gantt-list">
            <div v-for="row in report.rows" :key="row.algorithm" class="gantt-row">
              <span class="bar-label">{{ row.algorithm }}</span>
              <div v-if="row.registered" class="gantt-track">
                <div
                  v-for="(seg, idx) in row.segments"
                  :key="`${row.algorithm}-${idx}`"
                  class="gantt-seg"
                  :class="{ idle: seg.processId === null }"
                  :style="{ width: segmentWidth(seg.duration), background: segmentBg(seg.processId) }"
                  :title="`${seg.processId ?? 'Idle'}: [${seg.start}, ${seg.end}) (${seg.duration} 单位)`"
                >
                  <span>{{ seg.processId ?? 'Idle' }}</span>
                </div>
              </div>
              <div v-else class="gantt-track empty">
                <span class="hint">待注册</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p class="caveat">
        说明：高亮数值仅表示当前负载下该单项指标最小；平均指标更优并不意味着每个进程都得到更好服务（例如 E05 中 Priority 平均等待低于 FCFS，但低优先级进程最大等待更长），有限案例也不构成某算法普遍最优的证明。
      </p>
    </template>
  </section>
</template>

<style scoped>
.compare-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.compare-head h2 {
  margin: 0 0 4px;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  color: #526781;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status-pill {
  font-size: 12px;
  font-weight: 700;
  color: #245eaa;
  background: #e9f1fc;
  border: 1px solid #c6daf5;
  border-radius: 999px;
  padding: 4px 10px;
}

.case-bar {
  background: #f7f9fc;
  border: 1px solid #e3eaf3;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
}

.case-meta {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.case-desc p {
  margin: 4px 0 0;
}

.cat-tag {
  display: inline-block;
  margin-left: 8px;
  font-size: 11px;
  font-weight: 600;
  color: #245eaa;
  background: #e8f0fb;
  border-radius: 4px;
  padding: 1px 6px;
}

.quantum-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
}

.quantum-chips {
  display: flex;
  gap: 4px;
}

.mini-btn {
  font-size: 12px;
  padding: 4px 8px;
}

.input-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.proc-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  background: white;
  border: 1px solid #dce3ed;
  border-radius: 999px;
  padding: 3px 9px;
  color: #364b65;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.notice {
  font-size: 12px;
  color: #13785b;
  margin: 0 0 10px;
}

.table-wrap {
  overflow-x: auto;
  margin-bottom: 14px;
}

.alg-name {
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.pending td {
  background: #fafbfd;
}

.state-badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  border-radius: 4px;
  padding: 2px 6px;
}

.state-badge.ready {
  color: #13785b;
  background: #e9f6f1;
}

.state-badge.todo {
  color: #68798b;
  background: #eef2f6;
}

.best {
  color: #13785b;
  font-weight: 700;
}

.visual-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.sub-card {
  border: 1px solid #e3eaf3;
  border-radius: 8px;
  padding: 12px;
  background: #fbfcfe;
}

.sub-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.sub-head h3 {
  margin: 0;
  font-size: 14px;
  color: #1d3450;
}

.metric-tabs {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.bar-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-row,
.gantt-row {
  display: grid;
  grid-template-columns: 72px 1fr 48px;
  align-items: center;
  gap: 8px;
}

.gantt-row {
  grid-template-columns: 72px 1fr;
}

.bar-label {
  font-size: 12px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #203047;
}

.bar-track {
  height: 18px;
  background: #eaf0f7;
  border-radius: 4px;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.bar-track.empty,
.gantt-track.empty {
  background: #f3f6fa;
  border: 1px dashed #d3dce8;
  padding-left: 8px;
}

.bar-fill {
  display: block;
  height: 100%;
  background: #245eaa;
  border-radius: 4px;
  transition: width 0.2s ease;
}

.bar-fill.best {
  background: #13785b;
}

.bar-val {
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  text-align: right;
  color: #364b65;
}

.gantt-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gantt-track {
  height: 24px;
  background: #f0f4f9;
  border-radius: 4px;
  overflow: hidden;
  display: flex;
}

.gantt-seg {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 11px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  border-right: 1px solid rgba(255, 255, 255, 0.45);
  overflow: hidden;
  white-space: nowrap;
}

.gantt-seg.idle {
  color: #526781;
}

.caveat {
  margin: 0;
  font-size: 12px;
  color: #526781;
  background: #f6f8fb;
  border-left: 3px solid #245eaa;
  padding: 8px 10px;
  border-radius: 4px;
}
.sub-card { min-width:0; }
.gantt-track, .bar-track { min-width:0; }
.gantt-seg { flex-shrink:0; }
.compare-panel .table-wrap table { min-width: 660px; }
@media (max-width:520px) {
  .bar-row { grid-template-columns:60px minmax(0,1fr) 42px; gap:5px; }
  .gantt-row { grid-template-columns:60px minmax(0,1fr); gap:5px; }
  .bar-label { font-size:11px; }
  .case-bar, .sub-card { padding:10px; }
}
</style>
