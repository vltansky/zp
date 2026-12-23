import * as T from 'three'
import {size,type Cell,type World} from './geography.ts'
import type {Batch} from './street.ts'

// OSM traffic_calming=bump present by 2016, in local metres. The 2024
// addition and raised crossings have different evidence and geometry.
export const humps=[
  [1075036966,3227.68,2292.21],[1434959494,3265.09,2298.64],
  [3601424754,3713.39,2738.75],[3601424759,3693.96,2715.12],
  [3828416438,4401.47,3000.47]
] as const

export function roadHumps(w:World,c:Cell){
  const out=[]
  for(const [id,x,z] of humps){
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    const {edge,d}=w.street(x,z,false,true)
    if(!edge||edge.r.bridge||d>.25)continue
    const angle=Math.atan2(edge.b[1]-edge.a[1],edge.b[0]-edge.a[0])
    out.push({id,x,z,angle,width:edge.r.w-.86})
  }
  return out
}

// One pair of faded checks across a rounded asphalt ridge. The profile
// runs below grade at both ends so its edges disappear into the road.
function ridge(){
  const geo=new T.BufferGeometry()
  const points:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  const section=[[-.48,-.022],[-.34,.025],[-.23,.054],[0,.074],[.23,.054],[.34,.025],[.48,-.022]]
  for(let i=1;i<section.length;i++)for(let bank=0;bank<2;bank++){
    const light=i===3+bank?1.18:.103
    const n=points.length/3
    for(const j of [i-1,i]){
      const [x,y]=section[j]
      for(const z of [(bank-1)*.5,bank*.5]){
        points.push(x,y,z)
        colors.push(light*.9,light,light*1.29)
        uv.push(x,z)
      }
    }
    indices.push(n,n+1,n+2,n+1,n+3,n+2)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const strip=ridge()

export function drawHumps(w:World,c:Cell,batch:Batch,material:T.Material){
  for(const {x,z,width,angle} of roadHumps(w,c)){
    const dx=Math.cos(angle),dz=Math.sin(angle)
    const count=Math.round(width/.66),step=width/count
    const ground=(u:number,v:number)=>w.height(x+u*dx-v*dz,z+u*dz+v*dx)
    for(let i=0;i<count;i++){
      const v=(i+.5)*step-width/2
      const pitch=Math.atan2(ground(0,v-step/2)-ground(0,v+step/2),step)
      const roll=Math.atan2(ground(.5,v)-ground(-.5,v),1)
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(pitch,-angle,roll,'YXZ'))
      batch.stamp(strip,material,x-dz*v,ground(0,v),z+dx*v,1,1,step,rotation,0xffffff)
    }
  }
}

// Read the same alignment and gutter clearance as the mesh, even when the
// centre falls exactly on a bend between two segments.
const profiles=new WeakMap<World,ReturnType<typeof roadHumps>>()
export function crossesHump(w:World,x:number,z:number,dx:number,dz:number){
  // Skip distant streets before querying the world or evaluating angles.
  const reach=12+Math.abs(dx)+Math.abs(dz)
  if(!humps.some(([,a,b])=>Math.abs(a-x)<reach&&Math.abs(b-z)<reach))return false
  let strips=profiles.get(w)
  if(!strips){
    const cells=new Set(humps.map(([,a,b])=>w.near(a,b)))
    strips=[...cells].flatMap(c=>roadHumps(w,c))
    profiles.set(w,strips)
  }
  for(const strip of strips){
    const u=Math.cos(strip.angle),v=Math.sin(strip.angle),along=u*dx+v*dz
    if(Math.abs(along)<1e-9)continue
    const a=x-strip.x,b=z-strip.z,t=-(a*u+b*v)/along
    if(t>0&&t<=1&&Math.abs((b+t*dz)*u-(a+t*dx)*v)<=strip.width/2)return true
  }
  return false
}
