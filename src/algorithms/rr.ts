import type { Decision, DecisionMetric, ProcessState, SchedulingContext, Strategy } from '../core/types'

/**
 * 时间片轮转（RR）策略 —— 只负责调度决策，不更新任何状态。
 *
 * 契约来源：docs/interface-spec.md §2 时间步语义、§3 六种策略规则；docs/architecture.md。
 *
 * 1. decide 无副作用：不修改 context、processes、readyQueue，也不出队 / 重新入队任何进程；
 *    引擎是唯一状态更新者，旧运行者由引擎在选中新进程后追加到队尾。
 * 2. 引擎在调用 decide 之前已经处理完「上一单位完成的进程」和「t 时刻新到达的进程」，
 *    所以 ctx.readyQueue 的顺序已经体现「先完成、再新到达，最后旧运行者入队」的语义；
 *    同时到达按输入顺序追加，队列位置本身就是最后的平局依据，无需 RR 再比数值。
 * 3. 规则（与规范逐条对应）：
 *    - running 存在且 sliceUsed < quantum → 选 running，不切换；
 *    - 到期且 readyQueue 非空 → 选队首；
 *    - 到期且 readyQueue 为空但 running 存在 → 选 running 且 resetSlice = true；
 *    - running 为空 → 选队首或 null；仅在无就绪且无运行进程时返回 null。
 */

/** 只读查找表：把上下文快照映射为 id → 进程状态，不触碰原数组。 */
function indexProcesses(context: SchedulingContext): Map<string, Readonly<ProcessState>> {
  return new Map(context.processes.map(process => [process.id, process]))
}

/** 展示用的剩余执行时间表达式，含具体代入数值（规范 §1）。 */
function remainingExpression(process: Readonly<ProcessState> | undefined): string {
  return process ? `；剩余执行 ${process.burst} − ${process.executed} = ${process.remaining}` : ''
}

/**
 * 每个候选进程至少一条计算记录：运行者记录时间片计数，就绪者记录队列位置。
 * 旧运行者此刻尚未被引擎入队，因此不在候选计算里 —— 这正是「先完成 / 新到达，再入队旧运行者」的体现。
 */
function buildCalculations(context: SchedulingContext): DecisionMetric[] {
  const lookup = indexProcesses(context)
  const calculations: DecisionMetric[] = []

  if (context.running !== null) {
    calculations.push({
      processId: context.running,
      name: '时间片计数',
      value: context.sliceUsed,
      expression: `sliceUsed ${context.sliceUsed} / quantum ${context.quantum}，剩余 ${Math.max(0, context.quantum - context.sliceUsed)}${remainingExpression(lookup.get(context.running))}`,
    })
  }

  context.readyQueue.forEach((id, index) => {
    calculations.push({
      processId: id,
      name: '队列位置',
      value: index + 1,
      expression: `入队顺序 ${index + 1}（引擎顺序：完成 → t=${context.time} 新到达 → 旧运行者入队尾；同时到达按输入顺序）${remainingExpression(lookup.get(id))}`,
    })
  })

  return calculations
}

export const rr: Strategy = {
  id: 'RR',
  decide(context: SchedulingContext): Decision {
    const { time, running, sliceUsed, quantum, readyQueue } = context
    const calculations = buildCalculations(context)
    const queueText = readyQueue.length ? `[${readyQueue.join(', ')}]` : '[]'
    const head = readyQueue[0] ?? null

    // ① 时间片未耗尽：继续运行，不因就绪队列变化而抢占；
    //    新到达者此时已在队列中，但要等本时间片走完才有机会。
    if (running !== null && sliceUsed < quantum) {
      return {
        selected: running,
        reason: `时间片未耗尽：${running} 已用 ${sliceUsed}/${quantum}，剩余 ${quantum - sliceUsed} 单位，继续运行；就绪队列 ${queueText} 保持不动（引擎已先处理完成与 t=${time} 新到达），本时刻不切换`,
        calculations,
      }
    }

    // ② 时间片到期（或当前无运行者）且就绪队列非空：选队首。
    //    RR 不自行操作队列：旧运行者由引擎在本次选中后追加到队尾，
    //    因此队首必然是「完成与新到达处理完之后」排在最前的进程。
    if (head !== null) {
      const expired = running !== null && sliceUsed >= quantum
        ? `时间片到期（sliceUsed ${sliceUsed} = quantum ${quantum}）`
        : '当前无运行进程'
      const oldRunner = running !== null
        ? `旧运行者 ${running} 不在候选计算中，引擎选中后才把它追加到队尾`
        : '没有旧运行者需要重新入队'
      return {
        selected: head,
        reason: `${expired}：引擎已先处理完成与 t=${time} 新到达，就绪队列 ${queueText} 的队首为 ${head}（队列位置 1，同时到达按输入顺序作为最后的平局依据），按轮转顺序选择 ${head}；${oldRunner}，策略本身不入队 / 出队`,
        calculations,
      }
    }

    // ③ 时间片到期但就绪队列为空：不做无意义切换，重置时间片后继续运行同一进程。
    if (running !== null) {
      return {
        selected: running,
        resetSlice: true,
        reason: `时间片到期（sliceUsed ${sliceUsed} = quantum ${quantum}）但就绪队列为空：没有可替换的候选，不做无意义切换，选择 ${running} 并设置 resetSlice = true，由引擎把 sliceUsed 归零后重新计时`,
        calculations,
      }
    }

    // ④ 无运行者且无就绪进程：CPU 空闲，等待下一次到达。
    return {
      selected: null,
      reason: `t=${time} 就绪队列为空且没有运行进程，CPU 空闲；新进程到达后仍由引擎推进并再次调用策略`,
      calculations: [],
    }
  },
}
