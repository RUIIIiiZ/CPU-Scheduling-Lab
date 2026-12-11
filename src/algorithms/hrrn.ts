import type { Decision, DecisionMetric, ProcessState, SchedulingContext, Strategy } from '../core/types'

/**
 * 高响应比优先（HRRN，非抢占）。
 *
 * 响应比 H = (已等待时间 + 服务时间) / 服务时间 = 1 + 已等待时间 / 服务时间
 *
 * 设计约束（docs/interface-spec.md）：
 * 1. 只做决策，不修改上下文、进程状态或就绪队列；等待时间与剩余时间由引擎维护。
 * 2. 非抢占：running 非空且未完成时必须继续选它，不得因为其他候选响应比更高而切换。
 * 3. 平局规则：响应比最大者优先；相同则到达时间早者优先；再相同按输入顺序。
 * 4. 为空闲或全部完成时才可以返回 null。
 */

/** 响应比参与比较时使用完整精度，只在展示阶段格式化。 */
function ratioOf(p: ProcessState): number {
  return (p.waiting + p.burst) / p.burst
}

function formatRatio(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(3)
}

/** 生成带具体代入数值的表达式，便于面板直接展示，不用 UI 再推导。 */
function expressionOf(p: ProcessState): string {
  const numerator = p.waiting + p.burst
  const sign = numerator % p.burst === 0 ? '=' : '≈'
  return `H = (等待 ${p.waiting} + 执行 ${p.burst}) / ${p.burst} = ${numerator}/${p.burst} ${sign} ${formatRatio(ratioOf(p))}`
}

/**
 * 响应比交叉相乘比较：返回 a 与 b 的响应比之差（乘过分母，整数）。
 * 用 (waitA + burstA) * burstB 与 (waitB + burstB) * burstA 比较，全部为整数运算，
 * 避免 1/3 这类除法的浮点误差把本该并列的候选判成不等。
 */
function ratioDiff(a: ProcessState, b: ProcessState): number {
  return (a.waiting + a.burst) * b.burst - (b.waiting + b.burst) * a.burst
}

/** 平局判定同样用交叉相乘，保证与比较口径一致。 */
function sameRatio(a: ProcessState, b: ProcessState): boolean {
  return ratioDiff(a, b) === 0
}

interface Selection {
  best: ProcessState
  tied: ProcessState[]
}

/** 在就绪候选中选响应比最大者；平局依次比较到达时间、输入顺序。 */
function selectBest(candidates: ProcessState[], order: Map<string, number>): Selection | null {
  let best: ProcessState | null = null
  for (const candidate of candidates) {
    if (best === null) {
      best = candidate
      continue
    }
    const diff = ratioDiff(candidate, best)
    if (diff > 0) {
      best = candidate
    } else if (diff === 0) {
      if (candidate.arrival !== best.arrival) {
        if (candidate.arrival < best.arrival) best = candidate
      } else if ((order.get(candidate.id) ?? 0) < (order.get(best.id) ?? 0)) {
        best = candidate
      }
    }
  }
  if (best === null) return null
  const chosen: ProcessState = best
  return { best: chosen, tied: candidates.filter(p => p.id !== chosen.id && sameRatio(p, chosen)) }
}

/**
 * 非抢占期间的解释文本。
 * 运行中的进程不参与本次选择，因此这里不把它算出的 H 拿去和就绪候选比较，
 * 只说明「就绪队列里最高的是谁，但当前进程仍在运行，所以不切换」。
 */
function holdReason(running: ProcessState, selection: Selection | null): string {
  const head = `非抢占：${running.id} 仍在运行（剩余 ${running.remaining}），本时刻不发生切换`
  if (selection === null) return `${head}；就绪队列为空，没有其他候选进程`
  const peak = selection.best
  const peakRatio = formatRatio(ratioOf(peak))
  return `${head}；就绪队列中响应比最高的是 ${peak.id}（H = ${peakRatio}，即 (${peak.waiting} + ${peak.burst}) / ${peak.burst}），该值只用于下一次选择，执行期间不因响应比变化抢占`
}

/** 选中新进程时的解释文本，含候选数量、代入数值与平局说明。 */
function dispatchReason(selection: Selection, candidateCount: number): string {
  const { best, tied } = selection
  const head = `就绪队列 ${candidateCount} 个候选，${best.id} 响应比最高（H = ${formatRatio(ratioOf(best))}，即 (${best.waiting} + ${best.burst}) / ${best.burst}），选择 ${best.id}`
  if (tied.length === 0) return `${head}；无平局，按最大响应比直接选中`
  const tiedIds = tied.map(p => p.id).join('、')
  const arrivals = [best, ...tied].map(p => `${p.id} 到达 ${p.arrival}`).join('，')
  return `${head}；${best.id} 与 ${tiedIds} 响应比相同，按到达时间与输入顺序比较（${arrivals}）后选择 ${best.id}`
}

export const hrrn: Strategy = {
  id: 'HRRN',
  decide(context: SchedulingContext): Decision {
    const order = new Map<string, number>()
    context.processes.forEach((p, i) => order.set(p.id, i))
    const lookup = (id: string): ProcessState => context.processes[order.get(id)!]

    // 每个就绪候选都给出一条计算记录，即使本轮不会发生切换（规范要求可解释）。
    const ready = context.readyQueue.map(lookup)
    const calculations: DecisionMetric[] = ready.map(p => ({
      processId: p.id,
      name: '响应比 H',
      value: ratioOf(p),
      expression: expressionOf(p),
    }))

    if (context.running !== null) {
      const running = lookup(context.running)
      const selection = selectBest(ready, order)
      return { selected: running.id, reason: holdReason(running, selection), calculations }
    }

    if (ready.length === 0) {
      return { selected: null, reason: '没有就绪进程，本时刻 CPU 空闲', calculations: [] }
    }

    const selection = selectBest(ready, order)!
    return { selected: selection.best.id, reason: dispatchReason(selection, ready.length), calculations }
  },
}
