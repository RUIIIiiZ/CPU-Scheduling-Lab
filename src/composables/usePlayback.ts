import { ref, computed, watch, onScopeDispose, type Ref, type ComputedRef } from 'vue'
import type { SimulationResult, Snapshot } from '../core/types'

/**
 * 回放控制（成员四）。
 *
 * 架构约束（docs/architecture.md、docs/development-guide.md）：
 * - 采用「预计算快照 + 播放索引」：本 composable 只持有播放索引 time、是否播放 playing 与倍速 speed。
 * - 不修改 SimulationResult / snapshots；前进、回退、跳转、自动播放都只改变索引。
 * - UI 通过 snapshot 读取当前快照，不重新推导调度决策、不维护独立的进程状态。
 * - 修改输入后应重新运行 simulate() 生成新结果；结果对象变化时自动暂停并归零。
 *
 * 兼容：入参仍为 Ref<SimulationResult | null>（App.vue 现有调用方式），
 * 也可直接传 Ref<readonly Snapshot[] | null>（父组件只传 snapshots 的场景）。
 */

export type PlaybackSource = Ref<SimulationResult | readonly Snapshot[] | null>

/** 可选的播放倍速；数值越大，每步间隔越短。 */
export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4] as const
const BASE_INTERVAL_MS = 800

export interface PlaybackApi {
  /** 当前播放索引，也是快照索引 / 时间 t。 */
  time: Ref<number>
  currentIndex: ComputedRef<number>
  playing: Ref<boolean>
  speed: Ref<number>
  speeds: readonly number[]
  maxTime: ComputedRef<number>
  total: ComputedRef<number>
  /** 当前索引对应的快照，只读消费。 */
  snapshot: ComputedRef<Snapshot | null>
  play(): void
  pause(): void
  toggle(): void
  next(): void
  prev(): void
  seek(t: number): void
  reset(): void
  toEnd(): void
  setSpeed(value: number): void
}

function isSnapshotArray(value: SimulationResult | readonly Snapshot[] | null): value is readonly Snapshot[] {
  return Array.isArray(value)
}

/** 只读提取快照数组，绝不修改传入结果。 */
function snapshotsOf(source: PlaybackSource): readonly Snapshot[] {
  const value = source.value
  if (value === null) return []
  return isSnapshotArray(value) ? value : value.snapshots
}

export function usePlayback(result: PlaybackSource): PlaybackApi {
  const time = ref(0)
  const playing = ref(false)
  const speed = ref<number>(1)

  const total = computed(() => snapshotsOf(result).length)
  const maxTime = computed(() => Math.max(0, total.value - 1))
  const currentIndex = computed(() => time.value)
  const snapshot = computed<Snapshot | null>(() => snapshotsOf(result)[time.value] ?? null)

  let timer: ReturnType<typeof setInterval> | null = null

  function stopTimer(): void {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  function intervalMs(): number {
    return Math.max(50, Math.round(BASE_INTERVAL_MS / Math.max(0.25, speed.value)))
  }

  /** 唯一的索引写入口：夹紧到 [0, maxTime]，不触碰快照内容。 */
  function seek(t: number): void {
    const target = Number.isFinite(t) ? Math.trunc(t) : 0
    time.value = Math.max(0, Math.min(maxTime.value, target))
    if (time.value >= maxTime.value) pause()
  }

  function startTimer(): void {
    stopTimer()
    timer = setInterval(() => {
      if (time.value >= maxTime.value) {
        pause()
        return
      }
      time.value += 1
      if (time.value >= maxTime.value) pause()
    }, intervalMs())
  }

  function play(): void {
    if (maxTime.value <= 0 || playing.value) return
    // 从末尾再次播放时回到起点；仅重置索引。
    if (time.value >= maxTime.value) time.value = 0
    playing.value = true
    startTimer()
  }

  function pause(): void {
    playing.value = false
    stopTimer()
  }

  function toggle(): void {
    if (playing.value) pause()
    else play()
  }

  function next(): void { seek(time.value + 1) }
  function prev(): void { seek(time.value - 1) }
  function reset(): void { pause(); time.value = 0 }
  function toEnd(): void { pause(); time.value = maxTime.value }

  function setSpeed(value: number): void {
    if (!Number.isFinite(value) || value <= 0) return
    speed.value = value
    if (playing.value) startTimer() // 立即按新倍速重设计时器
  }

  // 重新运行得到新结果 → 停止播放、索引归零；不修改旧结果。
  watch(() => result.value, () => { pause(); time.value = 0 })
  // 结果变短时把索引夹到有效范围，避免越界读取快照。
  watch(maxTime, max => {
    if (time.value > max) {
      pause()
      time.value = max
    }
  })
  onScopeDispose(pause)

  return {
    time, currentIndex, playing, speed, speeds: PLAYBACK_SPEEDS,
    maxTime, total, snapshot,
    play, pause, toggle, next, prev, seek, reset, toEnd, setSpeed,
  }
}

