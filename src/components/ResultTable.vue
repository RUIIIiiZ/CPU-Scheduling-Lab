<script setup lang="ts">
import type { ProcessMetrics } from '../core/types'; defineProps<{rows:ProcessMetrics[]}>();
</script>
<template><section><h2>最终指标</h2><table v-if="rows.length"><thead><tr><th>进程</th><th>首次</th><th>完成</th><th>响应</th><th>周转</th><th>等待</th></tr></thead><tbody><tr v-for="p in rows" :key="p.id"><td>{{p.id}}</td><td>{{p.firstStart}}</td><td>{{p.completion}}</td><td>{{p.response}}</td><td>{{p.turnaround}}</td><td>{{p.waiting}}</td></tr></tbody></table><p v-else class="hint">执行结束后显示完整结果</p></section></template>
