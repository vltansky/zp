import {detailFrame,round} from './detailPlay.ts'
import {drawBench} from './benches.ts'
import {undergrowth} from './canopy.ts'
import {leaves} from './foliage.ts'
import {annualPatch} from './flowerbeds.ts'
import {laneGarden,laneAngle,edgePoints} from './laneGardenPlan.ts'
import {random,type World,type Cell} from './geography.ts'
import type {Batch,Blocker} from './street.ts'

// The turning pocket stays open. Draw the modest hand-welded fence
// parallel to the lane and keep its collision chain on every LOD.
export function laneBorder(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  if(c.i!==0||c.j!==-3)return
  for(const plot of laneGarden){
    const {kind,p,span}=plot
    if(kind==='seat'){
      drawBench(batch,w,lod,blocks,p,Math.PI-laneAngle,()=>false,{seats:4,backrest:true,armrest:true},413)
      continue
    }
    const {rod,ground,shadow,block}=detailFrame(batch,p,laneAngle,w.height)
    const count=Math.round(span/1.27),step=span/count
    const colour=span<5?0x496657:0x41645e
    const points=edgePoints(plot)
    for(const [x,z] of points)blocks.push([x,z,.185,undefined,undefined,.47])
    for(let i=0;i<=count;i++){
      const u=i*step-span*.5,g=ground(u,0)
      block([u,g+.19,0],.052,.52,.052,colour,0,round)
      if(lod===0){
        block([u,g+.451,0],.066,.023,.066,0x91887a,0,round)
        block([u,g+.053,0],.057,.13,.057,0x804c36,0,round)
        shadow(u,0,.57)
      }
      if(!i)continue
      const start=u-step,a=ground(start,0)
      rod([start,a+.135,0],[u,g+.135,0],.029,colour)
      rod([start,a+.384,0],[u,g+.384,0],.033,colour)
      if(!lod){
        for(const dir of [-1,1]){
          rod([u-step*.5,(a+g)*.5+.138,0],[u-step*.5+step*dir*.29,g+.38,0],.016,colour)
        }
      }
    }
    if(lod===2)continue
    const rng=random(Math.round(span*1000))
    for(const [i,[x,z]] of points.entries()){
      const side=span===3.6?-1:1
      const d=side*(.5+rng()*.24)
      if(i%3===1)undergrowth(batch,w,leaves,[x+1.23*d,z+.89*d,5+rng()*5,5],!lod)
      if(!i||i===points.length-1||rng()<.2)continue
      const bloom=i%7<4?0xf3af50:0xefaf9c
      annualPatch(batch,x+.61*d,w.height(x+.61*d,z+.44*d),z+.44*d,laneAngle+rng(),.44+rng()*.52,bloom,!lod)
    }
  }
}
