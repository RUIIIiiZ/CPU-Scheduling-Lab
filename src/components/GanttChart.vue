<script setup lang="ts">
import type { Tick } from '../core/types'; defineProps<{trace:Tick[];time:number}>();
</script>
<template><section><h2>CPU 时间轴</h2><div class="timeline"><span v-for="t in trace" :key="t.start" :class="['tick',t.end<=time?'done':'future']">{{t.end<=time?(t.processId??'Idle'):'·'}}<small>{{t.start}}</small></span></div><p class="hint">成员四 · 动态甘特图待完善；时间 t 前已执行区间着色</p></section></template>
