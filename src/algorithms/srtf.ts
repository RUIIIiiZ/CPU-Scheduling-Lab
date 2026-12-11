import type { Strategy } from '../core/types'
// TODO: 对应成员实现 decide，并在 registry.ts 注册；不要在此修改进程状态。
export const srtf: Strategy = { id: 'SRTF', decide() { throw new Error('SRTF 尚未实现') } }
