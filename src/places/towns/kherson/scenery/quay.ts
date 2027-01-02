import type {Group} from 'three'
import type {World} from '../../../../geography.ts'
import {Face,batches} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'
import {paving,spot,type Plot} from '../parts/paving.ts'

// The paved quay before the river port station. Its edge follows the mapped bank of the Dnipro.
const plot:Plot={x:28035.51,z:-21734.96,u:.92848,v:.37139}
const bank:[number,number][]=[[5.6,19.9],[57.3,18.2],[86.7,30.1],[129.5,31.2]]
const pier=0xa8a296,wall=0x9c8f78,iron=0x3a3c3d

const edge=(x:number)=>{
  const i=x<bank[1][0]?0:x<bank[2][0]?1:2,[a,b]=[bank[i],bank[i+1]]
  return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
}
const runs=bank.slice(1).map((b,i)=>[spot(plot,...bank[i]),spot(plot,...b)] as const)

function parapet(w:World,out:Group){
  const layers=batches()
  for(const [a,b] of runs){
    const n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/3.2)
    for(let i=0;i<n;i++){
      const at=(k:number):Point=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],p=at(i),q=at(i+1)
      const f=new Face(p,q,layers),l=f.length,y=Math.max(w.ground(...p),w.ground(...q))
      f.box(l/2,y-2.2,l+.04,2.35,.25,.5,wall,true)
      f.box(0,y,.45,1.05,.22,.45,pier,true)
      for(const h of [.3,.85])f.box(l/2,y+h,l,.06,.03,.06,iron,true)
      for(let x=.45;x<l-.3;x+=.3)f.box(x,y+.3,.04,.58,.02,.04,iron,true)
    }
  }
  for(const layer of Object.values(layers))layer.add(out,true)
}

export const scene:Scene={
  name:'kherson-quay',points:[spot(plot,5.6,0),spot(plot,129.5,-1),spot(plot,129.5,31),spot(plot,5.6,20)].map(([x,z]):Point=>[x,z]),margin:8,
  solids:runs.map(([a,b],i)=>{
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])
    return solidBox(`scene/quay/${i}`,[(a[0]+b[0])/2,(a[1]+b[1])/2],l,.5,(b[0]-a[0])/l,(b[1]-a[1])/l)
  }),
  draw(w,_s,out){
    paving(w,out,plot,[5.6,129.5,-3,32],1.5,(x,d)=>d>edge(x)-.5?undefined:(Math.round(x/1.5)+Math.round(d/1.5))%2?0x75746f:0x7e7c76)
    parapet(w,out)
  }
}
