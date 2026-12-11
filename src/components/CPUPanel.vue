<script setup lang="ts">
import type { Snapshot } from '../core/types'; defineProps<{snapshot:Snapshot|null}>();
</script>
<template><section><h2>CPU</h2><strong class="big">{{snapshot?.running ?? 'Idle'}}</strong><p class="hint">成员三 · 当前时刻调度后状态</p></section></template>
