import type { Strategy } from '../core/types'
// TODO: 对应成员实现 decide，并在 registry.ts 注册；不要在此修改进程状态。
export const priority: Strategy = { id: 'Priority', decide() { throw new Error('Priority 尚未实现') } }
