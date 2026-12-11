import { describe, expect, it } from 'vitest'
import { srtf } from '../src/algorithms/srtf'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import type { ProcessInput, ProcessState, SchedulingContext, SimulationInput } from '../src/core/types'

function process(id: string, arrival: number, burst: number): ProcessInput {
  return { id, arrival, burst, priority: 0 }
}

function readyProcess(input: ProcessInput): ProcessState {
  return {
    ...input,
    executed: 0,
    remaining: input.burst,
    waiting: 0,
    status: 'READY',
    firstStart: null,
    completion: null,
  }
}

const preemptionInput: SimulationInput = {
  quantum: 2,
  processes: [process('P1', 0, 8), process('P2', 1, 4), process('P3', 2, 1)],
}

describe('SRTF with the shared simulation engine', () => {
  it('matches the hand calculation for two strict preemptions', () => {
    const result = simulate(preemptionInput, srtf)
    const { snapshots, trace } = result

    expect(trace.map(tick => tick.processId)).toEqual([
      'P1', 'P2', 'P3', 'P2', 'P2', 'P2', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1', 'P1',
    ])
    expect(snapshots.map(snapshot => snapshot.time)).toEqual(
      Array.from({ length: 14 }, (_, time) => time),
    )
    expect([0, 1, 2, 3, 6, 13].map(time => [
      snapshots[time].running, snapshots[time].readyQueue,
    ])).toEqual([
      ['P1', []],
      ['P2', ['P1']],
      ['P3', ['P1', 'P2']],
      ['P2', ['P1']],
      ['P1', []],
      [null, []],
    ])
    expect(snapshots.flatMap(({ time, transitions }) => transitions
      .filter(({ from, to }) => from === 'RUNNING' && to === 'READY')
      .map(({ processId }) => [time, processId]))).toEqual([[1, 'P1'], [2, 'P2']])
    expect(snapshots[1].decision.reason).toContain('少于 P1 的剩余时间 7，发生抢占')
    expect(snapshots[1].decision.calculations).toEqual([
      { processId: 'P1', name: '剩余时间', value: 7, expression: '8 − 1 = 7' },
      { processId: 'P2', name: '剩余时间', value: 4, expression: '4 − 0 = 4' },
    ])
    expect(metrics(result)).toEqual([
      { id: 'P1', firstStart: 0, completion: 13, response: 0, turnaround: 13, waiting: 5 },
      { id: 'P2', firstStart: 1, completion: 6, response: 0, turnaround: 5, waiting: 1 },
      { id: 'P3', firstStart: 2, completion: 3, response: 0, turnaround: 1, waiting: 0 },
    ])
    expect(snapshots[13].finished).toBe(true)
    expect(snapshots[13].processes.map(({ status, executed, remaining, waiting }) => (
      [status, executed, remaining, waiting]
    ))).toEqual([
      ['FINISHED', 8, 0, 5],
      ['FINISHED', 4, 0, 1],
      ['FINISHED', 1, 0, 0],
    ])
  })

  it('keeps running when a longer job arrives, even if its burst was originally shorter', () => {
    const result = simulate({
      quantum: 2,
      processes: [process('P1', 0, 5), process('P2', 2, 4), process('P3', 3, 3)],
    }, srtf)

    expect(result.trace.slice(0, 5).map(tick => tick.processId)).toEqual(Array(5).fill('P1'))
    expect(result.snapshots[2].decision.calculations.map(metric => metric.value)).toEqual([3, 4])
    expect(result.snapshots[2].readyQueue).toEqual(['P2'])
    expect(result.snapshots[3].readyQueue).toEqual(['P2', 'P3'])
    expect(result.snapshots[5].running).toBe('P3')
    expect(result.snapshots.flatMap(snapshot => snapshot.transitions))
      .not.toContainEqual(expect.objectContaining({ from: 'RUNNING', to: 'READY' }))
  })

  it('prefers the running job when a ready job has the same minimum remaining time', () => {
    const result = simulate({
      quantum: 2,
      processes: [process('P1', 0, 4), process('P2', 1, 3), process('P3', 2, 4)],
    }, srtf)

    const tied = result.snapshots[1]
    expect(tied.running).toBe('P1')
    expect(tied.readyQueue).toEqual(['P2'])
    expect(tied.decision.reason).toContain('同为 3')
    expect(tied.transitions).toEqual([
      { processId: 'P2', from: 'NEW', to: 'READY', reason: '到达' },
    ])
  })

  it('selects the shortest of simultaneous arrivals and uses input order for equal jobs', () => {
    const result = simulate({
      quantum: 2,
      processes: [process('long', 0, 3), process('Z', 0, 1), process('A', 0, 1)],
    }, srtf)

    expect(result.trace.map(tick => tick.processId)).toEqual(['Z', 'A', 'long', 'long', 'long'])
    expect(result.snapshots[0].readyQueue).toEqual(['long', 'A'])
    expect(result.snapshots[0].decision.reason).toContain('输入顺序')
    expect(result.snapshots[0].transitions.filter(transition => transition.processId === 'Z')
      .map(({ from, to }) => [from, to])).toEqual([['NEW', 'READY'], ['READY', 'RUNNING']])
  })

  it('breaks a ready tie by arrival even when the earlier job was requeued at the tail', () => {
    const result = simulate({
      quantum: 2,
      processes: [process('P1', 0, 6), process('P2', 1, 1), process('P3', 1, 5)],
    }, srtf)

    expect(result.snapshots[1].readyQueue).toEqual(['P3', 'P1'])
    expect(result.snapshots[2].decision.calculations.map(metric => metric.value)).toEqual([5, 5])
    expect(result.snapshots[2].running).toBe('P1')
    expect(result.snapshots[2].readyQueue).toEqual(['P3'])
  })

  it('records initial and intermediate idle gaps and completes a job before same-time arrivals', () => {
    const result = simulate({
      quantum: 2,
      processes: [process('P1', 2, 1), process('P2', 5, 1), process('P3', 6, 1)],
    }, srtf)

    expect(result.trace.map(tick => tick.processId)).toEqual([
      null, null, 'P1', null, null, 'P2', 'P3',
    ])
    expect(result.snapshots[3]).toMatchObject({
      running: null, readyQueue: [], decision: { selected: null, calculations: [] }, finished: false,
    })
    expect(result.snapshots[6].transitions.map(({ processId, to }) => [processId, to]))
      .toEqual([['P2', 'FINISHED'], ['P3', 'READY'], ['P3', 'RUNNING']])
    expect(result.snapshots[6].decision.calculations.map(metric => metric.processId)).toEqual(['P3'])
  })

  it('preserves its input, produces independent snapshots and runs deterministically', () => {
    const input = structuredClone(preemptionInput)
    const result = simulate(input, srtf)

    expect(input).toEqual(preemptionInput)
    expect(result.input).not.toBe(input)
    expect(simulate(input, srtf)).toEqual(result)
    expect(result.snapshots[0].processes[0]).not.toBe(result.snapshots[1].processes[0])
    expect(result.snapshots[0].processes[0].remaining).toBe(8)
    expect(result.snapshots[1].processes[0].remaining).toBe(7)
    for (const snapshot of result.snapshots) {
      const running = snapshot.processes.filter(process => process.status === 'RUNNING')
      expect(running.map(process => process.id)).toEqual(snapshot.running ? [snapshot.running] : [])
      if (running.length) expect(running[0].arrival).toBeLessThanOrEqual(snapshot.time)
      expect(new Set(snapshot.readyQueue)).toEqual(new Set(snapshot.processes
        .filter(process => process.status === 'READY').map(process => process.id)))
      for (const process of snapshot.processes) {
        expect(process.executed + process.remaining).toBe(process.burst)
        expect(process.waiting).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('honors the engine input boundaries for a single job and zero-length bursts', () => {
    expect(() => simulate({
      quantum: 2, processes: [process('P1', 0, 1)],
    }, srtf)).toThrow('进程数量应为 3–6')
    expect(() => simulate({
      quantum: 2,
      processes: [process('P1', 0, 0), process('P2', 0, 1), process('P3', 0, 1)],
    }, srtf)).toThrow('到达、执行和优先级参数无效')
  })
})

describe('SRTF strategy decisions', () => {
  const idleContext: SchedulingContext = {
    time: 0, processes: [], readyQueue: [], running: null, sliceUsed: 0, quantum: 2,
  }

  it('selects a single ready job and continues a single running job', () => {
    const ready = readyProcess(process('only', 0, 1))
    const running = { ...ready, status: 'RUNNING' as const, firstStart: 0 }

    expect(srtf.decide({ ...idleContext, processes: [ready], readyQueue: ['only'] }).selected)
      .toBe('only')
    expect(srtf.decide({ ...idleContext, processes: [running], running: 'only' })).toMatchObject({
      selected: 'only',
      calculations: [{ processId: 'only', value: 1, expression: '1 − 0 = 1' }],
    })
  })

  it('returns idle for an empty candidate set', () => {
    expect(srtf.decide(idleContext)).toMatchObject({ selected: null, calculations: [] })
  })

  it('uses input order for exact ties without mutating the frozen context or queue', () => {
    const first = Object.freeze(readyProcess(process('Z', 0, 1)))
    const second = Object.freeze({ ...readyProcess(process('A', 0, 1)), priority: -2 })
    const context = Object.freeze({
      ...idleContext,
      processes: Object.freeze([first, second]),
      readyQueue: Object.freeze(['A', 'Z']),
    })

    expect(srtf.decide(context).selected).toBe('Z')
    expect(context.readyQueue).toEqual(['A', 'Z'])
    expect(context.processes).toEqual([first, second])
  })
})
