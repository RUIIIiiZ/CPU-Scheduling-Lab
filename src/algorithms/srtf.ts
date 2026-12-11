import type { Strategy } from '../core/types'

export const srtf: Strategy = {
  id: 'SRTF',
  decide({ processes, readyQueue, running }) {
    const current = processes.find(process => process.id === running)
    const ready = processes.filter(process => readyQueue.includes(process.id))
    // filter 保留输入顺序，稳定排序同时处理到达时间相同的平局。
    const [shortest] = ready.sort((a, b) => a.remaining - b.remaining || a.arrival - b.arrival)
    const candidates = current ? [current, ...ready] : ready
    const calculations = candidates.map(({ id, burst, executed, remaining }) => ({
      processId: id,
      name: '剩余时间',
      value: remaining,
      expression: `${burst} − ${executed} = ${remaining}`,
    }))

    if (current && (!shortest || current.remaining <= shortest.remaining)) {
      const reason = shortest?.remaining === current.remaining
        ? `${current.id} 与就绪候选的最短剩余时间同为 ${current.remaining}，当前进程继续运行`
        : `${current.id} 的剩余时间最短（${current.remaining}），继续运行`
      return { selected: current.id, reason, calculations }
    }

    if (!shortest) {
      return { selected: null, reason: '没有可运行进程，CPU 空闲', calculations }
    }

    const selection = `选择 ${shortest.id}（剩余 ${shortest.remaining}）`
    const tied = ready.some(process => process !== shortest && process.remaining === shortest.remaining)
    const tieReason = tied ? '，就绪候选平局按到达时间、输入顺序处理' : ''
    const reason = current
      ? `${selection}${tieReason}，少于 ${current.id} 的剩余时间 ${current.remaining}，发生抢占`
      : `${selection}${tieReason}`
    return { selected: shortest.id, reason, calculations }
  },
}
