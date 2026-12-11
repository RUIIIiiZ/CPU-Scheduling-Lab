<script setup lang="ts">
import { ref,computed } from 'vue'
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
const input=ref<SimulationInput>(structuredClone(example)), algorithm=ref<AlgorithmId>('FCFS'), result=ref<SimulationResult|null>(null), error=ref('')
const {time,maxTime,snapshot,seek}=usePlayback(result)
// 事件日志需要截至当前回放时刻的快照切片：回退时自然截断，不显示未来事件。
const historySnapshots=computed(()=>result.value?.snapshots.slice(0,Math.min(time.value+1,result.value.snapshots.length))??[])
const rows=computed(()=>snapshot.value?.finished&&result.value?metrics(result.value):[])
function run(){error.value='';result.value=null;try{const s=strategies[algorithm.value];if(!s)throw Error('算法尚未注册');result.value=simulate(input.value,s)}catch(e){error.value=String(e)}}
run()
</script>
<template><main><header><p class="eyebrow">OPERATING SYSTEMS / CPU LAB</p><h1>进程调度动态实验平台</h1><p>v0.1.0 · 六人协作开发骨架 · FCFS / HRRN 已接入</p></header><div class="layout"><div><ProcessEditor v-model="input"/><section><h2>调度策略</h2><div class="controls"><button v-for="id in algorithmIds" :key="id" :disabled="!strategies[id]" :class="{active:algorithm===id}" @click="algorithm=id">{{id}}{{strategies[id]?'':' · 待开发'}}</button></div><label>RR 时间片 <input type="number" min="1" v-model.number="input.quantum"></label><p><button class="active" @click="run">运行实验</button></p><p v-if="error" class="error" role="alert">{{error}}</p></section><DecisionPanel :snapshot="snapshot"/><EventLog :history="historySnapshots"/></div><div><div class="pair"><CPUPanel :snapshot="snapshot"/><ReadyQueue :snapshot="snapshot"/></div><ProcessState :snapshot="snapshot"/><GanttChart :trace="result?.trace??[]" :time="time"/><PlaybackControl :time="time" :max-time="maxTime" @seek="seek"/><ResultTable :rows="rows"/></div></div><CompareChart/></main></template>
