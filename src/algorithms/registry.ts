import type { AlgorithmId, Strategy } from '../core/types'

import { fcfs } from './fcfs'
import { sjf } from './sjf'
import { srtf } from './srtf'
import { rr } from './rr'
import { hrrn } from './hrrn'
import { priority } from './priority'

export const algorithmIds: AlgorithmId[] = [
  'FCFS',
  'SJF',
  'SRTF',
  'RR',
  'HRRN',
  'Priority'
]

export const strategies: Record<AlgorithmId, Strategy> = {
  FCFS: fcfs,
  SJF: sjf,
  SRTF: srtf,
  RR: rr,
  HRRN: hrrn,
  Priority: priority
}