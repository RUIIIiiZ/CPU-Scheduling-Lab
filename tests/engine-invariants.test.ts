
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { metrics } from '../src/core/metrics'
import type { Status } from '../src/core/types'

const input = {
  quantum: 2,
  processes: [
    { id: 'P1', arrival: 0, burst: 3, priority: 2 },
    { id: 'P2', arrival: 2, burst: 2, priority: 1 },
    { id: 'P3', arrival: 6, burst: 1, priority: 3 }
  ]
}

describe('仿真引擎不变量测试', () => {
  const result = simulate(input, fcfs)

  it('每个快照最多只能有一个运行进程', () => {
    for (const snapshot of result.snapshots) {
      const running = snapshot.processes
        .filter(p => p.status === 'RUNNING')
        .map(p => p.id)

      expect(running).toEqual(
        snapshot.running ? [snapshot.running] : []
      )
    }
  })

  it('就绪队列必须与 READY 状态一致', () => {
    for (const snapshot of result.snapshots) {
      const expected = snapshot.processes
        .filter(p => p.status === 'READY')
        .map(p => p.id)
        .sort()

      expect([...snapshot.readyQueue].sort())
        .toEqual(expected)

      expect(new Set(snapshot.readyQueue).size)
        .toBe(snapshot.readyQueue.length)
    }
  })

  it('状态转换必须连续且合法', () => {
    const states = new Map<string, Status>(
      input.processes.map(p => [p.id, 'NEW'])
    )

    for (const snapshot of result.snapshots) {
      for (const transition of snapshot.transitions) {
        expect(states.get(transition.processId))
          .toBe(transition.from)

        states.set(transition.processId, transition.to)
      }

      for (const process of snapshot.processes) {
        expect(states.get(process.id))
          .toBe(process.status)
      }
    }
  })

  it('执行时间、剩余时间与等待时间必须一致', () => {
    for (const snapshot of result.snapshots) {
      for (const p of snapshot.processes) {
        expect(p.executed + p.remaining).toBe(p.burst)
        expect(p.waiting).toBeGreaterThanOrEqual(0)
      }
    }

    const final = result.snapshots.at(-1)!

    expect(final.finished).toBe(true)

    const calculated = metrics(result)

    for (const p of final.processes) {
      const m = calculated.find(x => x.id === p.id)!

      expect(p.waiting).toBe(m.waiting)
      expect(p.executed).toBe(p.burst)
      expect(p.remaining).toBe(0)
    }
  })

  it('甘特图时间轨迹必须与快照一致', () => {
    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1', 'P1', 'P2', 'P2', null, 'P3'
    ])

    for (let i = 0; i < result.trace.length; i++) {
      const tick = result.trace[i]

      expect(tick.end - tick.start).toBe(1)
      expect(tick.start).toBe(i)
      expect(result.snapshots[i].running)
        .toBe(tick.processId)
    }

    const busyTime = result.trace
      .filter(t => t.processId !== null).length

    const totalBurst = input.processes
      .reduce((sum, p) => sum + p.burst, 0)

    expect(busyTime).toBe(totalBurst)
  })
})
