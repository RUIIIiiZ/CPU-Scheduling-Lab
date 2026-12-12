
import { describe, it, expect } from 'vitest'
import { validate } from '../src/core/validator'
import type { SimulationInput } from '../src/core/types'

function createInput(): SimulationInput {
  return {
    quantum: 2,
    processes: [
      { id: 'P1', arrival: 0, burst: 3, priority: 1 },
      { id: 'P2', arrival: 1, burst: 2, priority: 2 },
      { id: 'P3', arrival: 2, burst: 1, priority: 3 }
    ]
  }
}

describe('输入参数边界验证', () => {
  it('应接受合法输入', () => {
    expect(() => validate(createInput())).not.toThrow()
  })

  it('进程数量不能少于3个', () => {
    const input = createInput()
    input.processes = input.processes.slice(0, 2)

    expect(() => validate(input))
      .toThrow('进程数量应为 3–6')
  })

  it('进程数量不能超过6个', () => {
    const input = createInput()

    input.processes.push(
      { id: 'P4', arrival: 3, burst: 1, priority: 1 },
      { id: 'P5', arrival: 4, burst: 1, priority: 1 },
      { id: 'P6', arrival: 5, burst: 1, priority: 1 },
      { id: 'P7', arrival: 6, burst: 1, priority: 1 }
    )

    expect(() => validate(input))
      .toThrow('进程数量应为 3–6')
  })

  it.each([0, -1, 1.5, NaN, Infinity])(
    '应拒绝非法时间片：%s',
    quantum => {
      const input = createInput()
      input.quantum = quantum

      expect(() => validate(input))
        .toThrow('时间片必须为正整数')
    }
  )

  it('应拒绝空白进程编号', () => {
    const input = createInput()
    input.processes[0].id = '   '

    expect(() => validate(input))
      .toThrow('进程编号不能为空或重复')
  })

  it('应拒绝重复进程编号', () => {
    const input = createInput()
    input.processes[1].id = 'P1'

    expect(() => validate(input))
      .toThrow('进程编号不能为空或重复')
  })

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    '应拒绝非法到达时间：%s',
    arrival => {
      const input = createInput()
      input.processes[0].arrival = arrival

      expect(() => validate(input))
        .toThrow('到达、执行和优先级参数无效')
    }
  )

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    '应拒绝非法执行时间：%s',
    burst => {
      const input = createInput()
      input.processes[0].burst = burst

      expect(() => validate(input))
        .toThrow('到达、执行和优先级参数无效')
    }
  )

  it.each([1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    '应拒绝非法优先级：%s',
    priority => {
      const input = createInput()
      input.processes[0].priority = priority

      expect(() => validate(input))
        .toThrow('到达、执行和优先级参数无效')
    }
  )

  it('应拒绝超过2000时间单位的仿真', () => {
    const input = createInput()
    input.processes[2].arrival = 1995

    expect(() => validate(input))
      .toThrow('演示时长上限为 2000 个时间单位')
  })

  it('应允许恰好达到2000时间单位的仿真', () => {
    const input = createInput()
    input.processes[2].arrival = 1994

    expect(() => validate(input)).not.toThrow()
  })
})
