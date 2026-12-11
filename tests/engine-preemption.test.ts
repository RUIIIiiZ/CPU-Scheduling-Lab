
import { describe, it, expect } from 'vitest'
import { simulate } from '../src/core/engine'
import type { Strategy } from '../src/core/types'

// ==========================================
// 测试专用 SRTF 策略
// 仅用于验证公共仿真引擎的抢占机制
// ==========================================

const srtfTestStrategy: Strategy = {
  id: 'SRTF',

  decide(ctx) {
    const byId = new Map(
      ctx.processes.map((p, index) => [
        p.id,
        { process: p, index }
      ] as const)
    )

    const candidates = [
      ...(ctx.running ? [ctx.running] : []),
      ...ctx.readyQueue
    ]

    candidates.sort((a, b) => {
      const pa = byId.get(a)!.process
      const pb = byId.get(b)!.process

      const remainingDiff = pa.remaining - pb.remaining

      if (remainingDiff !== 0) return remainingDiff

      // 剩余时间相同时，当前进程继续运行
      if (a === ctx.running) return -1
      if (b === ctx.running) return 1

      return (
        pa.arrival - pb.arrival ||
        byId.get(a)!.index - byId.get(b)!.index
      )
    })

    const selected = candidates[0] ?? null

    return {
      selected,
      reason: '选择剩余执行时间最短的进程',
      calculations: candidates.map(id => ({
        processId: id,
        name: '剩余执行时间',
        value: byId.get(id)!.process.remaining,
        expression: `剩余时间 = ${byId.get(id)!.process.remaining}`
      }))
    }
  }
}

// ==========================================
// 测试专用 RR 策略
// 仅用于验证公共仿真引擎的时间片机制
// ==========================================

const rrTestStrategy: Strategy = {
  id: 'RR',

  decide(ctx) {
    let selected: string | null
    let resetSlice = false

    if (ctx.running && ctx.sliceUsed < ctx.quantum) {
      selected = ctx.running
    } else if (ctx.readyQueue.length > 0) {
      selected = ctx.readyQueue[0]
    } else if (ctx.running) {
      // 没有其他就绪进程时，不进行无意义切换
      selected = ctx.running
      resetSlice = true
    } else {
      selected = null
    }

    return {
      selected,
      resetSlice,
      reason: '根据时间片和就绪队列顺序调度',
      calculations: ctx.readyQueue.map((id, index) => ({
        processId: id,
        name: '队列位置',
        value: index + 1,
        expression: `队列位置 = ${index + 1}`
      }))
    }
  }
}

// ==========================================
// 公共引擎：抢占与时间片机制测试
// ==========================================

describe('公共引擎：抢占与时间片机制', () => {

  // ----------------------------------------
  // 测试1：SRTF 抢占
  // ----------------------------------------

  it('SRTF 应允许更短作业抢占当前进程', () => {
    const result = simulate({
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 8, priority: 1 },
        { id: 'P2', arrival: 2, burst: 2, priority: 2 },
        { id: 'P3', arrival: 10, burst: 1, priority: 3 }
      ]
    }, srtfTestStrategy)

    // P1 运行2单位后被P2抢占
    // P2完成后P1继续运行，最后P3执行
    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1',
      'P2', 'P2',
      ...Array(6).fill('P1'),
      'P3'
    ])

    const snapshot = result.snapshots[2]

    expect(snapshot.running).toBe('P2')
    expect(snapshot.readyQueue).toEqual(['P1'])

    expect(snapshot.transitions.map(t => [
      t.processId,
      t.from,
      t.to
    ])).toEqual([
      ['P2', 'NEW', 'READY'],
      ['P1', 'RUNNING', 'READY'],
      ['P2', 'READY', 'RUNNING']
    ])
  })

  // ----------------------------------------
  // 测试2：SRTF 剩余时间相同
  // ----------------------------------------

  it('SRTF 剩余时间相同时应保持当前进程', () => {
    const result = simulate({
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 3, priority: 1 },
        { id: 'P2', arrival: 1, burst: 2, priority: 2 },
        { id: 'P3', arrival: 5, burst: 1, priority: 3 }
      ]
    }, srtfTestStrategy)

    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1', 'P1',
      'P2', 'P2',
      'P3'
    ])

    // t=1 时，P1剩余2，P2执行时间2
    // 两者相同，P1继续运行
    expect(result.snapshots[1].running).toBe('P1')

    expect(result.snapshots[1].transitions).toEqual([
      {
        processId: 'P2',
        from: 'NEW',
        to: 'READY',
        reason: '到达'
      }
    ])
  })

  // ----------------------------------------
  // 测试3：RR 时间片耗尽
  // ----------------------------------------

  it('RR 时间片耗尽时应将旧进程放到队列末尾', () => {
    const result = simulate({
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 5, priority: 1 },
        { id: 'P2', arrival: 1, burst: 2, priority: 2 },
        { id: 'P3', arrival: 2, burst: 1, priority: 3 }
      ]
    }, rrTestStrategy)

    expect(result.trace.map(t => t.processId)).toEqual([
      'P1', 'P1',
      'P2', 'P2',
      'P3',
      'P1', 'P1', 'P1'
    ])

    const snapshot = result.snapshots[2]

    expect(snapshot.running).toBe('P2')
    expect(snapshot.readyQueue).toEqual(['P3', 'P1'])

    expect(snapshot.transitions.map(t => [
      t.processId,
      t.from,
      t.to
    ])).toEqual([
      ['P3', 'NEW', 'READY'],
      ['P1', 'RUNNING', 'READY'],
      ['P2', 'READY', 'RUNNING']
    ])
  })

  // ----------------------------------------
  // 测试4：RR 无其他就绪进程
  // ----------------------------------------

  it('RR 只有当前进程时应重置时间片而不切换', () => {
    const result = simulate({
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 5, priority: 1 },
        { id: 'P2', arrival: 5, burst: 1, priority: 2 },
        { id: 'P3', arrival: 6, burst: 1, priority: 3 }
      ]
    }, rrTestStrategy)

    const snapshot = result.snapshots[2]

    expect(snapshot.running).toBe('P1')
    expect(snapshot.readyQueue).toEqual([])

    expect(snapshot.sliceUsed).toBe(0)
    expect(snapshot.remainingQuantum).toBe(2)

    expect(snapshot.transitions).toEqual([])

    expect(snapshot.events).toContain(
      '时间片重新计时（继续运行同一进程）'
    )

    expect(result.trace.map(t => t.processId)).toEqual([
      ...Array(5).fill('P1'),
      'P2',
      'P3'
    ])
  })
})
