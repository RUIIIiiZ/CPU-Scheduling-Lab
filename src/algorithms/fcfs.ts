import type { Strategy } from '../core/types'
// 成员一参考实现：非抢占，队首优先。
export const fcfs: Strategy = { id:'FCFS', decide(ctx) {
  const selected=ctx.running ?? ctx.readyQueue[0] ?? null
  return {selected,reason:ctx.running?'非抢占：当前进程继续执行':selected?'选择最早入队的进程':'没有就绪进程，CPU 空闲',calculations:ctx.readyQueue.map((id,index)=>({processId:id,name:'队列位置',value:index+1,expression:`入队顺序 ${index+1}`}))}
}}
