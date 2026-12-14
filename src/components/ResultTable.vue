<script setup lang="ts">
import { computed } from 'vue'
import type { AlgorithmId, ProcessMetrics, SimulationResult } from '../core/types'
import {
  downloadTextFile,
  resultMetricsToCsv,
  serializeResult,
  summarizeMetrics,
} from '../experiments/export'

const props = defineProps<{
  rows: ProcessMetrics[]
  algorithm?: AlgorithmId
  result?: SimulationResult | null
}>()

const stats = computed(() => (props.rows.length ? summarizeMetrics(props.rows, props.result?.trace) : null))

function formatNum(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function exportCsv() {
  if (!props.rows.length) return
  const alg = props.algorithm ?? props.result?.algorithm
  const csv = resultMetricsToCsv(props.rows, alg)
  const name = alg ? `metrics-${alg.toLowerCase()}.csv` : 'metrics.csv'
  downloadTextFile(name, csv, 'text/csv;charset=utf-8')
}

function exportJson() {
  if (!props.rows.length) return
  if (props.result) {
    const alg = props.result.algorithm.toLowerCase()
    downloadTextFile(`result-${alg}.json`, serializeResult(props.result), 'application/json;charset=utf-8')
    return
  }
  const payload = JSON.stringify({
    algorithm: props.algorithm ?? null,
    summary: stats.value,
    processes: props.rows,
  }, null, 2)
  downloadTextFile('metrics.json', payload, 'application/json;charset=utf-8')
}
</script>

<template>
  <section class="result-panel">
    <div class="result-head">
      <h2>最终指标</h2>
      <div v-if="rows.length" class="export-actions">
        <button type="button" class="mini-btn" @click="exportCsv">导出 CSV</button>
        <button type="button" class="mini-btn" @click="exportJson">导出 JSON</button>
      </div>
    </div>

    <template v-if="rows.length && stats">
      <table>
        <thead>
          <tr>
            <th>进程</th>
            <th>首次</th>
            <th>完成</th>
            <th>响应</th>
            <th>周转</th>
            <th>等待</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in rows" :key="p.id">
            <td class="mono">{{ p.id }}</td>
            <td>{{ p.firstStart }}</td>
            <td>{{ p.completion }}</td>
            <td>{{ p.response }}</td>
            <td>{{ p.turnaround }}</td>
            <td>{{ p.waiting }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="summary-row">
            <td colspan="3"><strong>汇总（均值 / 最大等待）</strong></td>
            <td><strong>{{ formatNum(stats.avgResponse) }}</strong></td>
            <td><strong>{{ formatNum(stats.avgTurnaround) }}</strong></td>
            <td>
              <strong>{{ formatNum(stats.avgWaiting) }}</strong>
              <span class="max-wait">最大 {{ stats.maxWaiting }}</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </template>
    <p v-else class="hint">执行结束后显示完整结果</p>
  </section>
</template>

<style scoped>
.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.result-head h2 {
  margin: 0;
}

.export-actions {
  display: flex;
  gap: 6px;
}

.mini-btn {
  font-size: 12px;
  padding: 4px 9px;
}

.mono {
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.summary-row td {
  background: #f4f7fb;
  border-top: 2px solid #cbd7e6;
  border-bottom: none;
  color: #1d3450;
}

.max-wait {
  display: inline-block;
  margin-left: 6px;
  font-size: 11px;
  color: #526781;
  background: #e9eff7;
  border-radius: 999px;
  padding: 1px 6px;
}
</style>
