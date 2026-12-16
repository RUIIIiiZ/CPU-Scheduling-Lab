import type { Strategy } from '../core/types'

export const sjf: Strategy = {
  id: 'SJF',
  decide(context) {
    const ready = context.processes.filter(process => context.readyQueue.includes(process.id))
    const calculations = ready.map(process => ({
      processId: process.id,
      name: '执行时长',
      value: process.burst,
      expression: `${process.id} 的原始执行时长 burst = ${process.burst}`,
    }))

    if (context.running !== null) {
      return {
        selected: context.running,
        reason: `${context.running} 尚未完成，SJF 采用非抢占调度，继续运行`,
        calculations,
      }
    }

    // filter 保留了输入顺序，稳定排序会保留执行时长和到达时间都相同的进程顺序。
    ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival)
    const best = ready[0]
    if (!best) {
      return { selected: null, reason: '就绪队列为空，CPU 空闲', calculations }
    }

    let reason = `选择 ${best.id}，就绪进程中的最短执行时长为 ${best.burst}`
    const sameBurst = ready.filter(process => process.burst === best.burst)
    if (sameBurst.length > 1) {
      const sameArrival = sameBurst.filter(process => process.arrival === best.arrival)
      reason += `。执行时长相同的进程中，最早到达时间为 ${best.arrival}`
      if (sameArrival.length > 1) {
        reason += `，${sameArrival.map(process => process.id).join('、')} 同时到达，按输入顺序选择 ${best.id}`
      }
    }

    return { selected: best.id, reason, calculations }
  },
}
