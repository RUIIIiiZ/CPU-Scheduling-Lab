import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { hrrn } from '../src/algorithms/hrrn'
import { example } from '../src/experiments/cases'
import { metrics } from '../src/core/metrics'
import type { ProcessInput, SimulationInput, SimulationResult, SchedulingContext } from '../src/core/types'

/** 构造输入，quantum 对 HRRN 无意义，但接口要求为正整数。 */
function build(processes: Array<[string, number, number]>, quantum = 2): SimulationInput {
  return {
    quantum,
    processes: processes.map(([id, arrival, burst]) => ({ id, arrival, burst, priority: 0 })),
  }
}

const trace = (result: SimulationResult) => result.trace.map(t => t.processId)

describe('HRRN 响应比公式', () => {
  it('H = (waiting + burst) / burst，就绪候选与最终结果一致', () => {
    const r = simulate(example, hrrn)
    // t=6：P2 已等待 5、burst 3；P3 已等待 4、burst 1
    const atSix = r.snapshots[6]
    const p2 = atSix.decision.calculations.find(c => c.processId === 'P2')!
    const p3 = atSix.decision.calculations.find(c => c.processId === 'P3')!
    expect(p2.value).toBeCloseTo((5 + 3) / 3, 10)
    expect(p3.value).toBeCloseTo((4 + 1) / 1, 10)
    expect(p2.expression).toBe('H = (等待 5 + 执行 3) / 3 = 8/3 ≈ 2.667')
    expect(p3.expression).toBe('H = (等待 4 + 执行 1) / 1 = 5/1 = 5')
    expect(atSix.decision.selected).toBe('P3')
  })
})

describe('HRRN 人工推演核对', () => {
  it('长短混合：P1 先跑满，长任务结束后按响应比先短后长', () => {
    // 手算：t=0 只有 P1 → 运行到 t=6；t=6 时 H(P2)=8/3≈2.667 < H(P3)=5 → P3；
    // t=7 选 P2，运行到 t=10。
    const r = simulate(example, hrrn)
    expect(trace(r)).toEqual(['P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P3', 'P2', 'P2', 'P2'])
    expect(metrics(r).map(p => [p.id, p.firstStart, p.completion, p.response, p.turnaround, p.waiting])).toEqual([
      ['P1', 0, 6, 0, 6, 0],
      ['P2', 7, 10, 6, 9, 6],
      ['P3', 6, 7, 4, 5, 4],
    ])
    expect(r.snapshots.at(-1)?.finished).toBe(true)
    expect(r.snapshots.at(-1)?.processes.every(p => p.status === 'FINISHED')).toBe(true)
  })

  it('非抢占：运行期间后到进程响应比更高也不切换', () => {
    // P1 运行 t=0..9；P2、P3 在 t=5 到达。t=9 时 H(P2)=5 远高于 P1 的 1，仍必须继续 P1。
    const input = build([['P1', 0, 10], ['P2', 5, 1], ['P3', 5, 2]])
    const r = simulate(input, hrrn)
    expect(trace(r)).toEqual(['P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P2', 'P3', 'P3'])
    const atNine = r.snapshots[9]
    expect(atNine.decision.selected).toBe('P1')
    expect(atNine.decision.reason).toContain('非抢占')
    // 候选指标照常给出，说明没有切换不是因为缺少计算依据
    const p2 = atNine.decision.calculations.find(c => c.processId === 'P2')!
    expect(p2.value).toBeCloseTo(5, 10)
    expect(atNine.decision.reason).toContain('不因响应比变化抢占')
    expect(metrics(r).map(p => p.waiting)).toEqual([0, 5, 6])
  })
})

describe('HRRN 平局规则', () => {
  it('响应比相同时到达更早者优先', () => {
    // t=4 时 P2 等待 4、burst 4 → H=2；P3 等待 2、burst 2 → H=2，按到达时间选 P2。
    const input = build([['P1', 0, 4], ['P2', 0, 4], ['P3', 2, 2]])
    const r = simulate(input, hrrn)
    expect(r.snapshots[4].decision.selected).toBe('P2')
    expect(r.snapshots[4].decision.reason).toContain('响应比相同')
    expect(trace(r)).toEqual(['P1', 'P1', 'P1', 'P1', 'P2', 'P2', 'P2', 'P2', 'P3', 'P3'])
    expect(metrics(r).map(p => p.waiting)).toEqual([0, 4, 6])
  })

  it('同时到达且响应比相同时按输入顺序', () => {
    const input = build([['P1', 0, 3], ['P2', 0, 3], ['P3', 0, 3]])
    const r = simulate(input, hrrn)
    expect(r.snapshots[0].decision.selected).toBe('P1')
    expect(r.snapshots[0].decision.reason).toContain('输入顺序')
    expect(trace(r)).toEqual(['P1', 'P1', 'P1', 'P2', 'P2', 'P2', 'P3', 'P3', 'P3'])
  })

  it('非整除响应比用交叉相乘比较，避免浮点误差误判', () => {
    // P2: (2+3)/3 = 5/3；P3: (1+1)/1 = 2 → 严格大于，不应判为平局。
    const input = build([['P1', 0, 3], ['P2', 2, 3], ['P3', 2, 1]])
    const r = simulate(input, hrrn)
    expect(r.snapshots[3].decision.selected).toBe('P3')
    expect(r.snapshots[3].decision.reason).not.toContain('响应比相同')
  })
})

describe('HRRN 边界场景', () => {
  it('全部进程同时到达之前的空闲不产生调度', () => {
    const input = build([['P1', 3, 2], ['P2', 3, 3], ['P3', 3, 1]])
    const r = simulate(input, hrrn)
    expect(trace(r)).toEqual([null, null, null, 'P1', 'P1', 'P3', 'P2', 'P2', 'P2'])
    expect(r.snapshots[0].decision.selected).toBeNull()
    expect(r.snapshots[0].decision.reason).toContain('空闲')
    expect(metrics(r).map(p => p.firstStart)).toEqual([3, 6, 5])
  })

  it('完成与到达同刻：新到达进程与刚完成后的就绪队列一起参与选择', () => {
    // P1 于 t=4 完成，P2 于 t=4 到达。P3 已在队列中等待。
    const input = build([['P1', 0, 4], ['P2', 4, 2], ['P3', 1, 2]])
    const r = simulate(input, hrrn)
    const atFour = r.snapshots[4]
    expect(atFour.processes.find(p => p.id === 'P1')?.completion).toBe(4)
    expect(atFour.processes.find(p => p.id === 'P2')?.status).toBe('READY')
    // H(P2)=1，H(P3)=(3+2)/2=2.5 → 选 P3，不能因为 P2 刚到就直接运行
    expect(atFour.decision.selected).toBe('P3')
    expect(trace(r)).toEqual(['P1', 'P1', 'P1', 'P1', 'P3', 'P3', 'P2', 'P2'])
  })

  it('单进程到达后一直运行到完成，没有候选时也给出解释', () => {
    const r = simulate(example, hrrn)
    const first = r.snapshots[0]
    expect(first.decision.calculations.length).toBe(1)
    expect(first.decision.selected).toBe('P1')
  })
})

describe('HRRN 与统一契约的一致性', () => {
  it('decide 无副作用且可重复得到相同结果', () => {
    const r = simulate(example, hrrn)
    const snapshot = r.snapshots[6]
    const context: SchedulingContext = {
      time: 6,
      processes: snapshot.processes,
      readyQueue: snapshot.readyQueue,
      running: snapshot.running,
      sliceUsed: snapshot.sliceUsed,
      quantum: 2,
    }
    const before = JSON.stringify(context)
    const first = hrrn.decide(context)
    const second = hrrn.decide(context)
    expect(JSON.stringify(context)).toBe(before)
    expect(first).toEqual(second)
    expect(simulate(example, hrrn).trace).toEqual(r.trace)
  })

  it('executed + remaining = burst，累计等待与最终等待一致', () => {
    const r = simulate(example, hrrn)
    const result = metrics(r)
    for (const p of r.snapshots.at(-1)!.processes) {
      expect(p.executed + p.remaining).toBe(p.burst)
      expect(p.remaining).toBe(0)
      expect(p.waiting).toBe(p.completion! - p.arrival - p.burst)
      expect(p.firstStart).not.toBeNull()
      expect(result.find(m => m.id === p.id)?.waiting).toBe(p.waiting)
    }
  })

  it('输入与历史快照不被修改', () => {
    const input = build([['P1', 0, 4], ['P2', 0, 4], ['P3', 2, 2]])
    const original = JSON.stringify(input)
    const r = simulate(input, hrrn)
    expect(JSON.stringify(input)).toBe(original)
    expect(r.snapshots[0].processes[0].remaining).toBe(4)
    expect(r.snapshots[1].processes[0].remaining).toBe(3)
    const processes: ProcessInput[] = input.processes
    expect(processes.map(p => p.burst)).toEqual([4, 4, 2])
  })
})
