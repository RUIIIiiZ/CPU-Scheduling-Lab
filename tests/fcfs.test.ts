import { describe,it,expect } from 'vitest'
import { simulate } from '../src/core/engine'
import { fcfs } from '../src/algorithms/fcfs'
import { example } from '../src/experiments/cases'
import { metrics } from '../src/core/metrics'
describe('FCFS baseline',()=>{
 it('matches hand calculation',()=>{const r=simulate(example,fcfs);expect(r.trace.map(t=>t.processId)).toEqual(['P1','P1','P1','P1','P1','P1','P2','P2','P2','P3']);expect(metrics(r).map(p=>p.waiting)).toEqual([0,5,7]);expect(r.snapshots.at(-1)?.finished).toBe(true)})
 it('handles idle and simultaneous arrivals',()=>{const r=simulate({quantum:2,processes:example.processes.map(p=>({...p,arrival:2,burst:1}))},fcfs);expect(r.trace.map(t=>t.processId)).toEqual([null,null,'P1','P2','P3']);expect(r.snapshots[2].transitions.length).toBe(4)})
 it('keeps the input immutable and snapshots independent',()=>{const original=JSON.stringify(example);const r=simulate(example,fcfs);expect(JSON.stringify(example)).toBe(original);expect(r.snapshots[0].processes[0].remaining).toBe(6);expect(r.snapshots[1].processes[0].remaining).toBe(5)})
})
