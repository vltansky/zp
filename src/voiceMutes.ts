// Guest numbers are stable only within one relay roster. Never match on
// a nickname, and never carry numbers across a room change or restart.
const key='zp-voice-mutes'
type Entry=[string,number[]]
function read():Entry[]{
  let list:unknown
  try{list=JSON.parse(localStorage.getItem(key)??'[]')}catch{return []}
  if(!Array.isArray(list))return []
  return list.filter((v):v is Entry=>Array.isArray(v)&&typeof v[0]==='string'&&Array.isArray(v[1]))
}
export function voiceMutes(room:string){
  try{
    const ids=read().find(([id])=>id===room)?.[1]??[]
    return ids.filter(n=>Number.isInteger(n)&&n>0&&n<=999999999).slice(-200).map(n=>'Гість '+n)
  }catch{return []}
}
export function saveVoiceMutes(room:string,muted:Set<string>){
  try{
    const rooms=read().filter(([id])=>id!==room)
    if(muted.size)rooms.push([room,Array.from(muted,name=>Number(name.slice('Гість '.length))).slice(-200)])
    if(rooms.length)localStorage.setItem(key,JSON.stringify(rooms.slice(-10)))
    else localStorage.removeItem(key)
    return true
  }catch{return false}
}
