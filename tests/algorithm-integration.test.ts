
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import { algorithmIds, strategies } from '../src/algorithms/registry'
import type { SimulationInput } from '../src/core/types'

// 统一测试输入：包含错时到达、同时到达、长短作业。
const input: SimulationInput = {
  quantum: 2,
  processes: [
    { id: 'P1', arrival: 0, burst: 4, priority: 2 },
    { id: 'P2', arrival: 1, burst: 2, priority: 1 },
    { id: 'P3', arrival: 4, burst: 1, priority: 3 },
    { id: 'P4', arrival: 4, burst: 3, priority: 2 }
  ]
}

// 动态获取所有已经正式注册的算法。
// 后续成员注册新算法后，会自动加入本测试。
const registered = algorithmIds.flatMap(id => {
  const strategy = strategies[id]
  return strategy ? [{ id, strategy }] : []
})

describe('六种调度算法统一集成验收', () => {

  it('至少存在一个正式注册的调度算法', () => {
    expect(registered.length).toBeGreaterThan(0)
  })

  it('注册表中的算法 ID 必须与策略 ID 一致', () => {
    for (const { id, strategy } of registered) {
      expect(strategy.id).toBe(id)
    }
  })

  for (const { id, strategy } of registered) {

    describe(`${id} 统一引擎兼容性`, () => {

      it('应能通过公共引擎完成全部进程', () => {
        const result = simulate(
          structuredClone(input),
          strategy
        )

        const final = result.snapshots.at(-1)!

        expect(result.algorithm).toBe(id)
        expect(final.finished).toBe(true)

        expect(
          final.processes.every(p => p.status === 'FINISHED')
        ).toBe(true)

        expect(
          final.processes.every(p => p.remaining === 0)
        ).toBe(true)
      })

      it('应保持单 CPU 和进程状态一致', () => {
        const result = simulate(
          structuredClone(input),
          strategy
        )

        for (const snapshot of result.snapshots) {

          // 同一时刻最多一个进程处于 RUNNING
          const running = snapshot.processes
            .filter(p => p.status === 'RUNNING')
            .map(p => p.id)

          expect(running).toEqual(
            snapshot.running ? [snapshot.running] : []
          )

          // READY 状态必须与就绪队列一致
          const ready = snapshot.processes
            .filter(p => p.status === 'READY')
            .map(p => p.id)
            .sort()

          expect([...snapshot.readyQueue].sort())
            .toEqual(ready)

          // 就绪队列不允许重复进程
          expect(new Set(snapshot.readyQueue).size)
            .toBe(snapshot.readyQueue.length)

          // 执行时间与剩余时间必须守恒
          for (const p of snapshot.processes) {
            expect(p.executed + p.remaining)
              .toBe(p.burst)

            expect(p.waiting).toBeGreaterThanOrEqual(0)
          }
        }
      })

      it('最终性能指标应与进程状态一致', () => {
        const result = simulate(
          structuredClone(input),
          strategy
        )

        const final = result.snapshots.at(-1)!
        const calculated = metrics(result)

        expect(calculated).toHaveLength(input.processes.length)

        for (const item of calculated) {
          const original = input.processes.find(
            p => p.id === item.id
          )!

          const process = final.processes.find(
            p => p.id === item.id
          )!

          expect(item.firstStart)
            .toBeGreaterThanOrEqual(original.arrival)

          expect(item.response)
            .toBe(item.firstStart - original.arrival)

          expect(item.turnaround)
            .toBe(item.completion - original.arrival)

          expect(item.waiting)
            .toBe(item.turnaround - original.burst)

          expect(process.waiting).toBe(item.waiting)
          expect(process.completion).toBe(item.completion)
        }
      })

      it('相同输入应产生可重复的仿真结果', () => {
        const first = simulate(
          structuredClone(input),
          strategy
        )

        const second = simulate(
          structuredClone(input),
          strategy
        )

        expect(second.trace).toEqual(first.trace)
        expect(second.snapshots).toEqual(first.snapshots)
      })

      it('甘特图时间轨迹应与仿真快照一致', () => {
        const result = simulate(
          structuredClone(input),
          strategy
        )

        expect(result.snapshots.length)
          .toBe(result.trace.length + 1)

        for (let i = 0; i < result.trace.length; i++) {
          const tick = result.trace[i]
          const snapshot = result.snapshots[i]

          expect(tick.start).toBe(i)
          expect(tick.end).toBe(i + 1)
          expect(snapshot.running).toBe(tick.processId)
        }

        const busyTime = result.trace
          .filter(t => t.processId !== null)
          .length

        const totalBurst = input.processes
          .reduce((sum, p) => sum + p.burst, 0)

        expect(busyTime).toBe(totalBurst)
      })
    })
  }
})
