<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import type { SimulationResult, Snapshot } from '../core/types'
import { PLAYBACK_SPEEDS, usePlayback } from '../composables/usePlayback'

/**
 * 播放控制（成员四）。两种模式共享同一套 UI 与「索引」概念：
 *
 * 1. 自控模式：父组件传 result 或 snapshots，组件内部调用 usePlayback 持有索引 / 播放状态 / 倍速，
 *    每次索引变化通过 emit('seek', t) 通知父组件同步其他面板。
 * 2. 受控模式（当前 App.vue 的用法）：父组件已经在 App.vue 里调用 usePlayback，
 *    通过 time / maxTime / @seek 传入索引。组件只发 seek 事件，本地计时器充当「时钟」，
 *    依次请求父组件的唯一 usePlayback 索引前进，绝不维护第二套索引、也绝不重新计算调度结果。
 *
 * 展示数据一律来自当前索引对应的 Snapshot，不修改 props / 结果数据。
 */
const props = defineProps<{
  /** 受控模式：当前播放索引（App.vue 的 usePlayback().time）。 */
  time?: number
  maxTime?: number
  snapshot?: Snapshot | null
  /** 自控模式：传入完整结果或快照数组。 */
  result?: SimulationResult | null
  snapshots?: readonly Snapshot[]
}>()

const emit = defineEmits<{
  seek: [number]
}>()

const selfManaged = computed(() => props.result !== undefined || props.snapshots !== undefined)
const source = computed<SimulationResult | readonly Snapshot[] | null>(
  () => props.result ?? props.snapshots ?? null,
)
// 只在自控模式使用；受控模式由父组件持有 usePlayback。
const playback = usePlayback(source)

/** 受控模式的本地播放开关 / 倍速（不是播放索引）。 */
const localPlaying = ref(false)
const localSpeed = ref<number>(1)

const index = computed(() => selfManaged.value ? playback.time.value : (props.time ?? 0))
const max = computed(() => selfManaged.value ? playback.maxTime.value : (props.maxTime ?? 0))
const isPlaying = computed(() => selfManaged.value ? playback.playing.value : localPlaying.value)
const speed = computed(() => selfManaged.value ? playback.speed.value : localSpeed.value)
const currentSnapshot = computed<Snapshot | null>(
  () => selfManaged.value ? playback.snapshot.value : (props.snapshot ?? null),
)
const queueText = computed(() => currentSnapshot.value?.readyQueue.join(', ') || '空')

let timer: ReturnType<typeof setInterval> | null = null

function stopTimer(): void {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

function intervalMs(): number {
  return Math.max(50, Math.round(800 / Math.max(0.25, speed.value)))
}

/** 受控模式自动播放：每一步只发出 seek 事件，索引仍由父组件的 usePlayback 唯一持有。 */
function startControlledTimer(): void {
  stopTimer()
  timer = setInterval(() => {
    const nextIndex = (props.time ?? 0) + 1
    if (nextIndex > max.value) {
      setPlaying(false)
      return
    }
    // 末尾（终止快照）也要走到，再停止自动播放。
    emit('seek', nextIndex)
    if (nextIndex >= max.value) setPlaying(false)
  }, intervalMs())
}

function setPlaying(value: boolean): void {
  if (selfManaged.value) {
    if (value) playback.play()
    else playback.pause()
    return
  }
  localPlaying.value = value
  if (value) startControlledTimer()
  else stopTimer()
}

/** 自控模式里索引已由 usePlayback 改变，发出事件让父组件（甘特图等）同步。 */
watch(playback.time, value => {
  if (selfManaged.value) emit('seek', value)
})

// 到达末尾或结果变化时停止自动播放，避免旧计时器污染新实验结果。
watch([index, max], () => {
  if (index.value >= max.value && !selfManaged.value) setPlaying(false)
})
onScopeDispose(stopTimer)

function moveTo(t: number): void {
  if (selfManaged.value) playback.seek(t)
  else emit('seek', t)
}
function reset(): void {
  if (selfManaged.value) playback.reset()
  else { setPlaying(false); emit('seek', 0) }
}
function prev(): void {
  if (selfManaged.value) playback.prev()
  else emit('seek', Math.max(0, index.value - 1))
}
function next(): void {
  if (selfManaged.value) playback.next()
  else emit('seek', Math.min(max.value, index.value + 1))
}
function toEnd(): void {
  if (selfManaged.value) playback.toEnd()
  else { setPlaying(false); emit('seek', max.value) }
}
function toggle(): void { setPlaying(!isPlaying.value) }
function changeSpeed(value: number): void {
  if (selfManaged.value) playback.setSpeed(value)
  else {
    localSpeed.value = value
    if (localPlaying.value) startControlledTimer()
  }
}
</script>

<template>
  <section class="playback">
    <div class="head">
      <h2>时间控制 · t = {{ index }}</h2>
      <span class="chip">{{ max === 0 ? '无可回放快照' : `${index} / ${max}` }}</span>
    </div>

    <div class="controls">
      <button type="button" @click="reset">重置</button>
      <button type="button" :disabled="index === 0" @click="prev">上一步</button>
      <button type="button" class="active" :disabled="max === 0" @click="toggle">
        {{ isPlaying ? '暂停' : '播放' }}
      </button>
      <button type="button" :disabled="index >= max" @click="next">下一步</button>
      <button type="button" @click="toEnd">结束</button>
    </div>

    <div class="speed">
      <span class="label">倍速</span>
      <button
        v-for="option in PLAYBACK_SPEEDS"
        :key="option"
        type="button"
        :class="{ active: speed === option }"
        @click="changeSpeed(option)"
      >{{ option }}×</button>
    </div>

    <input
      type="range"
      min="0"
      :max="max"
      :value="index"
      aria-label="跳转到时间步"
      @input="moveTo(Number(($event.target as HTMLInputElement).value))"
    >

    <p v-if="currentSnapshot" class="state">
      CPU：{{ currentSnapshot.running ?? '空闲' }}
      <span>· 就绪队列：{{ queueText }}</span>
      <span v-if="currentSnapshot.remainingQuantum !== null">
        · 剩余时间片：{{ currentSnapshot.remainingQuantum }}
      </span>
      <span v-if="currentSnapshot.finished">· 全部完成</span>
    </p>
    <p v-else class="hint">请先运行实验；播放只移动快照索引，修改输入后需重新运行。</p>
    <p class="hint">{{ selfManaged ? '自控模式：usePlayback 管理索引，seek 事件同步父组件' : '受控模式：索引由父组件 usePlayback 提供' }}</p>
  </section>
</template>

<style scoped>
.head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.head h2 { margin: 0; }
.chip { font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: #245eaa; background: #e9f0fb; border: 1px solid #ccddf5; border-radius: 999px; padding: 4px 8px; white-space: nowrap; }
.speed { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
.speed .label { font-size: 12px; color: #62758c; margin-right: 2px; }
.speed button { padding: 4px 9px; font-size: 12px; }
.state { font-size: 12px; color: #42566e; margin: 10px 0 0; display: flex; gap: 6px; flex-wrap: wrap; }
</style>
