
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { metrics } from '../src/core/metrics'
import { example } from '../src/experiments/cases'

describe('性能指标计算验证', () => {
  const result = simulate(example, fcfs)

  it('响应时间、周转时间和等待时间应与人工计算一致', () => {
    expect(metrics(result)).toEqual([
      {
        id: 'P1',
        firstStart: 0,
        completion: 6,
        response: 0,
        turnaround: 6,
        waiting: 0
      },
      {
        id: 'P2',
        firstStart: 6,
        completion: 9,
        response: 5,
        turnaround: 8,
        waiting: 5
      },
      {
        id: 'P3',
        firstStart: 9,
        completion: 10,
        response: 7,
        turnaround: 8,
        waiting: 7
      }
    ])
  })

  it('等待时间应等于周转时间减去执行时间', () => {
    const calculated = metrics(result)

    for (const item of calculated) {
      const process = result.input.processes
        .find(p => p.id === item.id)!

      expect(item.waiting).toBe(
        item.turnaround - process.burst
      )
    }
  })

  it('不允许对未完成的仿真计算最终指标', () => {
    const incomplete = {
      ...result,
      snapshots: result.snapshots.slice(0, -1)
    }

    expect(() => metrics(incomplete))
      .toThrow('仿真未完成')
  })
})
