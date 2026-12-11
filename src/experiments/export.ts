import type { SimulationResult } from '../core/types'
// 成员六：接入下载按钮及 CSV 导出。
export function serializeResult(result: SimulationResult): string {return JSON.stringify(result,null,2)}
