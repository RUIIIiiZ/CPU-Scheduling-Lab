import { ref, computed, watch, onScopeDispose, type Ref } from 'vue'
import type { SimulationResult } from '../core/types'
// 成员四：在此实现自动播放、暂停、倍速；当前提供最小单步接口。
export function usePlayback(result: Ref<SimulationResult|null>) {
  const time=ref(0), playing=ref(false)
  const maxTime=computed(()=>Math.max(0,(result.value?.snapshots.length??1)-1))
  const snapshot=computed(()=>result.value?.snapshots[time.value]??null)
  const seek=(t:number)=>{time.value=Math.max(0,Math.min(maxTime.value,Math.trunc(t)))}
  watch(result,()=>{playing.value=false; time.value=0})
  onScopeDispose(()=>{playing.value=false})
  return {time,playing,maxTime,snapshot,seek}
}
