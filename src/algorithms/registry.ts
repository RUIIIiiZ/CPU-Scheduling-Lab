import type { AlgorithmId, Strategy } from '../core/types'
import { fcfs } from './fcfs'
import { hrrn } from './hrrn'
import { priority } from './priority'
import { sjf } from './sjf'
import { srtf } from './srtf'

export const algorithmIds: AlgorithmId[] = [
  'FCFS', 'SJF', 'SRTF', 'RR', 'HRRN', 'Priority'
]

// 其他成员实现并通过测试后，在此注册；未注册的算法不得显示伪造结果。
export const strategies: Partial<Record<AlgorithmId, Strategy>> = {
  FCFS: fcfs,
  SJF: sjf,
  HRRN: hrrn,
  SRTF: srtf,
  Priority: priority
}
