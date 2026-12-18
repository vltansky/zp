import {distance,isDrive,nearest,type World} from './geography.ts'
import type {Point} from './types.ts'

type Specimen=[x:number,z:number,height:number,diameter:number,form:number]

// 2014 view from the railway, looking across the lawn to 173. A lower
// spruce stands at the eastern end. Heights and roots are estimates.
export const westTrees:[number,number,number][]=[
  [28.08,-477.74,7.12],[30.92,-472.89,6.18],[34.06,-469.17,6.75],
  [42.86,-478.61,6.12],[47.73,-474.45,6.81],[51.03,-467.88,4.22]
]
export const droopingTree:Point=[31.36,-483.31]

const stems=new WeakMap<World,Specimen[]>()

// The central perspective in 2010 and 2012 shows low, clipped rows as
// well as a taller crown in front of 212. Keep the extent to the first
// two blocks visible between the towers. Do not fill the cross street.
export function avenueCanopy(w:World){
  const old=stems.get(w)
  if(old)return old
  const trees:Specimen[]=[]
  const keepClear=w.city.items.filter(i=>i.type==='bus_stop'||i.type==='crossing')
  for(const [index,roadId] of [213514945,160348224].entries()){
    const r=w.city.roads.find(o=>o.id===roadId)
    if(!r)continue
    const [a,b]=index?r.p:[r.p.at(-1)!,r.p.at(-2)!]
    const length=distance(a,b),u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
    const side=index?1:-1
    // Try deterministic offsets from the outside edge. The measured paths,
    // trolley supports and entrances all take precedence over inferred roots.
    for(let j=0;j<20;j++){
      const s=126.1+j*6.69+(index?1.72:0)
      if(s>190&&s<208)continue
      search:for(const advance of [0,.86,-.86])for(const offset of [3.26,2.76,3.79,2.12,4.48]){
        const t=side*(r.w/2+offset)
        const x=a[0]+u*(s+advance)-v*t,z=a[1]+v*(s+advance)+u*t,p:Point=[x,z]
        const cell=w.near(x,z)
        if(w.wall(x,z,2.27)||w.wet(x,z))continue
        if(keepClear.some(i=>distance(p,i.p)<4.57))continue
        if(cell.covers.some(r=>distance(p,r.p[0])<(r.kind==='signal'?4.18:2.82)))continue
        if(cell.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w*.5+(isDrive(e.r)?.94:.48)))continue
        if(cell.edges.some(e=>e.wires?.some(span=>span.poles.some(l=>Math.hypot(l.x-x,l.z-z)<2.26))))continue
        if(cell.parked.some(car=>Math.hypot(car.x-x,car.z-z)<3.47))continue
        const tall=index===0&&j===1
        trees.push([x,z,tall?9.91:4.91+1.19*Math.abs(Math.sin(3.71*j+index)),tall?5.34:3.62+.54*Math.cos(j*8.13),j%3])
        break search
      }
    }
  }
  stems.set(w,trees)
  return trees
}
