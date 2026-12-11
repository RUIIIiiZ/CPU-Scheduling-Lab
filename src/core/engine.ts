import type { SimulationInput, SimulationResult, Strategy, ProcessState, Snapshot, StateTransition, Status, Tick, Decision } from './types'
import { validate } from './validator'

export function simulate(input: SimulationInput, strategy: Strategy): SimulationResult {
  validate(input)
  const ps: ProcessState[] = input.processes.map(p=>({...p,remaining:p.burst,executed:0,waiting:0,status:'NEW',firstStart:null,completion:null}))
  const lookup = (id: string) => ps.find(p=>p.id===id)!
  const ready: string[] = [], snapshots: Snapshot[] = [], trace: Tick[] = []
  let running: string|null = null, sliceUsed = 0
  for (let time=0; ; time++) {
    const transitions: StateTransition[] = [], events: string[] = []
    function change(p: ProcessState,to: Status,reason: string) {
      if (p.status===to) return
      transitions.push({processId:p.id,from:p.status,to,reason}); events.push(`${p.id}: ${p.status} → ${to} (${reason})`); p.status=to
    }
    if (running!==null && lookup(running).remaining===0) {
      const p=lookup(running); p.completion=time; change(p,'FINISHED','执行完成'); running=null; sliceUsed=0
    }
    // 同时到达按输入顺序入队；RR 到期时旧进程在新到达者之后入队。
    for(const p of ps) if(p.status==='NEW' && p.arrival===time) { ready.push(p.id); change(p,'READY','到达') }
    const finished=ps.every(p=>p.status==='FINISHED')
    const decision: Decision = finished ? {selected:null,reason:'全部进程已完成',calculations:[]} : strategy.decide({time,processes:ps.map(p=>({...p})),readyQueue:[...ready],running,sliceUsed,quantum:input.quantum})
    const selected=decision.selected
    if (selected!==null && selected!==running && !ready.includes(selected)) throw Error('策略选中了非就绪进程')
    if (selected===null && (running!==null || ready.length)) throw Error('存在可运行进程时不能空闲')
    if (selected!==running) {
      if(running!==null) { const p=lookup(running); change(p,'READY','被抢占或时间片耗尽'); ready.push(p.id) }
      if(selected!==null) { ready.splice(ready.indexOf(selected),1); const p=lookup(selected); change(p,'RUNNING','调度选中'); p.firstStart ??= time }
      running=selected; sliceUsed=0
    } else if(decision.resetSlice) { sliceUsed=0; events.push('时间片重新计时（继续运行同一进程）') }
    snapshots.push({time,running,readyQueue:[...ready],processes:ps.map(p=>({...p})),decision:{...decision,calculations:decision.calculations.map(c=>({...c}))},transitions,events,sliceUsed,remainingQuantum:strategy.id==='RR'&&running!==null?input.quantum-sliceUsed:null,finished})
    if(finished) break
    trace.push({start:time,end:time+1,processId:running})
    for(const id of ready) lookup(id).waiting++
    if(running!==null) { const p=lookup(running); p.remaining--; p.executed++; sliceUsed++ }
  }
  return {algorithm:strategy.id,input:{quantum:input.quantum,processes:input.processes.map(p=>({...p}))},snapshots,trace}
}
