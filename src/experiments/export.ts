import { algorithmIds, strategies } from '../algorithms/registry'
import { simulate } from '../core/engine'
import { metrics } from '../core/metrics'
import type {
  AlgorithmId,
  ProcessMetrics,
  SimulationInput,
  SimulationResult,
  Strategy,
  Tick,
} from '../core/types'

export interface SummaryStats {
  avgResponse: number
  avgTurnaround: number
  avgWaiting: number
  maxWaiting: number
  totalTime: number
  busyTime: number
  cpuUtilization: number
}

export interface TraceSegment {
  processId: string | null
  start: number
  end: number
  duration: number
}

export interface AlgorithmComparisonRow {
  algorithm: AlgorithmId
  registered: boolean
  result: SimulationResult | null
  processMetrics: ProcessMetrics[]
  summary: SummaryStats | null
  segments: TraceSegment[]
}

export interface ComparisonReport {
  caseId?: string
  caseTitle?: string
  input: SimulationInput
  registeredCount: number
  totalAlgorithms: number
  rows: AlgorithmComparisonRow[]
}

export interface CompareOptions {
  caseId?: string
  caseTitle?: string
  /** 可选自定义注册表，默认使用公共 src/algorithms/registry.ts。 */
  registry?: Partial<Record<AlgorithmId, Strategy>>
}

/** 将单个完整仿真结果序列化为格式化 JSON。 */
export function serializeResult(result: SimulationResult): string {
  return JSON.stringify(result, null, 2)
}

/** 汇总逐进程指标（平均值采用未舍入算术均值，最大等待取逐进程最大值）。 */
export function summarizeMetrics(
  rows: readonly ProcessMetrics[],
  trace?: readonly Tick[],
): SummaryStats {
  if (rows.length === 0) {
    return {
      avgResponse: 0,
      avgTurnaround: 0,
      avgWaiting: 0,
      maxWaiting: 0,
      totalTime: 0,
      busyTime: 0,
      cpuUtilization: 0,
    }
  }

  const count = rows.length
  const totalResponse = rows.reduce((sum, item) => sum + item.response, 0)
  const totalTurnaround = rows.reduce((sum, item) => sum + item.turnaround, 0)
  const totalWaiting = rows.reduce((sum, item) => sum + item.waiting, 0)
  const maxWaiting = Math.max(...rows.map(item => item.waiting))

  const totalTime = trace
    ? trace.length
    : Math.max(...rows.map(item => item.completion))
  const busyTime = trace
    ? trace.filter(tick => tick.processId !== null).length
    : rows.reduce((sum, item) => sum + (item.turnaround - item.waiting), 0)

  return {
    avgResponse: totalResponse / count,
    avgTurnaround: totalTurnaround / count,
    avgWaiting: totalWaiting / count,
    maxWaiting,
    totalTime,
    busyTime,
    cpuUtilization: totalTime > 0 ? busyTime / totalTime : 0,
  }
}

/** 将逐时间单位轨迹合并为连续区间，供甘特图对照展示与导出。 */
export function mergeTraceSegments(trace: readonly Tick[]): TraceSegment[] {
  const segments: TraceSegment[] = []
  for (const tick of trace) {
    const prev = segments.at(-1)
    if (prev && prev.processId === tick.processId && prev.end === tick.start) {
      prev.end = tick.end
      prev.duration += tick.end - tick.start
    } else {
      segments.push({
        processId: tick.processId,
        start: tick.start,
        end: tick.end,
        duration: tick.end - tick.start,
      })
    }
  }
  return segments
}

/**
 * 使用同一份输入运行所有已注册算法。
 * 未注册算法明确标记 registered = false，不生成任何虚构性能数据；
 * 当新算法在 registry.ts 注册后，本函数会自动将其纳入比较。
 */
export function compareRegisteredAlgorithms(
  input: SimulationInput,
  options: CompareOptions = {},
): ComparisonReport {
  const registry = options.registry ?? strategies
  const clonedInput: SimulationInput = {
    quantum: input.quantum,
    processes: input.processes.map(p => ({ ...p })),
  }

  const rows: AlgorithmComparisonRow[] = algorithmIds.map(id => {
    const strategy = registry[id]
    if (!strategy) {
      return {
        algorithm: id,
        registered: false,
        result: null,
        processMetrics: [],
        summary: null,
        segments: [],
      }
    }

    const runInput: SimulationInput = {
      quantum: clonedInput.quantum,
      processes: clonedInput.processes.map(p => ({ ...p })),
    }
    const result = simulate(runInput, strategy)
    const processMetrics = metrics(result)
    const summary = summarizeMetrics(processMetrics, result.trace)
    const segments = mergeTraceSegments(result.trace)

    return {
      algorithm: id,
      registered: true,
      result,
      processMetrics,
      summary,
      segments,
    }
  })

  return {
    caseId: options.caseId,
    caseTitle: options.caseTitle,
    input: clonedInput,
    registeredCount: rows.filter(row => row.registered).length,
    totalAlgorithms: algorithmIds.length,
    rows,
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function toCsvLine(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(escapeCsvCell).join(',')
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(4)
}

/** 导出单算法逐进程指标及汇总行为 CSV。 */
export function resultMetricsToCsv(
  rows: readonly ProcessMetrics[],
  algorithm?: AlgorithmId,
): string {
  const header = toCsvLine(['算法', '进程', '首次运行', '完成时间', '响应时间', '周转时间', '等待时间'])
  const label = algorithm ?? '当前算法'
  const lines = rows.map(row => toCsvLine([
    label,
    row.id,
    row.firstStart,
    row.completion,
    row.response,
    row.turnaround,
    row.waiting,
  ]))

  if (rows.length > 0) {
    const stats = summarizeMetrics(rows)
    lines.push(toCsvLine([
      label,
      '平均值/最大等待',
      '',
      '',
      formatNumber(stats.avgResponse),
      formatNumber(stats.avgTurnaround),
      `${formatNumber(stats.avgWaiting)} (最大 ${stats.maxWaiting})`,
    ]))
  }

  return [header, ...lines].join('\r\n')
}

/** 导出多算法同输入综合比较表为 CSV（含未注册占位标记）。 */
export function comparisonToCsv(report: ComparisonReport): string {
  const header = toCsvLine([
    '算法',
    '状态',
    '平均响应时间',
    '平均周转时间',
    '平均等待时间',
    '最大等待时间',
    '总时长',
    'CPU利用率',
    '时间片(RR)',
    '轨迹摘要',
  ])

  const lines = report.rows.map(row => {
    if (!row.registered || !row.summary) {
      return toCsvLine([row.algorithm, '待注册', '', '', '', '', '', '', report.input.quantum, ''])
    }
    const traceSummary = row.segments
      .map(seg => `${seg.processId ?? 'Idle'}[${seg.start}-${seg.end})`)
      .join(' -> ')
    return toCsvLine([
      row.algorithm,
      '已注册',
      formatNumber(row.summary.avgResponse),
      formatNumber(row.summary.avgTurnaround),
      formatNumber(row.summary.avgWaiting),
      row.summary.maxWaiting,
      row.summary.totalTime,
      `${(row.summary.cpuUtilization * 100).toFixed(1)}%`,
      report.input.quantum,
      traceSummary,
    ])
  })

  return [header, ...lines].join('\r\n')
}

/** 导出结构化综合比较 JSON（便于人工核对与可重复实验归档）。 */
export function serializeComparisonReport(report: ComparisonReport): string {
  const payload = {
    caseId: report.caseId ?? null,
    caseTitle: report.caseTitle ?? null,
    registeredCount: report.registeredCount,
    totalAlgorithms: report.totalAlgorithms,
    input: report.input,
    algorithms: report.rows.map(row => ({
      algorithm: row.algorithm,
      registered: row.registered,
      summary: row.summary,
      processMetrics: row.processMetrics,
      segments: row.segments,
    })),
  }
  return JSON.stringify(payload, null, 2)
}

/** 触发浏览器下载文本文件（CSV 自动附加 UTF-8 BOM 兼容 Excel）。 */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return
  const payload = mimeType.includes('csv') ? `\uFEFF${content}` : content
  const blob = new Blob([payload], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
