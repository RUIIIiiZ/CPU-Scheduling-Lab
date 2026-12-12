
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { example } from '../src/experiments/cases'

describe('仿真快照独立性', () => {
  const result = simulate(example, fcfs)

  it('不同时间点的快照应使用独立对象', () => {
    const first = result.snapshots[0]
    const second = result.snapshots[1]

    expect(first).not.toBe(second)
    expect(first.processes).not.toBe(second.processes)
    expect(first.readyQueue).not.toBe(second.readyQueue)

    expect(first.processes[0])
      .not.toBe(second.processes[0])

    expect(first.transitions)
      .not.toBe(second.transitions)

    expect(first.events).not.toBe(second.events)
  })

  it('修改早期快照不能污染后续快照', () => {
    const first = result.snapshots[0]
    const second = result.snapshots[1]

    const firstP1 = first.processes.find(
      p => p.id === 'P1'
    )!

    const secondP1 = second.processes.find(
      p => p.id === 'P1'
    )!

    expect(firstP1.remaining).toBe(6)
    expect(secondP1.remaining).toBe(5)

    firstP1.remaining = 999
    first.readyQueue.push('P_GHOST')

    expect(secondP1.remaining).toBe(5)
    expect(second.readyQueue).not.toContain('P_GHOST')
  })

  it('修改结果输入副本不能污染仿真快照', () => {
    result.input.processes[0].burst = 999

    expect(
      result.snapshots[0].processes
        .find(p => p.id === 'P1')?.burst
    ).toBe(6)
  })

  it('修改甘特图轨迹不能污染快照', () => {
    result.trace[0].processId = null

    expect(result.snapshots[0].running).toBe('P1')
  })
})
