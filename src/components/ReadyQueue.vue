<script setup lang="ts">
import type { Snapshot } from '../core/types'; defineProps<{snapshot:Snapshot|null}>();
</script>
<template><section><h2>就绪队列</h2><p>{{snapshot?.readyQueue.join(' → ') || '空'}}</p><p class="hint">成员三 · 队列动画待扩展</p></section></template>
