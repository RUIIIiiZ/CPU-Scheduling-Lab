<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AlgorithmId, SimulationInput, SimulationResult } from './core/types'
import { strategies, algorithmIds } from './algorithms/registry'
import { simulate } from './core/engine'
import { metrics } from './core/metrics'
import { example } from './experiments/cases'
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

run()
</script>

<template>
  <main>
    <header>
      <p class="eyebrow">OPERATING SYSTEMS / CPU LAB</p>
      <h1>进程调度动态实验平台</h1>
      <p>六种调度策略 · 动态演示 · 综合性能比较</p>
    </header>

    <div class="layout">
      <div>
        <ProcessEditor v-model="input" />

        <section>
          <h2>调度策略</h2>
          <div class="controls">
            <button
              v-for="id in algorithmIds"
              :key="id"
              type="button"
              :disabled="!strategies[id]"
              :class="{ active: algorithm === id }"
              @click="algorithm = id"
            >{{ id }}</button>
          </div>

          <label>
            RR 时间片
            <input type="number" min="1" step="1" v-model.number="input.quantum">
          </label>
          <p><button type="button" class="active" @click="run">运行实验</button></p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p v-if="executedAlgorithm" class="hint">
            当前回放结果：{{ executedAlgorithm }}
          </p>
          <p v-if="dirty" class="hint" role="status">
            实验配置已修改，请重新运行以生成新的调度结果。
          </p>
        </section>

        <DecisionPanel :snapshot="snapshot" />
        <EventLog :history="historySnapshots" />
      </div>

      <div>
        <div class="pair">
          <CPUPanel :snapshot="snapshot" />
          <ReadyQueue :snapshot="snapshot" />
        </div>
        <ProcessState :snapshot="snapshot" />
        <GanttChart
          :result="result"
          :current-index="time"
          :snapshot="snapshot"
          @seek="seekTo"
        />
        <PlaybackControl
          :time="time"
          :max-time="maxTime"
          :snapshot="snapshot"
          :playing="playing"
          :speed="speed"
          @seek="seekTo"
          @toggle="toggle"
          @speed-change="setSpeed"
        />
        <ResultTable :rows="rows" />
      </div>
    </div>

    <CompareChart :input="input" />
  </main>
</template>
