<script setup lang="ts">
import { computed } from 'vue'
import type { ProcessInput, SimulationInput } from '../core/types'
import { validate } from '../core/validator'
import { example } from '../experiments/cases'

const props = defineProps<{ modelValue: SimulationInput }>()
const emit = defineEmits<{ 'update:modelValue': [SimulationInput] }>()

const numericFields = [
  { key: 'arrival', label: '到达时间', min: 0 },
  { key: 'burst', label: '执行时长', min: 1 },
  { key: 'priority', label: '优先级', min: undefined },
] as const

const validationMessage = computed(() => {
  try {
    validate(props.modelValue)
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
})

function updateProcesses(processes: ProcessInput[]) {
  emit('update:modelValue', { ...props.modelValue, processes })
}

function updateProcess(index: number, change: Partial<ProcessInput>) {
  const processes = props.modelValue.processes.map((process, row) =>
    row === index ? { ...process, ...change } : process,
  )
  updateProcesses(processes)
}

function updateId(index: number, event: Event) {
  updateProcess(index, { id: (event.target as HTMLInputElement).value })
}

function updateNumber(index: number, field: typeof numericFields[number]['key'], event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber
  updateProcess(index, { [field]: value })
}

function addProcess() {
  const processes = props.modelValue.processes
  if (processes.length >= 6) return

  const ids = new Set(processes.map(process => process.id))
  let number = 1
  while (ids.has(`P${number}`)) number++
  updateProcesses([...processes, { id: `P${number}`, arrival: 0, burst: 1, priority: 0 }])
}

function removeProcess(index: number) {
  if (props.modelValue.processes.length <= 3) return
  updateProcesses(props.modelValue.processes.filter((_, row) => row !== index))
}

function resetInput() {
  emit('update:modelValue', structuredClone(example))
}
</script>

<template>
  <section>
    <h2>实验配置</h2>
    <div aria-live="polite">
      <p v-if="validationMessage" class="error">{{ validationMessage }}</p>
    </div>

    <table class="process-table">
      <thead>
        <tr>
          <th scope="col">进程</th>
          <th v-for="field in numericFields" :key="field.key" scope="col">{{ field.label }}</th>
          <th scope="col">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(process, index) in modelValue.processes" :key="index">
          <td>
            <input
              type="text"
              :value="process.id"
              :aria-label="`第 ${index + 1} 行进程编号`"
              @input="updateId(index, $event)"
            >
          </td>
          <td v-for="field in numericFields" :key="field.key">
            <input
              type="number"
              :value="Number.isNaN(process[field.key]) ? '' : process[field.key]"
              :min="field.min"
              step="1"
              :aria-label="`第 ${index + 1} 行${field.label}`"
              @input="updateNumber(index, field.key, $event)"
            >
          </td>
          <td>
            <button
              type="button"
              :aria-label="`删除第 ${index + 1} 行`"
              :disabled="modelValue.processes.length <= 3"
              @click="removeProcess(index)"
            >删除</button>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="controls editor-actions">
      <button type="button" :disabled="modelValue.processes.length >= 6" @click="addProcess">添加进程</button>
      <button type="button" @click="resetInput">重置输入</button>
    </div>
  </section>
</template>

<style scoped>
.process-table {
  min-width: 18.5rem;
}

.process-table input {
  width: 100%;
  min-width: 0;
  padding: 5px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
}

.process-table button {
  padding-inline: 8px;
  white-space: nowrap;
}

.editor-actions {
  margin: 12px 0 0;
}
</style>
