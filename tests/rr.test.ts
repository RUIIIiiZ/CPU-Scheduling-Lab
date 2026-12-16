import { describe, expect, it } from 'vitest'
import { rr } from '../src/algorithms/rr'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import type { ProcessInput, ProcessState, SchedulingContext, SimulationInput } from '../src/core/types'

/**
 * 成员四 · RR 时间片轮转测试。
 *
 * 所有仿真断言都调用公共引擎 simulate(input, rr)，不在此实现第二套仿真循环。
 * 分组：正常场景 / 边界场景 / 人工计算核对 / Strategy 决策契约 / 快照与确定性。
 */

function process(id: string, arrival: number, burst: number): ProcessInput {
  return { id, arrival, burst, priority: 0 }
}

function input(processes: ProcessInput[], quantum: number): SimulationInput {
  return { quantum, processes }
}

/** 测试用例 A：q=2，错时到达、长短任务混合。人工推演见「人工计算核对」分组。 */
const caseA = input([process('P1', 0, 5), process('P2', 1, 3), process('P3', 3, 2)], 2)

function readyProcess(proc: ProcessInput): ProcessState {
  return {
    ...proc, executed: 0, remaining: proc.burst, waiting: 0,
    status: 'READY', firstStart: null, completion: null,
  }
}

// ============================================================
// 1. 正常场景
// ============================================================

describe('RR · 正常场景（公共 simulate 引擎）', () => {
  it('多进程、不同 arrival/burst：按时间片轮转，队列顺序与快照一致', () => {
    const result = simulate(caseA, rr)
    const { snapshots, trace } = result

    expect(result.algorithm).toBe('RR')
    expect(trace.map(tick => tick.processId)).toEqual([
      'P1', 'P1', 'P2', 'P2', 'P1', 'P1', 'P3', 'P3', 'P2', 'P1',
    ])
    // 快照以时间为索引，0 连续到最后完成时刻（终止快照没有对应 Tick）。
    expect(snapshots.map(s => s.time)).toEqual(Array.from({ length: 11 }, (_, t) => t))
    expect(trace).toHaveLength(snapshots.length - 1)

    expect([0, 1, 2, 3, 4, 6, 8, 9, 10].map(t => [
      snapshots[t].time, snapshots[t].running, snapshots[t].readyQueue,
      snapshots[t].sliceUsed, snapshots[t].remainingQuantum,
    ])).toEqual([
      [0, 'P1', [], 0, 2],
      [1, 'P1', ['P2'], 1, 1],
      [2, 'P2', ['P1'], 0, 2],
      [3, 'P2', ['P1', 'P3'], 1, 1],
      [4, 'P1', ['P3', 'P2'], 0, 2],
      [6, 'P3', ['P2', 'P1'], 0, 2],
      [8, 'P2', ['P1'], 0, 2],
      [9, 'P1', [], 0, 2],
      [10, null, [], 0, null],
    ])

    // t=2 与 t=4 是典型的时间片耗尽切换：完成/到达先处理，旧运行者最后入队尾。
    expect(snapshots[2].transitions.map(({ processId, from, to }) => [processId, from, to]))
      .toEqual([['P1', 'RUNNING', 'READY'], ['P2', 'READY', 'RUNNING']])
    expect(snapshots[4].transitions.map(({ processId, from, to }) => [processId, from, to]))
      .toEqual([['P2', 'RUNNING', 'READY'], ['P1', 'READY', 'RUNNING']])
    expect(snapshots[2].decision.selected).toBe('P2')
    expect(snapshots[2].decision.reason).toContain('时间片到期')
    expect(snapshots[1].decision.reason).toContain('时间片未耗尽')
    expect(snapshots[2].decision.calculations.map(m => [m.processId, m.name, m.value])).toEqual([
      ['P1', '时间片计数', 2], ['P2', '队列位置', 1],
    ])
    expect(snapshots[10].finished).toBe(true)
    expect(snapshots[10].decision).toEqual({ selected: null, reason: '全部进程已完成', calculations: [] })
  })

  it('至少两个时间片对照：q=1 与 q=2 的轨迹、首次响应和等待时间不同', () => {
    const small = simulate(input(caseA.processes.map(p => ({ ...p })), 1), rr)
    const large = simulate(caseA, rr)

    expect(small.trace.map(t => t.processId)).toEqual([
      'P1', 'P2', 'P1', 'P2', 'P3', 'P1', 'P2', 'P3', 'P1', 'P1',
    ])
    expect(small.trace.map(t => t.processId)).not.toEqual(large.trace.map(t => t.processId))
    expect(metrics(small)).toEqual([
      { id: 'P1', firstStart: 0, completion: 10, response: 0, turnaround: 10, waiting: 5 },
      { id: 'P2', firstStart: 1, completion: 7, response: 0, turnaround: 6, waiting: 3 },
      { id: 'P3', firstStart: 4, completion: 8, response: 1, turnaround: 5, waiting: 3 },
    ])
    expect(metrics(large)).toEqual([
      { id: 'P1', firstStart: 0, completion: 10, response: 0, turnaround: 10, waiting: 5 },
      { id: 'P2', firstStart: 2, completion: 9, response: 1, turnaround: 8, waiting: 5 },
      { id: 'P3', firstStart: 6, completion: 8, response: 3, turnaround: 5, waiting: 3 },
    ])
    // 每个时间单位恰好一段执行区间，单 CPU 不重叠。
    expect(small.trace.every((t, i) => t.start === i && t.end === i + 1)).toBe(true)
  })
})

// ============================================================
// 2. 边界场景
// ============================================================

describe('RR · 边界场景', () => {
  it('边界：初始与中间空闲区间、同时到达按输入顺序', () => {
    const result = simulate(input([
      process('P1', 2, 1), process('P2', 2, 1), process('P3', 5, 1),
    ], 2), rr)

    expect(result.trace.map(t => t.processId)).toEqual([null, null, 'P1', 'P2', null, 'P3'])
    expect(result.snapshots[0]).toMatchObject({
      running: null, readyQueue: [], finished: false,
      decision: { selected: null, calculations: [] },
    })
    expect(result.snapshots[0].decision.reason).toContain('CPU 空闲')
    expect(result.snapshots[2].readyQueue).toEqual(['P2'])
    expect(result.snapshots[2].decision.selected).toBe('P1')
    expect(result.snapshots[2].decision.reason).toContain('输入顺序')
    expect(result.snapshots[2].transitions.map(({ processId, from, to }) => [processId, from, to]))
      .toEqual([
        ['P1', 'NEW', 'READY'], ['P2', 'NEW', 'READY'], ['P1', 'READY', 'RUNNING'],
      ])
    expect(result.snapshots[4].decision.selected).toBe(null)
    expect(result.snapshots[6].finished).toBe(true)
  })

  it('边界（RR 必查）：时间片恰好耗尽与 t=2 新进程到达同刻', () => {
    // 人工推演：P1 在 [0,1) [1,2) 用满 q=2；t=2 时 P2、P3 同时到达，
    // 引擎先把完成 / 新到达处理完（ready=[P2,P3]），策略选队首 P2，
    // 引擎随后才把旧运行者 P1 追加到队尾，最终队列 [P3,P1]。
    const result = simulate(input([
      process('P1', 0, 5), process('P2', 2, 2), process('P3', 2, 1),
    ], 2), rr)

    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1', 'P2', 'P2', 'P3', 'P1', 'P1', 'P1',
    ])
    const atExpiry = result.snapshots[2]
    expect(atExpiry.decision).toMatchObject({ selected: 'P2', reason: expect.stringContaining('时间片到期') })
    expect(atExpiry.decision.reason).toContain('队尾')
    expect(atExpiry.decision.calculations.map(m => [m.processId, m.name, m.value])).toEqual([
      ['P1', '时间片计数', 2], ['P2', '队列位置', 1], ['P3', '队列位置', 2],
    ])
    // 旧运行者不在 decide 的候选计算里（尚未入队），但已出现在调度后的队列中。
    expect(atExpiry.decision.calculations.some(m => m.processId === 'P1' && m.name === '队列位置'))
      .toBe(false)
    expect(atExpiry.readyQueue).toEqual(['P3', 'P1'])
    expect(atExpiry.running).toBe('P2')
    expect(atExpiry.sliceUsed).toBe(0)
    expect(atExpiry.remainingQuantum).toBe(2)
    expect(atExpiry.transitions.map(({ processId, from, to }) => [processId, from, to])).toEqual([
      ['P2', 'NEW', 'READY'], ['P3', 'NEW', 'READY'],
      ['P1', 'RUNNING', 'READY'], ['P2', 'READY', 'RUNNING'],
    ])
    // 下一时刻 P3 到达与 P1 完成是否同刻，不改变 t=2 已确定的轮转顺序。
    expect(result.snapshots[4].readyQueue).toEqual(['P1'])
    expect(result.snapshots[4].running).toBe('P3')
  })

  it('边界：完成与到达同刻、队列为空时重置时间片继续运行', () => {
    // P1 独占 CPU，t=2 与 t=4 到期但队列为空 → resetSlice=true，不做无意义切换。
    const result = simulate(input([
      process('P1', 0, 5), process('P2', 5, 1), process('P3', 6, 1),
    ], 2), rr)

    expect(result.trace.map(t => t.processId)).toEqual([
      ...Array(5).fill('P1'), 'P2', 'P3',
    ])
    for (const t of [2, 4]) {
      const snapshot = result.snapshots[t]
      expect(snapshot.decision).toMatchObject({ selected: 'P1', resetSlice: true })
      expect(snapshot.decision.reason).toContain('resetSlice')
      expect(snapshot.running).toBe('P1')
      expect(snapshot.readyQueue).toEqual([])
      expect(snapshot.sliceUsed).toBe(0)
      expect(snapshot.remainingQuantum).toBe(2)
      expect(snapshot.transitions).toEqual([])
      expect(snapshot.events).toContain('时间片重新计时（继续运行同一进程）')
    }
    // t=5：P1 完成与 P2 到达同刻，完成先处理，新到达再入队，然后才调度。
    expect(result.snapshots[5].transitions.map(({ processId, from, to }) => [processId, from, to]))
      .toEqual([
        ['P1', 'RUNNING', 'FINISHED'], ['P2', 'NEW', 'READY'], ['P2', 'READY', 'RUNNING'],
      ])
    expect(result.snapshots[5].readyQueue).toEqual([])
    expect(result.snapshots.at(-1)).toMatchObject({ finished: true, running: null })
  })
})

// ============================================================
// 3. 人工计算核对（手算表逐项比对）
// ============================================================

describe('RR · 人工计算核对', () => {
  /**
   * 输入：q=2；P1(0,5)、P2(1,3)、P3(3,2)，priority 均为 0。
   * 手算规则：t 时刻先结算完成、再按输入顺序追加 arrival=t 的进程，
   * 未到期继续运行；到期选队首，旧运行者最后追加队尾；无就绪者重置时间片。
   *
   * t :  CPU   readyQueue(调度后)   sliceUsed(执行前)
   * 0 :  P1    []                   0
   * 1 :  P1    [P2]                 1
   * 2 :  P2    [P1]                 0   （P1 到期入队尾）
   * 3 :  P2    [P1,P3]              1   （P3 到达）
   * 4 :  P1    [P3,P2]              0   （P2 到期入队尾）
   * 5 :  P1    [P3,P2]              1
   * 6 :  P3    [P2,P1]              0   （P1 到期入队尾）
   * 7 :  P3    [P2,P1]              1
   * 8 :  P2    [P1]                 0   （P3 完成，completion=8）
   * 9 :  P1    []                   0   （P2 完成，completion=9）
   * 10:  终止快照（P1 completion=10，全部 FINISHED）
   *
   * 手算指标：P1 响应 0、周转 10、等待 5；P2 响应 1、周转 8、等待 5；P3 响应 3、周转 5、等待 3。
   * 累计 waiting 手算：P1 在 t=2,3,6,7,8 等待=5；P2 在 t=1,4,5,6,7 等待=5；P3 在 t=3,4,5 等待=3。
   */
  it('逐时间单位、逐进程把程序输出与手算表比对', () => {
    const result = simulate(caseA, rr)

    // ① 执行轨迹与队列
    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1', 'P2', 'P2', 'P1', 'P1', 'P3', 'P3', 'P2', 'P1',
    ])
    expect(result.snapshots.slice(0, 10).map(s => [s.running, s.readyQueue.join(',')]))
      .toEqual([
        ['P1', ''], ['P1', 'P2'], ['P2', 'P1'], ['P2', 'P1,P3'], ['P1', 'P3,P2'],
        ['P1', 'P3,P2'], ['P3', 'P2,P1'], ['P3', 'P2,P1'], ['P2', 'P1'], ['P1', ''],
      ])
    expect(result.snapshots.slice(0, 10).map(s => s.sliceUsed))
      .toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 0])

    // ② 完成 / 响应 / 周转 / 等待时间
    expect(metrics(result)).toEqual([
      { id: 'P1', firstStart: 0, completion: 10, response: 0, turnaround: 10, waiting: 5 },
      { id: 'P2', firstStart: 2, completion: 9, response: 1, turnaround: 8, waiting: 5 },
      { id: 'P3', firstStart: 6, completion: 8, response: 3, turnaround: 5, waiting: 3 },
    ])

    // ③ 累计 waiting 与 executed 必须与手算一致，且终止快照全部完成。
    const last = result.snapshots[10]
    expect(last.processes.map(p => [p.id, p.status, p.executed, p.remaining, p.waiting, p.completion]))
      .toEqual([
        ['P1', 'FINISHED', 5, 0, 5, 10],
        ['P2', 'FINISHED', 3, 0, 5, 9],
        ['P3', 'FINISHED', 2, 0, 3, 8],
      ])
    for (const row of metrics(result)) {
      expect(row.waiting).toBe(row.turnaround - caseA.processes.find(p => p.id === row.id)!.burst)
    }
  })
})

// ============================================================
// 4. Strategy.decide 契约：无副作用、纯函数、四条规则
// ============================================================

describe('RR · Strategy.decide 契约', () => {
  const base: SchedulingContext = {
    time: 2,
    processes: [readyProcess(process('P1', 0, 5)), readyProcess(process('P2', 1, 2))],
    readyQueue: ['P2'],
    running: 'P1',
    sliceUsed: 1,
    quantum: 2,
  }

  it('sliceUsed < quantum 时继续运行，不切换、不重置', () => {
    const context = Object.freeze({
      ...base,
      processes: Object.freeze(base.processes.map(p => Object.freeze(p))),
      readyQueue: Object.freeze(['P2']),
    })
    const decision = rr.decide(context)
    expect(decision.selected).toBe('P1')
    expect(decision.resetSlice).toBeUndefined()
    expect(decision.reason).toContain('时间片未耗尽')
    expect(decision.calculations.map(m => m.processId)).toEqual(['P1', 'P2'])
    expect(decision.calculations[0].expression).toContain('1 / quantum 2')
  })

  it('到期且队列非空选队首，理由说明旧运行者由引擎入队尾', () => {
    const decision = rr.decide({ ...base, sliceUsed: 2 })
    expect(decision.selected).toBe('P2')
    expect(decision.resetSlice).toBeUndefined()
    expect(decision.reason).toContain('时间片到期')
    expect(decision.reason).toContain('队尾')
    expect(decision.calculations.map(m => [m.name, m.value]))
      .toEqual([['时间片计数', 2], ['队列位置', 1]])
  })

  it('到期且队列为空选自身并设置 resetSlice = true', () => {
    const decision = rr.decide({ ...base, sliceUsed: 2, readyQueue: [] })
    expect(decision).toMatchObject({ selected: 'P1', resetSlice: true })
    expect(decision.reason).toContain('resetSlice = true')
    expect(decision.calculations.map(m => m.processId)).toEqual(['P1'])
  })

  it('running 为空时选队首；队列也为空时返回 null', () => {
    expect(rr.decide({ ...base, running: null, sliceUsed: 0 }).selected).toBe('P2')
    expect(rr.decide({ ...base, running: null, sliceUsed: 0, readyQueue: [] })).toMatchObject({
      selected: null, calculations: [],
    })
  })

  it('冻结上下文：重复调用结果相同，且不修改 processes / readyQueue', () => {
    const frozenProcesses = Object.freeze(base.processes.map(p => Object.freeze({ ...p, remaining: p.burst })))
    const frozenQueue = Object.freeze(['P2'] as const)
    const context: SchedulingContext = Object.freeze({
      ...base, processes: frozenProcesses, readyQueue: frozenQueue,
    })
    const first = rr.decide(context)
    const second = rr.decide(context)
    expect(second).toEqual(first)
    expect(context.readyQueue).toEqual(['P2'])
    expect(context.processes).toEqual(frozenProcesses)
    expect(context.processes[0].remaining).toBe(5)
    expect(context.sliceUsed).toBe(1)
    // 返回的 calculations 是新对象，UI 修改它不会污染策略或上下文。
    expect(first.calculations[0]).not.toBe(context.processes[0])
  })
})

// ============================================================
// 5. 快照不可变 / 确定性 / 引擎不变量
// ============================================================

describe('RR · 快照与确定性', () => {
  it('输入不被修改、结果可复现、快照互相独立且候选计算完整', () => {
    const snapshotOfInput = structuredClone(caseA)
    const result = simulate(caseA, rr)

    expect(caseA).toEqual(snapshotOfInput)
    expect(result.input).not.toBe(caseA)
    expect(simulate(caseA, rr)).toEqual(result)
    expect(result.snapshots[0].processes[0]).not.toBe(result.snapshots[1].processes[0])
    expect(result.snapshots[0].decision).not.toBe(result.snapshots[1].decision)

    for (const snapshot of result.snapshots) {
      const running = snapshot.processes.filter(p => p.status === 'RUNNING')
      expect(running.map(p => p.id)).toEqual(snapshot.running ? [snapshot.running] : [])
      if (running.length) expect(running[0].arrival).toBeLessThanOrEqual(snapshot.time)
      expect(new Set(snapshot.readyQueue)).toEqual(new Set(snapshot.processes
        .filter(p => p.status === 'READY').map(p => p.id)))
      for (const p of snapshot.processes) {
        expect(p.executed + p.remaining).toBe(p.burst)
        expect(p.waiting).toBeGreaterThanOrEqual(0)
      }
      for (const metric of snapshot.decision.calculations) {
        expect(metric.processId).not.toBe('')
        expect(metric.expression).not.toBe('')
        expect(Number.isFinite(metric.value)).toBe(true)
      }
      if (!snapshot.finished && snapshot.decision.selected !== null) {
        // 规范 §1：被选中者必有计算记录（候选来自调度前上下文，与调度后队列不同）。
        expect(snapshot.decision.calculations.some(m => m.processId === snapshot.decision.selected))
          .toBe(true)
      }
    }
  })
})
