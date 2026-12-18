import {distance,nearest,type World,type Cell} from './geography.ts'
import {pavement,onPaving} from './pavement.ts'
import {onShopPlot} from './shopPaving.ts'
import {streetLimits} from './streetPlan.ts'

type Stem=[x:number,z:number,height:number,width:number]

// High, narrow crowns against the short wing of 173 on the Life.zp.ua
// aerial. These are fits along the street, not surveyed tree coordinates.
// Leave the square mouth, both shop approaches and the lane junction open.
const fits:[along:number,offset:number,height:number,width:number][]=[
  [21.1,10.17,12.2,3.91],[25.54,10.24,13.8,4.12],[29.5,10.21,12.7,3.82],
  [34.82,10.12,14.5,4.05],[39,10.09,13.7,4.24],[43.6,10.02,12.3,4.11],
  [47.8,9.89,11.8,3.82],[62.8,9.51,11.5,3.75]
]

export function krutVerge(w:World,c:Cell):Stem[]{
  const trees:Stem[]=[]
  if(c.i!==0||c.j!==-3&&c.j!==-4)return trees
  const axis=c.edges.find(e=>e.r.id===36577543&&e.start===0)
  if(!axis||axis.len<70)return trees
  const {a,b,len}=axis,u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  const {walks,margins}=pavement(w,c)
  const {onWalk,onPlatform,shops}=streetLimits(c,w)
  for(const [s,k,h,d] of fits){
    const x=a[0]+u*s+v*k,z=a[1]+v*s-u*k
    if(w.near(x,z)!==c||w.wall(x,z,2.2)||w.wet(x,z))continue
    if(onWalk(x,z)||onPlatform(x,z)||onShopPlot(shops,x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))continue
    if(c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<=e.r.w/2+1.25))continue
    trees.push([x,z,h,d])
  }
  return trees
}
