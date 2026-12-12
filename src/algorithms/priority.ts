import type { Decision, DecisionMetric, ProcessState, SchedulingContext, Strategy } from '../core/types'

/**
 * 抢占式优先级调度（Priority，Preemptive）。
 *
 * 设计约束（docs/interface-spec.md）：
 * 1. priority 为整数，数值越小优先级越高（支持负数、0 与正数）。
 * 2. 抢占规则：仅当就绪候选的最小 priority 严格小于当前运行者的 priority 时才发生抢占；
 *    同优先级不抢占当前运行者。
 * 3. 平局规则：就绪候选 priority 相同时，先按到达时间 arrival 较早者优先，
 *    再按输入顺序（context.processes 中的先后顺序）优先。
 * 4. 纯函数无副作用：不得修改 context、processes 或 readyQueue；
 *    仅在无运行进程且无就绪进程时返回 selected = null。
 */

interface ReadySelection {
  best: Readonly<ProcessState>
  tied: Readonly<ProcessState>[]
}

/** 从就绪候选中选出 priority 最小者；平局依次比较到达时间与输入顺序。 */
function selectBestReady(
  ready: readonly Readonly<ProcessState>[],
  order: Map<string, number>,
): ReadySelection | null {
  let best: Readonly<ProcessState> | null = null

  for (const candidate of ready) {
    if (best === null) {
      best = candidate
      continue
    }

    if (candidate.priority < best.priority) {
      best = candidate
    } else if (candidate.priority === best.priority) {
      if (candidate.arrival !== best.arrival) {
        if (candidate.arrival < best.arrival) {
          best = candidate
        }
      } else if ((order.get(candidate.id) ?? 0) < (order.get(best.id) ?? 0)) {
        best = candidate
      }
    }
  }

  if (best === null) return null
  const chosen = best
  const tied = ready.filter(p => p.id !== chosen.id && p.priority === chosen.priority)
  return { best: chosen, tied }
}

function formatTieBreak(selection: ReadySelection): string {
  const tiedIds = selection.tied.map(p => p.id).join('、')
  const arrivals = [selection.best, ...selection.tied]
    .map(p => `${p.id} 到达 ${p.arrival}`)
    .join('，')
  return `${selection.best.id} 与 ${tiedIds} 优先级同为 ${selection.best.priority}，按到达时间与输入顺序比较（${arrivals}）后选择 ${selection.best.id}`
}

export const priority: Strategy = {
  id: 'Priority',
  decide(context: SchedulingContext): Decision {
    const order = new Map<string, number>()
    const byId = new Map<string, Readonly<ProcessState>>()

    context.processes.forEach((p, index) => {
      order.set(p.id, index)
      byId.set(p.id, p)
    })

    const current = context.running !== null ? (byId.get(context.running) ?? null) : null
    const ready = context.readyQueue
      .map(id => byId.get(id))
      .filter((p): p is Readonly<ProcessState> => p !== undefined)

    const candidates = current ? [current, ...ready] : ready
    const calculations: DecisionMetric[] = candidates.map(p => ({
      processId: p.id,
      name: '优先级',
      value: p.priority,
      expression: `priority = ${p.priority}（${p.id === current?.id ? '当前运行' : '就绪'}，数值越小优先级越高，到达 t=${p.arrival}）`,
    }))

    const bestReady = selectBestReady(ready, order)

    if (current !== null) {
      if (bestReady === null) {
        return {
          selected: current.id,
          reason: `${current.id}（priority = ${current.priority}）继续运行，当前就绪队列为空`,
          calculations,
        }
      }

      if (current.priority <= bestReady.best.priority) {
        if (current.priority === bestReady.best.priority) {
          const sameIds = ready
            .filter(p => p.priority === current.priority)
            .map(p => p.id)
            .join('、')
          return {
            selected: current.id,
            reason: `${current.id} 与就绪候选 ${sameIds} 优先级同为 ${current.priority}，同优先级不抢占当前运行者，${current.id} 继续运行`,
            calculations,
          }
        }

        return {
          selected: current.id,
          reason: `${current.id} 优先级更高（${current.priority} < 就绪最高 ${bestReady.best.id} 的 ${bestReady.best.priority}），继续运行`,
          calculations,
        }
      }

      const tieSuffix = bestReady.tied.length > 0 ? `；${formatTieBreak(bestReady)}` : ''
      return {
        selected: bestReady.best.id,
        reason: `选择 ${bestReady.best.id}（priority = ${bestReady.best.priority}），高于当前运行者 ${current.id}（priority = ${current.priority}），发生抢占${tieSuffix}`,
        calculations,
      }
    }

    if (bestReady === null) {
      return {
        selected: null,
        reason: '没有可运行进程，CPU 空闲',
        calculations: [],
      }
    }

    const reason = bestReady.tied.length > 0
      ? `就绪队列 ${ready.length} 个候选，${formatTieBreak(bestReady)}`
      : `就绪队列 ${ready.length} 个候选，${bestReady.best.id} 优先级最高（priority = ${bestReady.best.priority}，数值越小优先级越高），选择 ${bestReady.best.id}`

    return {
      selected: bestReady.best.id,
      reason,
      calculations,
    }
  },
}
