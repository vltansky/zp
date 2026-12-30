import type {Point} from '../types.ts'

// The path of the player's best run on a timed route. Kept in this browser only.
export const step=.5
const key=(route:string)=>'zp-ghost-'+route
// Half an hour at most. A slower run keeps its time, but no ghost.
const most=3600
export interface Spot{x:number;y:number;z:number}
export class Trace{
  private readonly spots:Spot[]=[]
  add(seconds:number,{x,y,z}:Spot){
    if(this.spots.length<=most&&seconds>=this.spots.length*step)this.spots.push({x,y,z})
  }
  // Decimetres, each point as the difference from the one before it.
  pack(end:Spot){
    let a=[0,0,0]
    return [...this.spots,end].flatMap(({x,y,z})=>{
      const b=[x,y,z].map(n=>Math.round(n*10)),d=b.map((n,i)=>n-a[i])
      a=b
      return d
    })
  }
  get whole(){return this.spots.length>1&&this.spots.length<=most}
}
export function unpack(data:unknown):Spot[]|undefined{
  if(!Array.isArray(data)||data.length<6||data.length%3||data.length>3*most+6||!data.every(Number.isFinite))return
  const at=[0,0,0]
  return Array.from({length:data.length/3},(_,i)=>{
    for(let k=0;k<3;k++)at[k]+=data[i*3+k]
    return {x:at[0]/10,y:at[1]/10,z:at[2]/10}
  })
}
export function load(route:string){
  try{return unpack(JSON.parse(localStorage.getItem(key(route))??'null'))}catch{return}// Blocked or spoiled storage: no ghost.
}
export function save(route:string,data:number[]){
  try{localStorage.setItem(key(route),JSON.stringify(data))}catch{/* The time still counts. */}
}
export const forget=(route:string)=>{try{localStorage.removeItem(key(route))}catch{/* Nothing was kept. */}}
// Where the run was at that second. Undefined once it has finished.
export function spotAt(path:readonly Spot[],seconds:number,finish:number):Spot&{yaw:number}|undefined{
  if(seconds>=finish)return
  const last=path.length-1,i=Math.min(last-1,Math.floor(seconds/step)),a=path[i],b=path[i+1]
  // The last stretch is shorter than a full step.
  const k=Math.min(1,(seconds-i*step)/Math.max(.01,i===last-1?finish-i*step:step))
  // Standing still keeps the direction of the last real movement.
  let from:Point=[a.x,a.z],to:Point=[b.x,b.z]
  for(let j=i;j>0&&Math.hypot(to[0]-from[0],to[1]-from[1])<.3;j--){from=[path[j-1].x,path[j-1].z];to=[path[j].x,path[j].z]}
  return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:a.z+(b.z-a.z)*k,yaw:Math.atan2(to[0]-from[0],from[1]-to[1])}
}
