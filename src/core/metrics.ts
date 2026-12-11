import type { SimulationResult, ProcessMetrics } from './types'
// 成员二：扩展汇总和逐项核验。仅允许完整仿真结果。
export function metrics(result: SimulationResult): ProcessMetrics[] {
  const last=result.snapshots.at(-1)
  if(!last?.finished) throw Error('仿真未完成')
  return last.processes.map(p=>({id:p.id,firstStart:p.firstStart!,completion:p.completion!,response:p.firstStart!-p.arrival,turnaround:p.completion!-p.arrival,waiting:p.completion!-p.arrival-p.burst}))
}
