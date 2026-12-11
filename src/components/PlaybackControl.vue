<script setup lang="ts">
defineProps<{time:number;maxTime:number}>(); const emit=defineEmits<{seek:[number]}>();
</script>
<template><section><h2>时间控制 · t = {{time}}</h2><div class="controls"><button @click="emit('seek',0)">重置</button><button :disabled="time===0" @click="emit('seek',time-1)">上一步</button><button :disabled="time===maxTime" @click="emit('seek',time+1)">下一步</button><button @click="emit('seek',maxTime)">结束</button></div><input type="range" min="0" :max="maxTime" :value="time" @input="emit('seek',Number(($event.target as HTMLInputElement).value))"><p class="hint">成员四 · 自动播放、暂停、倍速待实现</p></section></template>
