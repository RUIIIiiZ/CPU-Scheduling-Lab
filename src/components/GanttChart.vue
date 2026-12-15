<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { SimulationResult, Snapshot, Tick } from '../core/types'

/**
 * 动态甘特图（成员四）。
 *
 * - 数据只从 SimulationResult.trace / snapshots 或由父组件传入的 trace 派生，
 *   不重新推导调度决策，不修改 props / 快照 / 结果对象（一律 map / filter / slice 生成新数组）。
 * - 每个时间单位一个格子，格子索引 i 即快照索引 i、时间区间 [i, i+1)，终止快照没有对应格子。
 *   逐单位展示保留 RR 的时间片边界；下方另外合并连续同进程区间便于阅读。
 * - 与 usePlayback 的当前索引联动：过去 / 当前 / 未来三态着色，当前格自动定位；
 *   点击格子发出 seek 事件，由父组件的 usePlayback 统一改变索引。
 */
const props = defineProps<{
  /** 兼容 App.vue 现有用法：轨迹 + 当前回放时间。 */
  trace?: readonly Tick[]
  time?: number
  /** 新用法：直接接收统一结果或快照数组。 */
  result?: SimulationResult | null
  snapshots?: readonly Snapshot[]
  currentIndex?: number
  snapshot?: Snapshot | null
}>()

const emit = defineEmits<{
  seek: [number]
}>()

const snapshotList = computed<readonly Snapshot[]>(() => props.result?.snapshots ?? props.snapshots ?? [])

/** 终止快照没有 Tick：从非终止快照派生 [time, time+1) 的 CPU 占用。 */
const ticks = computed<readonly Tick[]>(() => {
  if (props.result) return props.result.trace
  if (props.snapshots) {
    return props.snapshots
      .filter(snapshot => !snapshot.finished)
      .map(snapshot => ({ start: snapshot.time, end: snapshot.time + 1, processId: snapshot.running }))
  }
  return props.trace ?? []
})

const index = computed(() => props.currentIndex ?? props.time ?? 0)
const currentSnapshot = computed<Snapshot | null>(
  () => snapshotList.value[index.value] ?? props.snapshot ?? null,
)
/** 终止快照也是一个可回放时间步；没有快照时退化为轨迹末尾。 */
const maxIndex = computed(() => snapshotList.value.length
  ? Math.max(0, snapshotList.value.length - 1)
  : ticks.value.length)

type CellState = 'done' | 'current' | 'future'
interface Cell {
  start: number
  end: number
  processId: string | null
  index: number
  label: string
  state: CellState
}

/** 只读派生每个时间单位的格子；索引连续对应快照索引。 */
const cells = computed<Cell[]>(() => ticks.value.map((tick, i) => {
  const state: CellState = i < index.value ? 'done' : i === index.value ? 'current' : 'future'
  return {
    start: tick.start,
    end: tick.end,
    processId: tick.processId,
    index: i,
    label: state === 'future' ? '·' : (tick.processId ?? 'Idle'),
    state,
  }
}))

interface Segment {
  start: number
  end: number
  length: number
  processId: string | null
  active: boolean
}

/** 合并连续同进程区间（纯展示；逐单位格子仍保留 RR 边界）。 */
const segments = computed<Segment[]>(() => {
  const list: Segment[] = []
  for (const tick of ticks.value) {
    const last = list.at(-1)
    if (last && last.processId === tick.processId && last.end === tick.start) {
      last.end = tick.end
      last.length += 1
      last.active = last.active || (index.value >= last.start && index.value < last.end)
    } else {
      list.push({
        start: tick.start, end: tick.end, length: 1, processId: tick.processId,
        active: index.value >= tick.start && index.value < tick.end,
      })
    }
  }
  return list
})

const timelineEl = ref<HTMLElement | null>(null)
/** 播放 / 跳转时把当前时间步滚动到可视区域，不改变任何数据。 */
watch([index, () => cells.value.length], async () => {
  await nextTick()
  const active = timelineEl.value?.querySelector<HTMLElement>('.tick.current')
  active?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
})
</script>

<template>
  <section class="gantt">
    <div class="head">
      <h2>CPU 时间轴</h2>
      <span class="chip">t = {{ index }} / {{ maxIndex }}</span>
    </div>

    <p v-if="!cells.length" class="hint">请先运行实验生成轨迹。</p>

    <template v-else>
      <!-- 合并区间视图：宽度按时间单位数占比，保留逐单位格子中的时间片边界 -->
      <div class="segments" aria-label="连续执行区间">
        <div
          v-for="segment in segments"
          :key="segment.start"
          class="seg"
          :class="{ active: segment.active, idle: segment.processId === null }"
          :style="{ flexGrow: segment.length }"
          :title="`[${segment.start}, ${segment.end}) ${segment.processId ?? 'Idle'}`"
        >
          <span class="seg-label">{{ segment.processId ?? 'Idle' }}</span>
          <small>[{{ segment.start }}, {{ segment.end }})</small>
        </div>
      </div>

      <!-- 逐时间单位格子：索引 = 快照索引，点击发出 seek 交给 usePlayback -->
      <div ref="timelineEl" class="timeline">
        <button
          v-for="cell in cells"
          :key="cell.start"
          type="button"
          class="tick"
          :class="[cell.state, { idle: cell.processId === null }]"
          :aria-label="`时间 ${cell.start}，${cell.processId ?? '空闲'}`"
          :aria-current="cell.state === 'current' ? 'step' : undefined"
          :title="`[${cell.start}, ${cell.end}) ${cell.processId ?? 'Idle'}`"
          @click="emit('seek', cell.index)"
        >{{ cell.label }}<small>{{ cell.start }}</small></button>
      </div>

      <p v-if="currentSnapshot" class="snapshot-info">
        当前快照 t={{ currentSnapshot.time }} · CPU {{ currentSnapshot.running ?? '空闲' }}
        · 队列 [{{ currentSnapshot.readyQueue.join(', ') }}]
        <span v-if="currentSnapshot.remainingQuantum !== null">
          · 剩余时间片 {{ currentSnapshot.remainingQuantum }}
        </span>
        <span v-if="currentSnapshot.finished">· 全部完成（终止快照无执行区间）</span>
      </p>
      <p class="hint">点击时间格跳转；高亮格与播放索引同步，数据均来自当前快照。</p>
    </template>
  </section>
</template>

<style scoped>
.head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.head h2 { margin: 0; }
.chip { font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: #245eaa; background: #e9f0fb; border: 1px solid #ccddf5; border-radius: 999px; padding: 4px 8px; white-space: nowrap; }
.segments { display: flex; gap: 2px; margin-bottom: 10px; min-height: 34px; overflow: hidden; }
.seg { min-width: 34px; display: flex; flex-direction: column; justify-content: center; align-items: center; border: 1px solid #c9dbf4; border-radius: 4px; background: #eaf2fd; color: #204e8b; overflow: hidden; }
.seg.active { border-color: #245eaa; box-shadow: inset 0 0 0 1px #245eaa; background: #d6e8ff; }
.seg.idle { background: #f0f2f6; border-color: #dce3ed; color: #6b7c90; }
.seg-label { font-size: 12px; font-weight: 700; }
.seg small { font-size: 10px; opacity: .75; }
.timeline .tick { border: 1px solid transparent; flex: 1 0 30px; }
.timeline .tick.current { background: #245eaa; color: white; border-color: #193f76; box-shadow: 0 0 0 2px #9dc0ee; }
.timeline .tick.current small { color: #dce9fa; }
.timeline .tick.future { background: #eef1f5; color: #8b9aac; }
.timeline .tick.done.idle { background: #e8ecf2; color: #6b7c90; }
.snapshot-info { font-size: 12px; color: #42566e; margin: 10px 0 0; }
</style>
