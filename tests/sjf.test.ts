import { expect, it } from 'vitest'
import { fcfs } from '../src/algorithms/fcfs'
import { sjf } from '../src/algorithms/sjf'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import type { SimulationInput } from '../src/core/types'
import { example } from '../src/experiments/cases'
import { summarizeMetrics } from '../src/experiments/export'

function makeInput(rows: [id: string, arrival: number, burst: number][]): SimulationInput {
  return {
    quantum: 2,
    processes: rows.map(([id, arrival, burst]) => ({ id, arrival, burst, priority: 0 })),
  }
}

it('默认案例的运行轨迹、完成时刻和逐进程指标与手算一致', () => {
  const result = simulate(example, sjf)

  expect(result.trace.map(tick => tick.processId)).toEqual([
    'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P3', 'P2', 'P2', 'P2',
  ])
  const final = result.snapshots.at(-1)!
  expect(final).toMatchObject({ time: 10, finished: true, running: null })
  expect(final.processes.map(process => process.status))
    .toEqual(['FINISHED', 'FINISHED', 'FINISHED'])

  expect(metrics(result)).toEqual([
    { id: 'P1', firstStart: 0, completion: 6, response: 0, turnaround: 6, waiting: 0 },
    { id: 'P2', firstStart: 7, completion: 10, response: 6, turnaround: 9, waiting: 6 },
    { id: 'P3', firstStart: 6, completion: 7, response: 4, turnaround: 5, waiting: 4 },
  ])
})

it('后到的短作业参与候选计算，等当前进程完成后才运行', () => {
  const { snapshots } = simulate(example, sjf)

  expect(snapshots[0].decision.selected).toBe('P1')
  expect(snapshots[0].decision.calculations.map(metric => metric.processId)).toEqual(['P1'])
  const atTwo = snapshots[2]
  expect(atTwo.decision.selected).toBe('P1')
  expect(atTwo.decision.reason).toContain('非抢占')
  expect(atTwo.readyQueue).toEqual(['P2', 'P3'])
  expect(atTwo.decision.calculations.map(metric => [metric.processId, metric.value, metric.expression]))
    .toEqual([
      ['P2', 3, 'P2 的原始执行时长 burst = 3'],
      ['P3', 1, 'P3 的原始执行时长 burst = 1'],
    ])

  const atSix = snapshots[6]
  expect(atSix.decision.selected).toBe('P3')
  expect(atSix.decision.calculations.map(metric => [metric.processId, metric.value]))
    .toEqual([['P2', 3], ['P3', 1]])
  expect(atSix.readyQueue).toEqual(['P2'])
  expect(atSix.transitions.map(transition => [transition.processId, transition.from, transition.to]))
    .toEqual([['P1', 'RUNNING', 'FINISHED'], ['P3', 'READY', 'RUNNING']])
})

it('执行时长相同时先选更早到达的进程', () => {
  const input = makeInput([['P1', 0, 4], ['P2', 3, 2], ['P3', 1, 2]])
  const { decision } = simulate(input, sjf).snapshots[4]

  expect(decision.selected).toBe('P3')
  expect(decision.reason).toContain('最早到达时间为 1')
})

it('执行时长和到达时间都相同时按输入顺序', () => {
  const input = makeInput([['P9', 0, 2], ['P1', 0, 2], ['P2', 0, 2]])
  const result = simulate(input, sjf)

  expect(result.trace.map(tick => tick.processId)).toEqual(['P9', 'P9', 'P1', 'P1', 'P2', 'P2'])
  expect(result.snapshots[0].decision.reason).toContain('按输入顺序选择 P9')
})

it('开始前和两批进程到达之间都允许 CPU 空闲', () => {
  const input = makeInput([['P1', 2, 1], ['P2', 5, 3], ['P3', 5, 1]])
  const result = simulate(input, sjf)

  expect(result.trace.slice(0, 6).map(tick => tick.processId))
    .toEqual([null, null, 'P1', null, null, 'P3'])
  for (const time of [0, 3]) {
    expect(result.snapshots[time].decision).toEqual({
      selected: null,
      reason: '就绪队列为空，CPU 空闲',
      calculations: [],
    })
  }
})

it('完成和到达在同一时刻时，新到的进程参与本轮选择', () => {
  const input = makeInput([['P1', 0, 4], ['P2', 4, 1], ['P3', 1, 2]])
  const atFour = simulate(input, sjf).snapshots[4]

  expect(atFour.running).toBe('P2')
  expect(atFour.transitions.map(transition => [transition.processId, transition.from, transition.to]))
    .toEqual([
      ['P1', 'RUNNING', 'FINISHED'],
      ['P2', 'NEW', 'READY'],
      ['P2', 'READY', 'RUNNING'],
    ])
})

it('公共汇总与手算一致，平均等待下降时长作业仍可能等得更久', () => {
  const defaultResult = simulate(example, sjf)
  const summary = summarizeMetrics(metrics(defaultResult), defaultResult.trace)
  expect(summary.avgResponse).toBeCloseTo(10 / 3)
  expect(summary.avgTurnaround).toBeCloseTo(20 / 3)
  expect(summary.avgWaiting).toBeCloseTo(10 / 3)
  expect(summary.maxWaiting).toBe(6)

  const input = makeInput([['P1', 0, 6], ['P2', 0, 3], ['P3', 0, 1]])
  const fcfsResult = simulate(input, fcfs)
  const sjfResult = simulate(input, sjf)
  const fcfsRows = metrics(fcfsResult)
  const sjfRows = metrics(sjfResult)

  expect(fcfsRows.map(row => row.waiting)).toEqual([0, 6, 9])
  expect(sjfRows.map(row => row.waiting)).toEqual([4, 1, 0])
  expect(summarizeMetrics(fcfsRows, fcfsResult.trace).avgWaiting).toBe(5)
  expect(summarizeMetrics(sjfRows, sjfResult.trace).avgWaiting).toBeCloseTo(5 / 3)
})
