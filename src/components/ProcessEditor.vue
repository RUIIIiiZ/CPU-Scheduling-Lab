<script setup lang="ts">
import type { SimulationInput } from '../core/types'
const props=defineProps<{ modelValue:SimulationInput }>()
const emit=defineEmits<{ 'update:modelValue':[SimulationInput] }>()
function update(i:number,key:'arrival'|'burst'|'priority',e:Event){ const value=(e.target as HTMLInputElement).valueAsNumber; emit('update:modelValue',{...props.modelValue,processes:props.modelValue.processes.map((p,j)=>j===i?{...p,[key]:value}:p)}) }
</script>
<template><section><h2>实验配置</h2><p class="hint">成员二 · 基础输入，增删、重置及校验提示待扩展</p><table><thead><tr><th>进程</th><th>到达</th><th>执行</th><th>优先级</th></tr></thead><tbody><tr v-for="(p,i) in modelValue.processes" :key="p.id"><td>{{p.id}}</td><td v-for="key in (['arrival','burst','priority'] as const)" :key="key"><input type="number" :value="p[key]" @input="update(i,key,$event)"></td></tr></tbody></table></section></template>
