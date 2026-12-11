import type { Snapshot, Status } from '../core/types'

/**
 * 实时决策面板与事件日志共用的快照解析工具。
 *
 * 这里只做只读推理：输入是引擎生成的 Snapshot，输出是分类标签与文案。
 * 不重新推导调度决策，也不修改快照；算法与状态推进仍由 engine + Strategy 负责。
 */

export type ScheduleKind = 'finished' | 'idle' | 'dispatch' | 'continue'

export interface ScheduleSummary {
  kind: ScheduleKind
  badge: string
  detail: string
  /** 本时刻是否有进程被迫让出 CPU（抢占或时间片耗尽），由 transitions 推断。 */
  preempted: boolean
}

const REASON_PREEMPT = '被抢占或时间片耗尽'

/** 找出本时刻「释放 CPU」的转换，用于区分继续运行与真正的新调度。 */
function findRelease(snapshot: Snapshot) {
  return snapshot.transitions.find(t => t.from === 'RUNNING' && t.to === 'READY')
}

function findDispatch(snapshot: Snapshot) {
  return snapshot.transitions.find(t => t.to === 'RUNNING')
}

/** 单个快照的调度判定：区分空闲、继续运行、新调度、全部完成。 */
export function summarize(snapshot: Snapshot): ScheduleSummary {
  const release = findRelease(snapshot)
  const dispatch = findDispatch(snapshot)

  if (snapshot.finished) {
    return {
      kind: 'finished',
      badge: '全部完成',
      detail: `t = ${snapshot.time} 时所有进程均已 FINISHED，这是终止快照，没有对应的执行区间`,
      preempted: false,
    }
  }

  if (snapshot.running === null) {
    return {
      kind: 'idle',
      badge: 'CPU 空闲',
      detail: `t = ${snapshot.time} 时没有就绪进程，CPU 记录为 idle，不计入任何进程的执行时间`,
      preempted: false,
    }
  }

  if (dispatch) {
    const firstRun = snapshot.processes.find(p => p.id === dispatch.processId)
    const isFirst = firstRun?.firstStart === snapshot.time
    const detail = release
      ? `t = ${snapshot.time} 时 ${release.processId} 让出 CPU（${release.reason}），调度选中 ${dispatch.processId}`
      : `t = ${snapshot.time} 时调度选中 ${dispatch.processId}${isFirst ? `，记录 firstStart = ${snapshot.time}` : ''}`
    return {
      kind: 'dispatch',
      badge: release ? '发生切换' : '新调度',
      detail,
      preempted: release !== undefined,
    }
  }

  return {
    kind: 'continue',
    badge: '继续运行',
    detail: `t = ${snapshot.time} 时 ${snapshot.running} 继续占用 CPU，本时刻没有发生新的调度，决策面板给出的候选值只用于解释当前选择`,
    preempted: false,
  }
}

export type EventTone = 'arrival' | 'dispatch' | 'switch' | 'finish' | 'continue' | 'idle' | 'end'

export interface EventRow {
  key: string
  time: number
  tone: EventTone
  text: string
  /** 是否属于当前回放时刻，用于高亮。 */
  current: boolean
}

function statusLabel(status: Status): string {
  return status
}

/** 把一条状态转换翻译成人能读懂的事件语句。 */
function describeTransition(snapshot: Snapshot, transition: Snapshot['transitions'][number]): { tone: EventTone; text: string } {
  const { processId, from, to, reason } = transition
  const process = snapshot.processes.find(p => p.id === processId)

  if (from === 'NEW' && to === 'READY') {
    return { tone: 'arrival', text: `${processId} 于 arrival = ${process?.arrival ?? snapshot.time} 到达，按输入顺序进入就绪队列` }
  }
  if (to === 'RUNNING') {
    const first = process?.firstStart === snapshot.time
    return {
      tone: 'dispatch',
      text: `${processId} 获得 CPU，从就绪队列移出并转为 RUNNING${first ? `（首次运行，firstStart = ${snapshot.time}）` : ''}`,
    }
  }
  if (from === 'RUNNING' && to === 'READY') {
    return {
      tone: 'switch',
      text: `${processId} 让出 CPU 并回到就绪队列队尾（${reason}），此后由引擎按队列规则重新选择`,
    }
  }
  if (from === 'RUNNING' && to === 'FINISHED') {
    return {
      tone: 'finish',
      text: `${processId} ${reason}，completion = ${process?.completion ?? snapshot.time}，remaining 归零`,
    }
  }
  return { tone: 'switch', text: `${processId} 状态 ${from} → ${to}（${reason}）` }
}

/**
 * 把截至当前时刻的快照序列展开成事件流水。
 * 每个时刻至少产出一条记录，因此「继续运行」与「发生新调度」在日志里不会混为一谈。
 */
export function buildEventStream(history: readonly Snapshot[], currentTime: number): EventRow[] {
  const rows: EventRow[] = []

  for (const snapshot of history) {
    const current = snapshot.time === currentTime
    const push = (tone: EventTone, text: string) => {
      rows.push({ key: `${snapshot.time}-${rows.length}`, time: snapshot.time, tone, text, current })
    }

    if (snapshot.transitions.length > 0) {
      for (const transition of snapshot.transitions) {
        const { tone, text } = describeTransition(snapshot, transition)
        push(tone, text)
      }
    } else if (snapshot.finished) {
      push('end', '所有进程已完成，仿真在此刻结束')
    } else if (snapshot.running === null) {
      push('idle', 'CPU 空闲，本时刻没有可运行进程')
    } else {
      push('continue', `${snapshot.running} 继续执行，本时刻没有发生调度或状态转换`)
    }

    if (snapshot.finished && snapshot.transitions.length > 0) {
      push('end', `全部进程结束于 t = ${snapshot.time}，终止快照没有执行区间`)
    }
  }

  return rows
}

/** 关键事件：到达、获得 CPU、让出 CPU、完成、结束，用于过滤掉逐时刻的重复行。 */
export function isKeyEvent(row: EventRow): boolean {
  return row.tone !== 'continue' && row.tone !== 'idle'
}

/** 统计当前快照中的整体进度，供面板显示。 */
export function progressOf(snapshot: Snapshot) {
  const total = snapshot.processes.reduce((sum, p) => sum + p.burst, 0)
  const done = snapshot.processes.reduce((sum, p) => sum + p.executed, 0)
  const finished = snapshot.processes.filter(p => p.status === 'FINISHED').length
  return { total, done, finished, count: snapshot.processes.length }
}
