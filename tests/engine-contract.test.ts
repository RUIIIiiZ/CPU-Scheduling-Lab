
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import type {
  ProcessState,
  SimulationInput,
  Strategy
} from '../src/core/types'

const input: SimulationInput = {
  quantum: 2,
  processes: [
    { id: 'P1', arrival: 0, burst: 3, priority: 1 },
    { id: 'P2', arrival: 0, burst: 1, priority: 2 },
    { id: 'P3', arrival: 2, burst: 1, priority: 3 }
  ]
}

describe('公共仿真引擎：策略接口可靠性', () => {

  it('不允许策略选择不存在或不在就绪队列中的进程', () => {
    const invalidStrategy: Strategy = {
      id: 'FCFS',

      decide: () => ({
        selected: 'P_UNKNOWN',
        reason: '错误地选择不存在的进程',
        calculations: []
      })
    }

    expect(() => simulate(input, invalidStrategy))
      .toThrow('策略选中了非就绪进程')
  })

  it('策略修改上下文副本不得影响引擎内部状态', () => {
    const mutatingStrategy: Strategy = {
      id: 'FCFS',

      decide(ctx) {
        // 先确定本次合法的调度选择
        const selected =
          ctx.running ?? ctx.readyQueue[0] ?? null

        // 故意尝试修改只读上下文
        // 用于验证引擎是否提供独立副本
        const mutableProcesses =
          ctx.processes as ProcessState[]

        if (mutableProcesses[0]) {
          mutableProcesses[0].remaining = 999
        }

        const mutableReadyQueue =
          ctx.readyQueue as string[]

        mutableReadyQueue.push('P_GHOST')

        return {
          selected,
          reason: '测试上下文隔离',
          calculations: []
        }
      }
    }

    const result = simulate(input, mutatingStrategy)

    // 第一个快照应保留正确的初始剩余时间
    expect(
      result.snapshots[0].processes
        .find(p => p.id === 'P1')?.remaining
    ).toBe(3)

    // 第二个快照应反映真实执行后的剩余时间
    expect(
      result.snapshots[1].processes
        .find(p => p.id === 'P1')?.remaining
    ).toBe(2)

    // 不允许策略伪造进程进入内部就绪队列
    expect(result.snapshots[0].readyQueue)
      .toEqual(['P2'])

    expect(
      result.snapshots.every(
        s => !s.readyQueue.includes('P_GHOST')
      )
    ).toBe(true)

    // 验证实际调度轨迹没有受到上下文修改影响
    expect(result.trace.map(t => t.processId))
      .toEqual(['P1', 'P1', 'P1', 'P2', 'P3'])
  })
})
