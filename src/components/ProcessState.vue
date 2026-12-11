<script setup lang="ts">
import type { Snapshot } from '../core/types'; defineProps<{snapshot:Snapshot|null}>();
</script>
<template><section><h2>进程状态</h2><p class="hint">成员三 · 状态动画待扩展</p><table v-if="snapshot"><thead><tr><th>进程</th><th>状态</th><th>剩余</th><th>等待</th><th>进度</th></tr></thead><tbody><tr v-for="p in snapshot.processes" :key="p.id"><td>{{p.id}}</td><td><span :class="['state',p.status]">{{p.status}}</span></td><td>{{p.remaining}}</td><td>{{p.waiting}}</td><td><progress :value="p.executed" :max="p.burst"/></td></tr></tbody></table></section></template>
