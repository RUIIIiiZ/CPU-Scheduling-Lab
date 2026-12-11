export type AlgorithmId = 'FCFS' | 'SJF' | 'SRTF' | 'RR' | 'HRRN' | 'Priority'
export type Status = 'NEW' | 'READY' | 'RUNNING' | 'FINISHED'
export interface ProcessInput { id: string; arrival: number; burst: number; priority: number }
export interface SimulationInput { processes: ProcessInput[]; quantum: number }
export interface ProcessState extends ProcessInput {
  remaining: number; executed: number; waiting: number; status: Status;
  firstStart: number | null; completion: number | null
}
export interface DecisionMetric { processId: string; name: string; value: number; expression: string }
export interface Decision { selected: string | null; reason: string; calculations: DecisionMetric[]; resetSlice?: boolean }
// 调度前上下文：已处理完成与新到达，readyQueue 不含正在运行的进程。
export interface SchedulingContext {
  readonly time: number; readonly processes: readonly Readonly<ProcessState>[];
  readonly readyQueue: readonly string[]; readonly running: string | null;
  readonly sliceUsed: number; readonly quantum: number
}
export interface Strategy { id: AlgorithmId; decide(context: SchedulingContext): Decision }
export interface StateTransition { processId: string; from: Status; to: Status; reason: string }
export interface Snapshot {
  time: number; running: string | null; readyQueue: string[]; processes: ProcessState[];
  decision: Decision; transitions: StateTransition[]; events: string[];
  sliceUsed: number; remainingQuantum: number | null; finished: boolean
}
export interface Tick { start: number; end: number; processId: string | null }
export interface SimulationResult { algorithm: AlgorithmId; input: SimulationInput; snapshots: Snapshot[]; trace: Tick[] }
export interface ProcessMetrics { id: string; firstStart: number; completion: number; response: number; turnaround: number; waiting: number }
