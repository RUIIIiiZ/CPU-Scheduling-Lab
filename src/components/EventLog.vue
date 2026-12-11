<script setup lang="ts">
import type { Snapshot } from '../core/types'; defineProps<{snapshot:Snapshot|null}>();
</script>
<template><section><h2>状态转换日志</h2><p v-for="(e,i) in snapshot?.events" :key="i">[t={{snapshot?.time}}] {{e}}</p><p v-if="!snapshot?.events.length" class="hint">本时刻无状态转换</p></section></template>
