import { describe, expect, it } from 'vitest'
import { fcfs } from '../src/algorithms/fcfs'
import { priority } from '../src/algorithms/priority'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import type { ProcessInput, ProcessState, SchedulingContext, SimulationInput } from '../src/core/types'
import { example } from '../src/experiments/cases'

function proc(id: string, arrival: number, burst: number, prio: number): ProcessInput {
  return { id, arrival, burst, priority: prio }
}

function readyState(input: ProcessInput): ProcessState {
  return {
    ...input,
    executed: 0,
    remaining: input.burst,
    waiting: 0,
    status: 'READY',
    firstStart: null,
    completion: null,
  }
}

const e05DelayInput: SimulationInput = {
  quantum: 2,
  processes: [
    proc('P1', 0, 5, 3),
    proc('P2', 1, 4, 1),
    proc('P3', 3, 3, 0),
    proc('P4', 6, 2, 1),
  ],
}

describe('Priority 抢占式调度（公共仿真引擎集成）', () => {
  it('与 example 案例的人工推演完全一致（连续两次抢占）', () => {
    const result = simulate(example, priority)
    const { snapshots, trace } = result

    expect(trace.map(tick => tick.processId)).toEqual([
      'P1', 'P2', 'P3', 'P2', 'P2', 'P1', 'P1', 'P1', 'P1', 'P1',
    ])
    expect(snapshots.map(snapshot => snapshot.time)).toEqual(
      Array.from({ length: 11 }, (_, time) => time),
    )

    // 关键时刻的运行者与就绪队列核对
    expect([0, 1, 2, 3, 5, 10].map(time => [
      snapshots[time].running,
      snapshots[time].readyQueue,
    ])).toEqual([
      ['P1', []],
      ['P2', ['P1']],
      ['P3', ['P1', 'P2']],
      ['P2', ['P1']],
      ['P1', []],
      [null, []],
    ])

    // t=1 (P2 抢占 P1) 与 t=2 (P3 抢占 P2) 发生 RUNNING -> READY
    expect(snapshots.flatMap(({ time, transitions }) => transitions
      .filter(({ from, to }) => from === 'RUNNING' && to === 'READY')
      .map(({ processId }) => [time, processId]))).toEqual([[1, 'P1'], [2, 'P2']])

    // 决策依据与代入表达式核对
    expect(snapshots[1].decision.reason).toContain('发生抢占')
    expect(snapshots[1].decision.calculations).toEqual([
      {
        processId: 'P1',
        name: '优先级',
        value: 2,
        expression: 'priority = 2（当前运行，数值越小优先级越高，到达 t=0）',
      },
      {
        processId: 'P2',
        name: '优先级',
        value: 1,
        expression: 'priority = 1（就绪，数值越小优先级越高，到达 t=1）',
      },
    ])

    expect(metrics(result)).toEqual([
      { id: 'P1', firstStart: 0, completion: 10, response: 0, turnaround: 10, waiting: 4 },
      { id: 'P2', firstStart: 1, completion: 5, response: 0, turnaround: 4, waiting: 1 },
      { id: 'P3', firstStart: 2, completion: 3, response: 0, turnaround: 1, waiting: 0 },
    ])
    expect(snapshots[10].finished).toBe(true)
    expect(snapshots[10].processes.map(({ status, executed, remaining, waiting }) => [
      status, executed, remaining, waiting,
    ])).toEqual([
      ['FINISHED', 6, 0, 4],
      ['FINISHED', 3, 0, 1],
      ['FINISHED', 1, 0, 0],
    ])
  })

  it('与 E05 低优先级等待风险案例的人工推演一致，且验证平均等待更低但最大等待更高', () => {
    const prioResult = simulate(e05DelayInput, priority)
    const fcfsResult = simulate(e05DelayInput, fcfs)

    expect(prioResult.trace.map(tick => tick.processId)).toEqual([
      'P1',
      'P2', 'P2',
      'P3', 'P3', 'P3',
      'P2', 'P2',
      'P4', 'P4',
      'P1', 'P1', 'P1', 'P1',
    ])

    // t=6 时 P3 完成且 P4 到达，P2 与 P4 同为 priority=1，按到达时间早选中 P2
    expect(prioResult.snapshots[6].running).toBe('P2')
    expect(prioResult.snapshots[6].decision.reason).toContain('到达时间')

    const prioMetrics = metrics(prioResult)
    expect(prioMetrics).toEqual([
      { id: 'P1', firstStart: 0, completion: 14, response: 0, turnaround: 14, waiting: 9 },
      { id: 'P2', firstStart: 1, completion: 8, response: 0, turnaround: 7, waiting: 3 },
      { id: 'P3', firstStart: 3, completion: 6, response: 0, turnaround: 3, waiting: 0 },
      { id: 'P4', firstStart: 8, completion: 10, response: 2, turnaround: 4, waiting: 2 },
    ])

    const fcfsMetrics = metrics(fcfsResult)
    const prioAvgWaiting = prioMetrics.reduce((sum, item) => sum + item.waiting, 0) / prioMetrics.length
    const prioMaxWaiting = Math.max(...prioMetrics.map(item => item.waiting))
    const fcfsAvgWaiting = fcfsMetrics.reduce((sum, item) => sum + item.waiting, 0) / fcfsMetrics.length
    const fcfsMaxWaiting = Math.max(...fcfsMetrics.map(item => item.waiting))

    expect(prioAvgWaiting).toBe(3.5)
    expect(prioMaxWaiting).toBe(9)
    expect(fcfsAvgWaiting).toBe(4)
    expect(fcfsMaxWaiting).toBe(6)
    expect(prioAvgWaiting).toBeLessThan(fcfsAvgWaiting)
    expect(prioMaxWaiting).toBeGreaterThan(fcfsMaxWaiting)
  })

  it('同优先级到达时不抢占当前运行进程', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 0, 4, 2), proc('P2', 1, 2, 2), proc('P3', 2, 1, 2)],
    }, priority)

    expect(result.trace.map(tick => tick.processId)).toEqual([
      'P1', 'P1', 'P1', 'P1', 'P2', 'P2', 'P3',
    ])
    expect(result.snapshots[1].running).toBe('P1')
    expect(result.snapshots[1].readyQueue).toEqual(['P2'])
    expect(result.snapshots[1].decision.reason).toContain('同优先级不抢占当前运行者')
    expect(result.snapshots.flatMap(snapshot => snapshot.transitions))
      .not.toContainEqual(expect.objectContaining({ from: 'RUNNING', to: 'READY' }))
  })

  it('低优先级到达时当前运行者继续执行', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 0, 3, 1), proc('P2', 1, 2, 3), proc('P3', 2, 1, 2)],
    }, priority)

    expect(result.trace.map(tick => tick.processId)).toEqual([
      'P1', 'P1', 'P1', 'P3', 'P2', 'P2',
    ])
    expect(result.snapshots[1].decision.reason).toContain('优先级更高')
    expect(result.snapshots[3].running).toBe('P3')
  })

  it('同时到达且优先级相同时按输入顺序打破平局（非字母序）', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('low', 0, 2, 3), proc('Z', 0, 1, 1), proc('A', 0, 1, 1)],
    }, priority)

    expect(result.trace.map(tick => tick.processId)).toEqual(['Z', 'A', 'low', 'low'])
    expect(result.snapshots[0].running).toBe('Z')
    expect(result.snapshots[0].readyQueue).toEqual(['low', 'A'])
    expect(result.snapshots[0].decision.reason).toContain('输入顺序')
  })

  it('就绪队列平局按到达时间优先，即使早到进程曾被抢占排到队尾', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 0, 3, 2), proc('P2', 1, 1, 1), proc('P3', 1, 2, 2)],
    }, priority)

    // t=1: P2 抢占 P1，队列中 P3 在前、被抢占回队的 P1 在后
    expect(result.snapshots[1].running).toBe('P2')
    expect(result.snapshots[1].readyQueue).toEqual(['P3', 'P1'])

    // t=2: P2 完成，P1 与 P3 同为 priority=2，按 arrival(0 < 1) 选中 P1
    expect(result.snapshots[2].running).toBe('P1')
    expect(result.snapshots[2].readyQueue).toEqual(['P3'])
    expect(result.trace.map(tick => tick.processId)).toEqual([
      'P1', 'P2', 'P1', 'P1', 'P3', 'P3',
    ])
  })

  it('多个更高优先级进程同刻到达时按输入顺序选中并抢占', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 0, 3, 5), proc('Z', 1, 1, 1), proc('A', 1, 1, 1)],
    }, priority)

    expect(result.snapshots[1].running).toBe('Z')
    expect(result.snapshots[1].decision.reason).toContain('发生抢占')
    expect(result.snapshots[1].decision.reason).toContain('输入顺序')
    expect(result.trace.map(tick => tick.processId)).toEqual([
      'P1', 'Z', 'A', 'P1', 'P1',
    ])
  })

  it('正确支持负数、零和正数优先级（数值越小优先级越高）', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 0, 2, 0), proc('P2', 1, 1, -3), proc('P3', 1, 1, 2)],
    }, priority)

    expect(result.trace.map(tick => tick.processId)).toEqual(['P1', 'P2', 'P1', 'P3'])
    expect(result.snapshots[1].running).toBe('P2')
    expect(result.snapshots[1].decision.calculations.find(m => m.processId === 'P2')?.value).toBe(-3)
  })

  it('正确处理初始空闲、中间空闲以及完成与新进程到达同刻', () => {
    const result = simulate({
      quantum: 2,
      processes: [proc('P1', 2, 1, 2), proc('P2', 5, 1, 1), proc('P3', 6, 1, 3)],
    }, priority)

    expect(result.trace.map(tick => tick.processId)).toEqual([
      null, null, 'P1', null, null, 'P2', 'P3',
    ])
    expect(result.snapshots[0]).toMatchObject({
      running: null,
      readyQueue: [],
      decision: { selected: null, calculations: [] },
      finished: false,
    })
    expect(result.snapshots[3].running).toBeNull()
    expect(result.snapshots[6].transitions.map(({ processId, to }) => [processId, to])).toEqual([
      ['P2', 'FINISHED'],
      ['P3', 'READY'],
      ['P3', 'RUNNING'],
    ])
  })

  it('不修改输入、快照相互独立且结果可重复', () => {
    const input = structuredClone(e05DelayInput)
    const first = simulate(input, priority)
    const second = simulate(input, priority)

    expect(input).toEqual(e05DelayInput)
    expect(first.input).not.toBe(input)
    expect(second).toEqual(first)
    expect(first.snapshots[0].processes[0]).not.toBe(first.snapshots[1].processes[0])
  })

  it('遵循公共引擎输入校验边界', () => {
    expect(() => simulate({
      quantum: 2,
      processes: [proc('P1', 0, 1, 1)],
    }, priority)).toThrow('进程数量应为 3–6')

    expect(() => simulate({
      quantum: 2,
      processes: [proc('P1', 0, 1, 1.5), proc('P2', 0, 1, 2), proc('P3', 0, 1, 3)],
    }, priority)).toThrow('到达、执行和优先级参数无效')
  })
})

describe('Priority 策略函数 decide 直接测试', () => {
  const idleContext: SchedulingContext = {
    time: 0,
    processes: [],
    readyQueue: [],
    running: null,
    sliceUsed: 0,
    quantum: 2,
  }

  it('空上下文返回空闲，单候选直接选中或继续运行', () => {
    expect(priority.decide(idleContext)).toMatchObject({
      selected: null,
      calculations: [],
    })

    const ready = readyState(proc('only', 0, 2, 1))
    const running = { ...ready, status: 'RUNNING' as const, firstStart: 0 }

    expect(priority.decide({
      ...idleContext,
      processes: [ready],
      readyQueue: ['only'],
    }).selected).toBe('only')

    expect(priority.decide({
      ...idleContext,
      processes: [running],
      running: 'only',
    })).toMatchObject({
      selected: 'only',
      calculations: [{ processId: 'only', name: '优先级', value: 1 }],
    })
  })

  it('在冻结上下文下保持无副作用并按输入顺序打破平局', () => {
    const first = Object.freeze(readyState(proc('Z', 0, 2, 1)))
    const second = Object.freeze(readyState(proc('A', 0, 2, 1)))
    const context = Object.freeze({
      ...idleContext,
      processes: Object.freeze([first, second]),
      readyQueue: Object.freeze(['A', 'Z']),
    })

    const decision = priority.decide(context)
    expect(decision.selected).toBe('Z')
    expect(context.readyQueue).toEqual(['A', 'Z'])
    expect(context.processes).toEqual([first, second])
  })
})
