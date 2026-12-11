
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { metrics } from '../src/core/metrics'
import { example } from '../src/experiments/cases'
import type { SimulationInput, Strategy } from '../src/core/types'

describe('公共仿真引擎', () => {
  it('应正确处理进程完成与新进程同时到达', () => {
    const input: SimulationInput = {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 1, priority: 1 },
        { id: 'P2', arrival: 1, burst: 1, priority: 2 },
        { id: 'P3', arrival: 1, burst: 2, priority: 3 }
      ]
    }

    const result = simulate(input, fcfs)
    const snapshot = result.snapshots.find(s => s.time === 1)!

    expect(snapshot.processes.find(p => p.id === 'P1')?.status)
      .toBe('FINISHED')

    expect(snapshot.running).toBe('P2')
    expect(snapshot.readyQueue).toEqual(['P3'])

    expect(snapshot.transitions.map(t => [
      t.processId, t.from, t.to
    ])).toEqual([
      ['P1', 'RUNNING', 'FINISHED'],
      ['P2', 'NEW', 'READY'],
      ['P3', 'NEW', 'READY'],
      ['P2', 'READY', 'RUNNING']
    ])
  })

  it('时间轨迹必须连续且长度正确', () => {
    const result = simulate(example, fcfs)

    expect(
      result.trace.every((tick, index) =>
        tick.start === index &&
        tick.end === index + 1
      )
    ).toBe(true)

    expect(result.trace.at(-1)?.end)
      .toBe(result.snapshots.at(-1)?.time)
  })

  it('最终状态与性能指标必须一致', () => {
    const result = simulate(example, fcfs)
    const finalSnapshot = result.snapshots.at(-1)!

    expect(finalSnapshot.finished).toBe(true)

    const calculated = metrics(result)

    for (const process of finalSnapshot.processes) {
      const m = calculated.find(item => item.id === process.id)!

      expect(process.status).toBe('FINISHED')
      expect(process.remaining).toBe(0)
      expect(process.executed).toBe(process.burst)
      expect(process.waiting).toBe(m.waiting)
      expect(m.turnaround).toBe(
        m.completion - process.arrival
      )
    }
  })

  it('不允许调度器在存在就绪进程时错误返回空闲', () => {
    const input: SimulationInput = {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 1, priority: 1 },
        { id: 'P2', arrival: 0, burst: 2, priority: 2 },
        { id: 'P3', arrival: 0, burst: 3, priority: 3 }
      ]
    }

    const invalidStrategy: Strategy = {
      id: 'FCFS',
      decide: () => ({
        selected: null,
        reason: '错误的空闲决策',
        calculations: []
      })
    }

    expect(() => simulate(input, invalidStrategy))
      .toThrow('存在可运行进程时不能空闲')
  })
})
