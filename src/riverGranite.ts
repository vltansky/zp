import survey from '../data/outcrops.json' with {type:'json'}
import {inside,nearest,random,type World} from './geography.ts'
import type {Boulder} from './talus.ts'
import type {Point} from './types.ts'

export const figure:Point=[-2984,-1414]

// The 4 m river grid flattens small rocky islands to the tailwater.
// Keep surveyed outlines and estimate relief from distance to the rim.
export function riverGranite(w:World,emit:(b:Boulder)=>void){
  for(const {type,p:points,id} of survey){
    if(type!=='rock')continue
    const p=points as Point[]
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1])
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
    const step=Math.min(5,(right-left)/3,(bottom-top)/3)
    const rng=random(id)
    // A shared strike links adjacent slabs. Keep this independent of the
    // footprint RNG so collision centres and clear passages stay unchanged.
    const strike=random(id^92837)()*Math.PI
    const candidates:Boulder[]=[]
    let peak=0
    for(let a=left+step/2;a<right;a+=step)for(let b=top+step/2;b<bottom;b+=step){
      const x=a+step*(rng()-.5)*.43,z=b+step*(rng()-.5)*.43
      if(!inside(x,z,p))continue
      const y=w.height(x,z)
      peak=Math.max(peak,y)
      if(w.wet(x,z)||w.pierAt(x,z))continue
      let d=Infinity
      for(let i=0;i<p.length;i++){
        const [u,v]=nearest(x,z,p[i],p[(i+1)%p.length])
        d=Math.min(d,Math.hypot(x-u,z-v))
      }
      const r=Math.min(step*(.77+.27*rng()),d+step*.32)
      const seam=Math.sin(.22*x+.12*z+strike)+.54*Math.cos(.32*z-.16*x)
      const rise=(.68+d*.53)*(.86+.19*seam+.22*rng())
      const height=Math.max(.5,Math.min(r*1.95,rise))
      const angle=strike+(rng()-.5)*.75+(seam<0?Math.PI:0)
      candidates.push({x,y,z,r,height,angle,shade:.68+rng()*.4,formation:id})
    }
    // Larger islands already have relief and vegetation of their own.
    if(peak<=14.6)for(const rock of candidates)emit(rock)
  }
  const [x,z]=figure
  emit({x,z,y:w.height(x,z),height:2.65,r:1.16,angle:0,shade:1,figure:true})
}
