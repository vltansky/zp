import {MathUtils,type Object3D} from 'three'
import {stairPose} from './stairPose.ts'
import type {Person} from './footTraffic.ts'
import {Walkway,subways} from './underpass.ts'
import type {Elevation} from './types.ts'

const frames=24
const strip=frames+1
export const stairRows=subways.reduce((n,s)=>n+s.flights.length*2*strip,0)
type Run=NonNullable<ReturnType<Walkway['run']>>

// Sample in the actor's forward (+Z) space. The instance matrix supplies
// the route's actual direction and elevation. Keep a separate row per
// direction because toes must point downhill on the return trip.
export function stairStrips(body:Object3D,height:Elevation,first:number){
  const pose=stairPose(body)
  const index=new Map<object,number>()
  const profiles=subways.flatMap(s=>new Walkway(s,height).stairs)
  const strips=profiles.flatMap((f,k)=>{
    index.set(f.point,first+2*k*strip)
    return [1,-1].map(dir=>({f,dir}))
  })
  function bake(sample:(row:number,phase:number,apply:()=>void)=>void){
    for(const [k,{f,dir}] of strips.entries()){
      for(let i=0;i<=frames;i++){
        const phase=i%frames/frames
        const u=(4+phase*2)*f.tread
        const local={...f,angle:dir*Math.PI/2,level:(a:number)=>(a-u)*f.pitch/f.tread}
        sample(first+k*strip+i,(1+dir*phase)%1,()=>pose.fit({f:local,start:0,u}))
        pose.restore()
      }
    }
  }
  function view(w:Person,run:Run){
    const {f,u}=run
    const ascent=Math.sin(w.heading+f.angle)>0
    const start=index.get(f.point)!+(ascent?0:strip)
    const cycles=u/(2*f.tread)
    const row=start+(cycles-Math.floor(cycles))*frames
    const weight=MathUtils.smoothstep(Math.min(u,f.span-u),-.48,.09)
    return {row,weight}
  }
  return {bake,view}
}
