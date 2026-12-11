<script setup lang="ts">
import type { Snapshot } from '../core/types'; defineProps<{snapshot:Snapshot|null}>();
</script>
<template><section><h2>实时决策</h2><p>{{snapshot?.decision.reason ?? '请先运行实验'}}</p><table v-if="snapshot?.decision.calculations.length"><thead><tr><th>进程</th><th>指标</th><th>计算过程</th></tr></thead><tbody><tr v-for="m in snapshot.decision.calculations" :key="m.processId+'-'+m.name"><td>{{m.processId}}</td><td>{{m.name}}</td><td>{{m.expression}}</td></tr></tbody></table><p class="hint">成员五 · 六算法公式与候选高亮待扩展</p></section></template>
