import type { SimulationInput } from './types'
// 基线约束，成员二可扩展错误信息与 UI；限制总时长以避免浏览器卡死。
export function validate(input: SimulationInput): void {
  if (input.processes.length < 3 || input.processes.length > 6) throw Error('进程数量应为 3–6')
  if (!Number.isSafeInteger(input.quantum) || input.quantum < 1) throw Error('时间片必须为正整数')
  const ids = new Set<string>()
  for (const p of input.processes) {
    if (!p.id.trim() || ids.has(p.id)) throw Error('进程编号不能为空或重复')
    ids.add(p.id)
    if (!Number.isSafeInteger(p.arrival) || p.arrival < 0 || !Number.isSafeInteger(p.burst) || p.burst < 1 || !Number.isSafeInteger(p.priority)) throw Error('到达、执行和优先级参数无效')
  }
  if (Math.max(...input.processes.map(p=>p.arrival)) + input.processes.reduce((s,p)=>s+p.burst,0) > 2000) throw Error('演示时长上限为 2000 个时间单位')
}
