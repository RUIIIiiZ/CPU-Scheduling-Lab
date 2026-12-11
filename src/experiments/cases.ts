import type { SimulationInput } from '../core/types'
// 成员六：扩充同时到达、长短混合、错时到达及反例。
export const example: SimulationInput = {quantum:2,processes:[{id:'P1',arrival:0,burst:6,priority:2},{id:'P2',arrival:1,burst:3,priority:1},{id:'P3',arrival:2,burst:1,priority:0}]}
