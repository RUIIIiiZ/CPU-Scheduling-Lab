
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { metrics } from '../src/core/metrics'

const workload = {
  quantum: 2,
  processes: [
    { id: 'P1', arrival: 0, burst: 8, priority: 2 },
    { id: 'P2', arrival: 1, burst: 2, priority: 1 },
    { id: 'P3', arrival: 2, burst: 4, priority: 3 },
    { id: 'P4', arrival: 5, burst: 1, priority: 2 }
  ]
}

describe('FCFS 长短作业混合负载', () => {
  const result = simulate(workload, fcfs)

  it('应严格按照先来先服务顺序执行', () => {
    expect(result.trace.map(t => t.processId)).toEqual([
      ...Array(8).fill('P1'),
      ...Array(2).fill('P2'),
      ...Array(4).fill('P3'),
      'P4'
    ])
  })

  it('不得因短作业到达而抢占当前进程', () => {
    for (let time = 0; time < 8; time++) {
      expect(result.snapshots[time].running).toBe('P1')
    }

    expect(result.snapshots[8].running).toBe('P2')
  })

  it('性能指标必须与人工计算一致', () => {
    expect(metrics(result)).toEqual([
      {
        id: 'P1',
        firstStart: 0,
        completion: 8,
        response: 0,
        turnaround: 8,
        waiting: 0
      },
      {
        id: 'P2',
        firstStart: 8,
        completion: 10,
        response: 7,
        turnaround: 9,
        waiting: 7
      },
      {
        id: 'P3',
        firstStart: 10,
        completion: 14,
        response: 8,
        turnaround: 12,
        waiting: 8
      },
      {
        id: 'P4',
        firstStart: 14,
        completion: 15,
        response: 9,
        turnaround: 10,
        waiting: 9
      }
    ])
  })

  it('应正确记录队列和实时调度依据', () => {
    const snapshot = result.snapshots.find(
      s => s.time === 8
    )!

    expect(snapshot.running).toBe('P2')
    expect(snapshot.readyQueue).toEqual(['P3', 'P4'])

    expect(snapshot.decision.calculations.map(c => [
      c.processId,
      c.value,
      c.expression
    ])).toEqual([
      ['P2', 1, '入队顺序 1'],
      ['P3', 2, '入队顺序 2'],
      ['P4', 3, '入队顺序 3']
    ])
  })

  it('最终应在时间15完成全部进程', () => {
    const final = result.snapshots.at(-1)!

    expect(final.time).toBe(15)
    expect(final.finished).toBe(true)
    expect(final.processes.every(
      p => p.status === 'FINISHED'
    )).toBe(true)
  })
})
