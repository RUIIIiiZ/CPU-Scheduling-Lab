<script setup lang="ts">
import { computed } from 'vue'
import type { Snapshot } from '../core/types'
import { PLAYBACK_SPEEDS } from '../composables/usePlayback'

// 受控组件：只展示父组件状态并发出操作事件，不创建计时器。
const props = defineProps<{
  time: number
  maxTime: number
  snapshot: Snapshot | null
  playing: boolean
  speed: number
}>()

const emit = defineEmits<{
  seek: [number]
  toggle: []
  'speed-change': [number]
}>()

const queueText = computed(() => props.snapshot?.readyQueue.join(', ') || '空')
const hasTimeline = computed(() => props.snapshot !== null && props.maxTime > 0)

function moveTo(target: number): void {
  if (!Number.isFinite(target)) return
  emit('seek', Math.max(0, Math.min(props.maxTime, Math.trunc(target))))
}
</script>

<template>
  <section class="playback">
    <div class="head">
      <h2>时间控制 · t = {{ time }}</h2>
      <span class="chip">{{ snapshot ? `${time} / ${maxTime}` : '无可回放快照' }}</span>
    </div>

    <div class="controls">
      <button type="button" :disabled="!hasTimeline" @click="moveTo(0)">重置</button>
      <button type="button" :disabled="!hasTimeline || time === 0" @click="moveTo(time - 1)">上一步</button>
      <button type="button" class="active" :disabled="!hasTimeline" @click="emit('toggle')">
        {{ playing ? '暂停' : '播放' }}
      </button>
      <button type="button" :disabled="!hasTimeline || time >= maxTime" @click="moveTo(time + 1)">下一步</button>
      <button type="button" :disabled="!hasTimeline" @click="moveTo(maxTime)">结束</button>
    </div>

    <div class="speed">
      <span class="label">倍速</span>
      <button
        v-for="option in PLAYBACK_SPEEDS"
        :key="option"
        type="button"
        :class="{ active: speed === option }"
        :aria-pressed="speed === option"
        @click="emit('speed-change', option)"
      >{{ option }}×</button>
    </div>

    <input
      type="range"
      min="0"
      :max="maxTime"
      :value="time"
      :disabled="!hasTimeline"
      aria-label="跳转到时间步"
      @input="moveTo(Number(($event.target as HTMLInputElement).value))"
    >

    <p v-if="snapshot" class="state">
      CPU：{{ snapshot.running ?? '空闲' }}
      <span>· 就绪队列：{{ queueText }}</span>
      <span v-if="snapshot.remainingQuantum !== null">
        · 剩余时间片：{{ snapshot.remainingQuantum }}
      </span>
      <span v-if="snapshot.finished">· 全部完成</span>
    </p>
    <p v-else class="hint">请先运行实验生成调度快照。</p>
    <p class="hint">单步、拖动进度条或点击甘特图将暂停播放，并同步所有状态面板。</p>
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
