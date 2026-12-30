import { describe, expect, it } from 'vitest'
import { fcfs } from '../src/algorithms/fcfs'
import { priority } from '../src/algorithms/priority'
import { algorithmIds, strategies } from '../src/algorithms/registry'
import { simulate } from '../src/core/engine'
import { metrics } from '../src/core/metrics'
import type { AlgorithmId, Strategy } from '../src/core/types'
import { validate } from '../src/core/validator'
import { cloneCaseInput, example, experimentCases, getExperimentCase } from '../src/experiments/cases'
import {
  compareRegisteredAlgorithms,
  comparisonToCsv,
  mergeTraceSegments,
  resultMetricsToCsv,
  serializeComparisonReport,
  serializeResult,
  summarizeMetrics,
} from '../src/experiments/export'

describe('预设实验案例库（cases.ts）', () => {
  it('包含完整的 E01–E06 六组预设案例且全部通过统一输入校验', () => {
    expect(experimentCases.map(item => item.code)).toEqual([
      'E01', 'E02', 'E03', 'E04', 'E05', 'E06',
    ])

    for (const item of experimentCases) {
      expect(() => validate(item.input)).not.toThrow()
      expect(getExperimentCase(item.id)).toEqual(item)
    }
  })

  it('保留默认 example 基准负载不变，且 cloneCaseInput 不污染原数据', () => {
    expect(example.processes.map(p => p.id)).toEqual(['P1', 'P2', 'P3'])
    const e02 = getExperimentCase('e02-mixed-tradeoff')!
    const cloned = cloneCaseInput(e02)
    cloned.quantum = 9
    cloned.processes[0].burst = 99
    expect(e02.input.quantum).toBe(2)
    expect(e02.input.processes[0].burst).toBe(6)
  })
})

describe('答辩 PPT 案例与预设库一致', () => {
  it('RR 案例输入与 q=1、2、4 的 PPT 指标一致', () => {
    const preset = getExperimentCase('e04-rr-quantum')!
    expect(preset.input.processes.map(p => [p.id, p.arrival, p.burst])).toEqual([
      ['P1', 0, 5], ['P2', 1, 3], ['P3', 2, 4], ['P4', 3, 2],
    ])
    const expected = [
      { q: 1, response: 0.75, turnaround: 10, waiting: 6.5 },
      { q: 2, response: 2, turnaround: 10.5, waiting: 7 },
      { q: 4, response: 4, turnaround: 9.75, waiting: 6.25 },
    ]
    for (const { q, response, turnaround, waiting } of expected) {
      const input = cloneCaseInput(preset)
      input.quantum = q
      const report = compareRegisteredAlgorithms(input)
      expect(report.rows.find(r => r.algorithm === 'RR')!.summary).toMatchObject({
        avgResponse: response, avgTurnaround: turnaround, avgWaiting: waiting,
      })
      expect(report.rows.find(r => r.algorithm === 'FCFS')!.summary).toMatchObject({
        avgResponse: 4.75, avgTurnaround: 8.25, avgWaiting: 4.75,
      })
    }
    expect(preset.input.quantum).toBe(2)
  })

  it('Priority 和 HRRN 案例输入及 PPT 中的等待、周转指标一致', () => {
    const priorityCase = getExperimentCase('e05-priority-delay')!
    expect(priorityCase.input.processes.map(p => [p.id, p.arrival, p.burst, p.priority])).toEqual([
      ['P1', 0, 5, 3], ['P2', 1, 4, 1], ['P3', 3, 3, 0], ['P4', 6, 2, 1],
    ])
    const hrrnCase = getExperimentCase('e06-hrrn-aging')!
    expect(hrrnCase.input.processes.map(p => [p.id, p.arrival, p.burst])).toEqual([
      ['P1', 0, 10], ['P2', 2, 2], ['P3', 4, 1], ['P4', 6, 1],
    ])
    const report = compareRegisteredAlgorithms(cloneCaseInput(hrrnCase))
    expect(report.rows.find(r => r.algorithm === 'FCFS')!.summary).toMatchObject({
      avgWaiting: 5.75, avgTurnaround: 9.25, maxWaiting: 8,
    })
    expect(report.rows.find(r => r.algorithm === 'HRRN')!.summary).toMatchObject({
      avgWaiting: 5.25, avgTurnaround: 8.75, maxWaiting: 10,
    })
  })
})

describe('多算法同输入综合比较与导出（export.ts）', () => {
  it('动态读取当前注册表，未注册算法标记待注册且不虚构数据', () => {
    const e05 = getExperimentCase('e05-priority-delay')!
    const snapshotBefore = structuredClone(e05.input)
    const report = compareRegisteredAlgorithms(e05.input, {
      caseId: e05.id,
      caseTitle: e05.title,
    })

    // 不修改原始输入
    expect(e05.input).toEqual(snapshotBefore)
    expect(report.totalAlgorithms).toBe(algorithmIds.length)

    const expectedRegistered = algorithmIds.filter(id => Boolean(strategies[id]))
    expect(report.registeredCount).toBe(expectedRegistered.length)

    for (const row of report.rows) {
      if (strategies[row.algorithm]) {
        expect(row.registered).toBe(true)
        expect(row.result).not.toBeNull()
        expect(row.summary).not.toBeNull()
        expect(row.segments.length).toBeGreaterThan(0)
      } else {
        expect(row.registered).toBe(false)
        expect(row.result).toBeNull()
        expect(row.summary).toBeNull()
        expect(row.processMetrics).toEqual([])
        expect(row.segments).toEqual([])
      }
    }

    // 核对 E05 下 Priority 与 FCFS 的精确指标取舍
    const prioRow = report.rows.find(row => row.algorithm === 'Priority')!
    const fcfsRow = report.rows.find(row => row.algorithm === 'FCFS')!
    expect(prioRow.summary!.avgWaiting).toBe(3.5)
    expect(prioRow.summary!.maxWaiting).toBe(9)
    expect(fcfsRow.summary!.avgWaiting).toBe(4)
    expect(fcfsRow.summary!.maxWaiting).toBe(6)
  })

  it('当六种算法全部注册时自动升级为完整六算法对比（零额外改动）', () => {
    const stubSjf: Strategy = {
      id: 'SJF',
      decide: ctx => fcfs.decide(ctx),
    }
    const stubRr: Strategy = {
      id: 'RR',
      decide: ctx => fcfs.decide(ctx),
    }
    const fullRegistry: Partial<Record<AlgorithmId, Strategy>> = {
      ...strategies,
      SJF: stubSjf,
      RR: stubRr,
    }

    const report = compareRegisteredAlgorithms(example, { registry: fullRegistry })
    expect(report.registeredCount).toBe(6)
    expect(report.rows.every(row => row.registered && row.summary !== null)).toBe(true)
  })

  it('所有预设案例均能被当前已注册算法完整运行对比', () => {
    for (const item of experimentCases) {
      const report = compareRegisteredAlgorithms(item.input, {
        caseId: item.id,
        caseTitle: item.title,
      })
      expect(report.registeredCount).toBeGreaterThanOrEqual(4)
      for (const row of report.rows.filter(r => r.registered)) {
        expect(row.result?.snapshots.at(-1)?.finished).toBe(true)
        expect(row.summary!.avgWaiting).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('正确合并连续轨迹段并保留空闲区间', () => {
    const segments = mergeTraceSegments([
      { start: 0, end: 1, processId: null },
      { start: 1, end: 2, processId: null },
      { start: 2, end: 3, processId: 'P1' },
      { start: 3, end: 4, processId: 'P1' },
      { start: 4, end: 5, processId: 'P2' },
    ])
    expect(segments).toEqual([
      { processId: null, start: 0, end: 2, duration: 2 },
      { processId: 'P1', start: 2, end: 4, duration: 2 },
      { processId: 'P2', start: 4, end: 5, duration: 1 },
    ])
  })

  it('正确汇总指标并导出单算法与多算法 CSV / JSON', () => {
    const result = simulate(example, priority)
    const rows = metrics(result)
    const stats = summarizeMetrics(rows, result.trace)

    expect(stats.avgResponse).toBe(0)
    expect(stats.avgTurnaround).toBe(5)
    expect(stats.avgWaiting).toBeCloseTo(5 / 3, 6)
    expect(stats.maxWaiting).toBe(4)
    expect(stats.totalTime).toBe(10)
    expect(stats.cpuUtilization).toBe(1)

    const rawJson = JSON.parse(serializeResult(result))
    expect(rawJson.algorithm).toBe('Priority')
    expect(rawJson.trace).toHaveLength(10)

    const metricsCsv = resultMetricsToCsv(rows, 'Priority')
    expect(metricsCsv).toContain('算法,进程,首次运行,完成时间,响应时间,周转时间,等待时间')
    expect(metricsCsv).toContain('Priority,P1,0,10,0,10,4')
    expect(metricsCsv).toContain('平均值/最大等待')

    const report = compareRegisteredAlgorithms(example, {
      caseId: 'e02-mixed-tradeoff',
      caseTitle: 'E02 长短任务混合',
    })
    const compareCsv = comparisonToCsv(report)
    const csvLines = compareCsv.split('\r\n')
    expect(csvLines).toHaveLength(algorithmIds.length + 1)
    expect(compareCsv).toContain('Priority,已注册')
    if (!strategies.SJF) {
      expect(compareCsv).toContain('SJF,待注册')
    }

    const compareJson = JSON.parse(serializeComparisonReport(report))
    expect(compareJson.caseId).toBe('e02-mixed-tradeoff')
    expect(compareJson.algorithms).toHaveLength(algorithmIds.length)
  })
})
