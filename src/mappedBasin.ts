import * as T from 'three'
import {distance,inside,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import type {Point} from './types.ts'
import {fountainSpray,poolSurface} from './fountainSpray.ts'
import {upright} from './sprayPlan.ts'

const block=new T.BoxGeometry()
const nozzle=new T.CylinderGeometry(.5,.5,1,12)

// Build each slab in local coordinates. A single horizontal water plane
// must clear the terrain even when the map centre lies downhill of the rim.
export function mappedBasin(site:Site,w:World,p:Point,ring:Point[],stone:T.Material,way?:number){
  const [x,z]=p
  let high=w.height(x,z),low=high
  const shape=new T.Shape(ring.map(([u,v])=>new T.Vector2(u-x,z-v)))
  let longest=0,dx=1,dz=0
  const edges=ring.map((a,i)=>{
    const b=ring[(i+1)%ring.length],len=distance(a,b)
    if(len>longest){
      longest=len
      dx=(b[0]-a[0])/len
      dz=(b[1]-a[1])/len
    }
    const n=Math.ceil(len/1.6)
    for(let j=0;j<n;j++){
      const h=w.height(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n)
      high=Math.max(h,high)
      low=Math.min(h,low)
    }
    return {a,b,len,n}
  })
  const level=high+.18
  site.at(x,level,z)
  const slab=new T.ExtrudeGeometry(shape,{depth:level-low+.34,bevelEnabled:false}).rotateX(-Math.PI/2)
  site.put(0,low-level-.42,0,1,1,1,0x71655e,slab,stone)
  site.put(0,0,0,1,1,1,0x41767b,new T.ShapeGeometry(shape).rotateX(-Math.PI/2),poolSurface)
  for(const {a,b,len,n} of edges){
    const u=b[0]-a[0],v=b[1]-a[1],angle=-Math.atan2(v,u)
    site.put(a[0]-x+u/2,-.008,a[1]-z+v/2,len+.08,.29,.38,0x665854,block,stone,angle)
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      site.put(a[0]-x+t*u,.178,a[1]-z+t*v,len/n-.012,.092,.51,
        i%3?0xc6b9a6:0xada199,block,stone,angle)
    }
  }
  // Use symmetric rows only on long pools. Clipped contours may taper
  // near the ends, so test each inferred outlet against the actual ring.
  const count=longest>16?2:longest>10?1:0
  const jets=[]
  // Bright outlets on the aerial form a cluster at the broad end of
  // the teardrop. Keep the narrow tail as a continuous sheet of water.
  if(way===154566638){
    const cx=-1466.59-x,cz=-1535.88-z
    jets.push(upright(cx,cz,.06,3.13,1800))
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      jets.push(upright(cx+6*Math.sin(a),cz+6*Math.cos(a),.06,1.66,890))
    }
  }else for(let i=-count;i<=count;i++){
    const d=i*longest/(2*count+2),u=d*dx,v=d*dz
    if(!inside(x+u,z+v,ring))continue
    const crest=i===0?2.45:1.68-.65*Math.abs(i)/count
    jets.push(upright(u,v,.09,crest,1100))
    site.put(u,.045,v,.28,.11,.28,0x605a50,nozzle)
  }
  return fountainSpray(x,level,z,jets)
}
