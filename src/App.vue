<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AlgorithmId, SimulationInput, SimulationResult } from './core/types'
import { strategies, algorithmIds } from './algorithms/registry'
import { simulate } from './core/engine'
import { metrics } from './core/metrics'
import { cloneCaseInput, example, getExperimentCase } from './experiments/cases'
import { usePlayback } from './composables/usePlayback'
import ProcessEditor from './components/ProcessEditor.vue'
import ProcessState from './components/ProcessState.vue'
import CPUPanel from './components/CPUPanel.vue'
import ReadyQueue from './components/ReadyQueue.vue'
import DecisionPanel from './components/DecisionPanel.vue'
import EventLog from './components/EventLog.vue'
import GanttChart from './components/GanttChart.vue'
import PlaybackControl from './components/PlaybackControl.vue'
import ResultTable from './components/ResultTable.vue'
import CompareChart from './components/CompareChart.vue'

const algorithmMeta: Record<AlgorithmId, { name: string; detail: string }> = {
  FCFS: { name: '先来先服务', detail: '非抢占 · 到达顺序' },
  SJF: { name: '短作业优先', detail: '非抢占 · 执行时间' },
  SRTF: { name: '最短剩余时间优先', detail: '抢占 · 剩余时间' },
  RR: { name: '时间片轮转', detail: '抢占 · 时间片' },
  HRRN: { name: '高响应比优先', detail: '非抢占 · 响应比' },
  Priority: { name: '优先级调度', detail: '按策略优先级选择' },
}

type DefenseOption = { label: string; algorithm: AlgorithmId; quantum?: number }

// 直接复用现有预设库，与答辩 PPT 的输入完全一致。
const defenseCases: { caseId: string; title: string; options: DefenseOption[] }[] = [
  {
    caseId: 'e04-rr-quantum',
    title: '时间片长度与响应、等待',
    options: [
      { label: 'RR q=1', algorithm: 'RR', quantum: 1 },
      { label: 'RR q=2', algorithm: 'RR', quantum: 2 },
      { label: 'RR q=4', algorithm: 'RR', quantum: 4 },
      { label: 'FCFS 对照', algorithm: 'FCFS' },
    ],
  },
  {
    caseId: 'e05-priority-delay',
    title: '静态优先级与个体等待',
    options: [
      { label: '运行 Priority', algorithm: 'Priority' },
      { label: 'FCFS 对照', algorithm: 'FCFS' },
    ],
  },
  {
    caseId: 'e06-hrrn-aging',
    title: 'HRRN 响应比与等待取舍',
    options: [
      { label: '运行 HRRN', algorithm: 'HRRN' },
      { label: 'FCFS 对照', algorithm: 'FCFS' },
    ],
  },
]
const comparisonSyncRequest = ref(0)

const input = ref<SimulationInput>(structuredClone(example))
const algorithm = ref<AlgorithmId>('FCFS')
const result = ref<SimulationResult | null>(null)
const error = ref('')
const dirty = ref(false)
const executedAlgorithm = ref<AlgorithmId | null>(null)

// 全局唯一的播放控制器。各面板只读取当前快照。
const {
  time, maxTime, snapshot, playing, speed,
  pause, toggle, seek, reset, setSpeed,
} = usePlayback(result)

const historySnapshots = computed(() =>
  result.value?.snapshots.slice(0, time.value + 1) ?? [],
)
const rows = computed(() =>
  snapshot.value?.finished && result.value ? metrics(result.value) : [],
)

// 修改配置不改变旧仿真结果；暂停并提示重新运行。
watch([input, algorithm], () => {
  pause()
  dirty.value = true
  error.value = ''
}, { deep: true, flush: 'sync' })

function seekTo(target: number): void {
  pause()
  seek(target)
}

function run(): void {
  reset()
  error.value = ''
  result.value = null
  executedAlgorithm.value = null
  dirty.value = false
  try {
    const strategy = strategies[algorithm.value]
    if (!strategy) throw new Error('算法尚未注册')
    // 复制普通数据，避免将 Vue 响应式对象交给仿真层。
    const config: SimulationInput = {
      quantum: input.value.quantum,
      processes: input.value.processes.map(process => ({ ...process })),
    }
    result.value = simulate(config, strategy)
    executedAlgorithm.value = algorithm.value
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  }
}

function loadDefenseCase(caseId: string, option: DefenseOption): void {
  const preset = getExperimentCase(caseId)
  if (!preset) return
  const config = cloneCaseInput(preset)
  if (option.quantum !== undefined) config.quantum = option.quantum
  input.value = config
  algorithm.value = option.algorithm
  run()
  // 仿真工作台和综合比较使用同一组输入（含 RR 时间片）。
  comparisonSyncRequest.value++
}

run()
</script>

<template>
  <main class="lab-shell">
    <header class="lab-header">
      <div class="hero-copy">
        <p class="eyebrow">OPERATING SYSTEMS / CPU SCHEDULING LAB</p>
        <h1>进程调度动态实验平台</h1>
        <p>配置进程负载，观察调度决策，比较算法性能。</p>
      </div>
      <div class="hero-stats" aria-label="实验平台概况">
        <div><strong>{{ algorithmIds.length }}</strong><span>调度算法</span></div>
        <div><strong>{{ input.processes.length }}</strong><span>配置进程</span></div>
        <div><strong>{{ executedAlgorithm ?? '—' }}</strong><span>当前回放</span></div>
      </div>
    </header>

    <section class="defense-presets" aria-labelledby="defense-presets-title">
      <h2 id="defense-presets-title">答辩案例 · 一键运行</h2>
      <div class="defense-grid">
        <div v-for="item in defenseCases" :key="item.caseId" class="defense-case">
          <h3>{{ item.title }}</h3>
          <div class="defense-actions">
            <button
              v-for="option in item.options"
              :key="option.label"
              type="button"
              :disabled="!strategies[option.algorithm]"
              @click="loadDefenseCase(item.caseId, option)"
            >{{ option.label }}</button>
          </div>
        </div>
      </div>
      <p class="hint">点击即可加载 PPT 中的进程参数、运行所选算法并同步综合比较。</p>
    </section>

    <div class="workspace-heading">
      <div><p class="section-kicker">01 / SIMULATION</p><h2>调度仿真工作台</h2></div>
      <span class="workspace-status" :class="{ pending: dirty }">{{ dirty ? '配置待运行' : playing ? '正在播放' : snapshot?.finished ? '实验完成' : result ? '准备就绪 / 已暂停' : '等待运行' }}</span>
    </div>

    <div class="layout">
      <div class="config-column">
        <ProcessEditor v-model="input" />
        <section class="strategy-panel">
          <h2>调度策略</h2>
          <div class="algorithm-grid" role="group" aria-label="选择调度算法">
            <button
              v-for="id in algorithmIds"
              :key="id"
              type="button"
              :aria-pressed="algorithm === id"
              :disabled="!strategies[id]"
              :class="['algorithm-option', { active: algorithm === id }]"
              @click="algorithm = id"
            >
              <strong>{{ id }}</strong>
              <span>{{ algorithmMeta[id].name }}</span>
              <small>{{ algorithmMeta[id].detail }}</small>
            </button>
          </div>
          <div class="run-toolbar">
            <label>RR 时间片 <input type="number" min="1" step="1" v-model.number="input.quantum"></label>
            <button type="button" class="active run-button" @click="run">运行实验</button>
          </div>
          <div class="run-status" aria-live="polite">
            <p v-if="error" class="error" role="alert">{{ error }}</p>
            <p v-if="executedAlgorithm" class="hint">当前回放结果：{{ executedAlgorithm }}</p>
            <p v-if="dirty" class="hint dirty-notice" role="status">实验配置已修改，请重新运行。</p>
          </div>
        </section>
        <DecisionPanel :snapshot="snapshot" />
        <EventLog :history="historySnapshots" />
      </div>

      <div class="simulation-column">
        <div class="pair">
          <CPUPanel :snapshot="snapshot" />
          <ReadyQueue :snapshot="snapshot" />
        </div>
        <ProcessState :snapshot="snapshot" />
        <GanttChart :result="result" :current-index="time" :snapshot="snapshot" @seek="seekTo" />
        <PlaybackControl
          :time="time" :max-time="maxTime" :snapshot="snapshot"
          :playing="playing" :speed="speed"
          @seek="seekTo" @toggle="toggle" @speed-change="setSpeed"
        />
        <ResultTable :rows="rows" :result="result" :algorithm="executedAlgorithm ?? undefined" />
      </div>
    </div>

    <div class="workspace-heading analysis-heading">
      <div><p class="section-kicker">02 / ANALYSIS</p><h2>算法性能分析</h2></div>
      <span class="workspace-status">统一负载 · 公平比较</span>
    </div>
    <CompareChart :input="input" :sync-request="comparisonSyncRequest" />
    <footer class="lab-footer">CPU Scheduling Lab · 操作系统课程实践 · 仿真结果由公共调度引擎生成</footer>
  </main>
</template>

<style scoped>
.defense-presets { margin-bottom: 18px; }
.defense-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  gap: 10px;
}
.defense-case {
  border: 1px solid var(--border);
  border-radius: 9px;
  background: #f7f9fc;
  padding: 12px;
}
.defense-case h3 { font-size: 15px; margin: 0 0 8px; }
.defense-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.defense-actions button { font-weight: 600; }
.defense-presets > .hint { margin: 10px 0 0; }
</style>
