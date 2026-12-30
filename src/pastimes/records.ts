// Bests of the small things to do on foot, kept on this device only.
const place='zp-pastimes'
let kept:{[name:string]:number}|undefined
function all(){
  if(kept)return kept
  kept={}
  try{
    const data:unknown=JSON.parse(localStorage.getItem(place)??'{}')
    if(data&&typeof data==='object')for(const [k,v] of Object.entries(data))if(typeof v==='number'&&Number.isFinite(v)&&v>=0)kept[k]=v
  }catch{}// Damaged or blocked storage starts afresh.
  return kept
}
export const best=(name:string)=>all()[name]??0
/** Keeps the larger value. True when this one is a new best. */
export function record(name:string,value:number){
  if(value<=best(name))return false
  all()[name]=value
  try{localStorage.setItem(place,JSON.stringify(kept))}catch{}// Lives until the page closes.
  return true
}
