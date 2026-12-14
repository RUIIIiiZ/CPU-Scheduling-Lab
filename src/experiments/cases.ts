import type { SimulationInput } from '../core/types'

export type ExperimentCategory = '基础负载' | '反例验证' | '扩展验证'

export interface ExperimentCase {
  id: string
  code: string
  title: string
  category: ExperimentCategory
  summary: string
  focus: string
  input: SimulationInput
  quantumOptions?: number[]
}

/** 仓库默认基准输入（长短任务混合），保留兼容 App.vue 与已有测试。 */
export const example: SimulationInput = {
  quantum: 2,
  processes: [
    { id: 'P1', arrival: 0, burst: 6, priority: 2 },
    { id: 'P2', arrival: 1, burst: 3, priority: 1 },
    { id: 'P3', arrival: 2, burst: 1, priority: 0 },
  ],
}

/** E01–E06 课程必做与扩展预设实验案例（同输入多算法公平比较）。 */
export const experimentCases: readonly ExperimentCase[] = [
  {
    id: 'e01-simultaneous',
    code: 'E01',
    title: '同时到达与平局规则',
    category: '基础负载',
    summary: '所有进程在 t = 0 同时到达，包含相同执行时长与相同优先级。',
    focus: '检验各策略的平局打破顺序及基础性能差异。',
    input: {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 6, priority: 2 },
        { id: 'P2', arrival: 0, burst: 2, priority: 1 },
        { id: 'P3', arrival: 0, burst: 4, priority: 1 },
        { id: 'P4', arrival: 0, burst: 2, priority: 3 },
      ],
    },
  },
  {
    id: 'e02-mixed-tradeoff',
    code: 'E02',
    title: '长短任务混合与指标取舍',
    category: '反例验证',
    summary: '长任务先到达，短任务随后错时到达（仓库默认基准负载）。',
    focus: '比较 FCFS 护航效应与其他算法的平均等待、个体等待取舍。',
    input: {
      quantum: 2,
      processes: example.processes.map(p => ({ ...p })),
    },
  },
  {
    id: 'e03-staggered-preemption',
    code: 'E03',
    title: '错时到达与抢占差异',
    category: '基础负载',
    summary: '更短且更高优先级的任务在运行期间陆续到达。',
    focus: '对照抢占式（SRTF / Priority）与非抢占式策略的执行轨迹差异。',
    input: {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 8, priority: 2 },
        { id: 'P2', arrival: 1, burst: 4, priority: 1 },
        { id: 'P3', arrival: 2, burst: 1, priority: 0 },
      ],
    },
  },
  {
    id: 'e04-rr-quantum',
    code: 'E04',
    title: 'RR 多时间片对照负载',
    category: '基础负载',
    summary: '四个错时到达的中等时长任务，支持在时间片 1、2、4 间切换比较。',
    focus: '观察时间片变化对首次响应时间、等待时间与完成时间的影响。',
    quantumOptions: [1, 2, 4],
    input: {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 5, priority: 2 },
        { id: 'P2', arrival: 1, burst: 3, priority: 1 },
        { id: 'P3', arrival: 2, burst: 4, priority: 3 },
        { id: 'P4', arrival: 3, burst: 2, priority: 2 },
      ],
    },
  },
  {
    id: 'e05-priority-delay',
    code: 'E05',
    title: '不同优先级与低优先级延迟反例',
    category: '反例验证',
    summary: '低优先级进程 P1 最先到达，随后高优先级进程持续到达抢占。',
    focus: '验证 Priority 平均等待低于 FCFS，但最大等待反而更高的服务取舍。',
    input: {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 5, priority: 3 },
        { id: 'P2', arrival: 1, burst: 4, priority: 1 },
        { id: 'P3', arrival: 3, burst: 3, priority: 0 },
        { id: 'P4', arrival: 6, burst: 2, priority: 1 },
      ],
    },
  },
  {
    id: 'e06-hrrn-aging',
    code: 'E06',
    title: '长任务与陆续到达短任务',
    category: '扩展验证',
    summary: '长任务先占满 CPU，多个短任务在执行期间陆续到达等待。',
    focus: '观察等待时间增长对 HRRN 响应比及其他策略调度的影响。',
    input: {
      quantum: 2,
      processes: [
        { id: 'P1', arrival: 0, burst: 10, priority: 3 },
        { id: 'P2', arrival: 2, burst: 2, priority: 1 },
        { id: 'P3', arrival: 4, burst: 1, priority: 2 },
        { id: 'P4', arrival: 6, burst: 1, priority: 0 },
      ],
    },
  },
]

export function getExperimentCase(id: string): ExperimentCase | undefined {
  return experimentCases.find(item => item.id === id)
}

/** 深拷贝案例输入，确保 UI 编辑或运行不会污染预设案例。 */
export function cloneCaseInput(experimentCase: ExperimentCase): SimulationInput {
  return {
    quantum: experimentCase.input.quantum,
    processes: experimentCase.input.processes.map(p => ({ ...p })),
  }
}
