import {finish} from './startupWork.ts'

// During the mobile drive, importing the city must leave time for input.
// All other consumers, including workers, need finished textures immediately.
let pending:Generator<void,void>[]|undefined
export function deferPaint(){
  pending=[]
}
export function paint(steps:Generator<void,void>){
  if(pending)pending.push(steps)
  else finish(steps)
}
export function* paintCity(){
  const batch=pending
  pending=undefined
  // Drain in module order before any of these materials can reach the GPU.
  if(batch)for(const steps of batch)yield* steps
}
