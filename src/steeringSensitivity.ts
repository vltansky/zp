// Touch steering sensitivity. The slider bends the stick curve only, so the
// rim always gives full lock. Both driving scenes read the same saved value.
export const steering={min:.6,max:1.4,initial:1}
const key='zp-steering'
export const steeringScale=(value:number)=>Math.min(steering.max,Math.max(steering.min,value))||steering.initial

export function savedSteering(){
  try{return steeringScale(parseFloat(localStorage.getItem(key)??''))}
  catch{return steering.initial}// Storage may be unavailable.
}
export function saveSteering(value:number){
  try{localStorage.setItem(key,String(value))}catch{/* Keep the choice for this tab. */}
}

const splitKey='zp-split-pedals'
export function savedSplitPedals(){
  try{return localStorage.getItem(splitKey)==='1'}catch{return false}
}
export function saveSplitPedals(enabled:boolean){
  try{localStorage.setItem(splitKey,enabled?'1':'0')}catch{/* Keep the choice for this tab. */}
}
