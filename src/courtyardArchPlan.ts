import {sobornyi153East} from './sobornyi153Plan.ts'
import {sobornyi155} from './quarter20.ts'
import {indexPoliakPassage} from './poliakPassagePlan.ts'
import {indexRows} from './passageRows.ts'
import type {Building,City,Point,Elevation} from './types.ts'

// Only reviewed pairs may open a wall. An arbitrary road intersection
// can also be an inaccurate footprint, an overpass or a dead end.
const surveys=new Map<number,readonly [road:number,front:number,back:number,half:number,shift:number]>([
  [112577440,[1353938032,0,6,2.44,0]],
  [60908481,[1353938030,2,10,2.24,0]],
  [112577435,[1353938033,0,4,1.98,-.55]],
  [60908477,[1353938034,4,8,2.13,0]]
])
// Project reviewed street positions onto the facade. Some OSM tunnels
// are excluded from the surface road network. See docs/arch-survey.md.
const mouths=new Map<number,readonly [front:number,back:number,x:number,z:number,half:number,walkOnly:boolean]>([
  [60905932,[1,4,5006.62,3613.40,2.32,true]],
  // Stalevariv 12, not the avenue frontage. The handrail narrows the opening.
  [sobornyi153East,[3,5,1125.167,461.049,1.61,true]],
  [sobornyi155,[3,7,937.37,306.8,1.60,false]],
  [164367174,[1,7,966.20,332.08,1.81,true]],
  [163559972,[4,0,-340.40,-789.46,1.38,true]],
  [163559967,[4,8,-400.97,-836.03,2.02,false]],
  [92417267,[7,13,240.93,-292.57,2.36,false]],
  [162775560,[2,6,-805.77,-1255.93,1.66,false]],
  [60905879,[0,4,3780.47,2157.23,1.59,false]],
  [164356357,[4,6,762.74,642.08,1.96,false]],
  [115330957,[0,2,1582.23,1906.22,1.39,true]],
  [6178517,[3,5,2010.89,1219.95,1.89,false]],
  [163552849,[1,7,-987.42,-1579.69,1.91,false]],
  [162824576,[1,5,-689.73,-1257.13,2.04,false]],
  [115537723,[0,2,1506.34,294.14,2.10,false]]
])
export interface CourtArch {
  front:Point;back:Point;x:number;z:number;u:number;v:number
  // Signed axial offset per metre across each threshold or elbow seam.
  trim?:{start:number;end:number;innerStart:boolean;innerEnd:boolean;other?:Point}
  clearance?:number
  style?:'university'|'cafe'|'joint'|'lintel'
  length:number;half:number;grand:boolean;walkOnly:boolean;lavrov:boolean
}
export const courtArches=new WeakMap<Building,CourtArch>()

export function indexCourtArches(city:City){
  indexPoliakPassage(city)
  const roads=new Set([...surveys.values()].map(([road])=>road))
  const axes=new Map(city.roads.filter(r=>roads.has(r.id)).map(r=>[r.id,r.p]))
  // The surveyed path at 192 follows a shared wall. Both footprints
  // must admit the same capsule or the other half still blocks movement.
  const pair=city.buildings.filter(b=>b.id===112577396||b.id===769123812)
  const line=city.roads.find(r=>r.id===664585085)?.p
  for(const b of pair)courtArches.delete(b)
  if(line?.length===2&&pair.length===2&&pair.every(b=>line.every(([x,z])=>b.p.some(([a,c])=>x===a&&z===c)))){
    const [[a,c],[x,z]]=line,length=Math.hypot(a-x,c-z)
    for(const b of pair){
      const left=b.id===769123812
      courtArches.set(b,{style:'joint',front:b.p[left?10:0],back:b.p[left?8:2],x,z,
        u:(z-c)/length,v:(a-x)/length,length,half:2.27,walkOnly:false,grand:false,lavrov:false})
    }
  }
  for(const b of city.buildings){
    const survey=surveys.get(b.id),pin=mouths.get(b.id)
    if(!survey&&!pin)continue
    courtArches.delete(b)
    const [i,j,half]=pin?[pin[0],pin[1],pin[4]]:[survey![1],survey![2],survey![3]]
    const front=b.p[i],end=b.p.at(i-1),back=b.p[j],other=b.p.at(j-1)
    if(!front||!end||!back||!other)continue
    const w=Math.hypot(end[0]-front[0],end[1]-front[1])
    const u=(end[0]-front[0])/w,v=(end[1]-front[1])/w
    const along=([x,z]:Point)=>(x-front[0])*u+(z-front[1])*v
    const inward=([x,z]:Point)=>(x-front[0])*v-(z-front[1])*u
    const depthAt=(t:number)=>inward(back)+(inward(other)-inward(back))*(t-along(back))/(along(other)-along(back))
    // Limit skew across the opening itself, independently of facade length.
    if(!w||Math.abs(inward(other)-inward(back))*half>.13*(along(back)-along(other)))continue
    let mid:number
    if(pin){
      const point:Point=[pin[2],pin[3]]
      if(Math.abs(inward(point))>.15)continue
      mid=along(point)
    }else{
      const [road,,,,shift]=survey!,axis=axes.get(road)
      if(axis?.length!==2)continue
      // Average the two intersections to keep jambs square to the wall.
      // At 186 the opening shifts left to clear the mapped shop on the right.
      const [a,c]=axis,da=inward(a),dc=inward(c)
      const length=depthAt((along(a)+along(c))/2)
      if(Math.min(da,dc)>0||Math.max(da,dc)<length)continue
      mid=along(a)+(along(c)-along(a))*(length/2-da)/(dc-da)+shift
    }
    const length=depthAt(mid)
    const style=b.id===sobornyi153East?'lintel':b.id===60905932?'university':b.id===164367174?'cafe':undefined
    if(!(length>=(style==='cafe'||style==='lintel'?5:8)&&length<=23)||Math.min(mid,w-mid,along(back)-mid,mid-along(other))<half+(pin?.2:1))continue
    courtArches.set(b,{style,clearance:style==='lintel'?4.46:undefined,front,back,x:front[0]+mid*u,z:front[1]+mid*v,u,v,length,half,grand:b.id===steelId,
      walkOnly:pin?.[5]??false,lavrov:b.id===163559972||b.id===163559967})
  }
  indexRows(city,courtArches)
}

export function archBase(a:CourtArch,height:Elevation){
  const y=Math.max(height(a.x,a.z),height(a.x+a.v*a.length,a.z-a.u*a.length))
  return a.trim?.other?Math.max(y,height(...a.trim.other)):y
}

export function inCourtArch(arch:CourtArch,x:number,z:number,r:number,height:Elevation,y?:number){
  const dx=x-arch.x,dz=z-arch.z,depth=dx*arch.v-dz*arch.u
  const offset=dx*arch.u+dz*arch.v,side=Math.abs(offset)+r
  // A facade a few degrees off square still crosses the opening beyond
  // the axis depth. Keep the window open until a car body is fully clear.
  if(side>=arch.half)return false
  if(arch.trim){
    // Grow a skewed facade by the probe radius along its normal. The
    // elbow seam splits one opening, so neither leg may overrun it.
    const {start,end,innerStart,innerEnd}=arch.trim
    const near=innerStart?1e-6:r*Math.hypot(1,start)+.01
    const far=innerEnd?1e-6:r*Math.hypot(1,end)+.01
    if(depth<offset*start-near||depth>arch.length+offset*end+far)return false
  }else if(depth< -r-.3||depth>arch.length+r+.3)return false
  if(arch.style==='university'&&Math.abs(depth-.65)<r+.065)return false
  if(y===undefined)return !arch.walkOnly||r<.9
  // Only the chase camera can rise above the lintel. Leave room for
  // coffer beams and light fittings below the centre of the vault.
  if(arch.clearance)return y+r<archBase(arch,height)+arch.clearance-.19
  const rise=arch.style==='joint'?8.6:arch.style==='cafe'?6.2:arch.style==='university'?
    3.2+Math.sqrt(arch.half**2-side**2):arch.grand?4.46:3.34+1.12*Math.sqrt(1-(side/arch.half)**2)
  return y+r<archBase(arch,height)+rise-.24
}

// Shared by the mesh, collision and stair profile. Offsets are estimates
// from the avenue photographs, measured from the OSM passage centreline.
export const steelId=112577440
export const steelStair={landing:1.27,tread:.31,count:8,half:1.13,centre:5.07}
export const steelPiers=[3.29,6.85] as const
export const steelCeiling=8.12
export function steelBlocked(a:CourtArch,x:number,z:number,r:number){
  const dx=x-a.x,dz=z-a.z
  const along=Math.abs(dx*a.u+dz*a.v),out=dz*a.u-dx*a.v
  if(out>1.94+r||out< -r)return false
  for(const centre of steelPiers){
    if(Math.abs(along-centre)<.70+r)return true
  }
  return false
}
export function steelGround(a:CourtArch,x:number,z:number,base:number,height:Elevation){
  const dx=x-a.x,dz=z-a.z
  if(Math.abs(dx)>9||Math.abs(dz)>9)return base
  const {landing,tread,count,half,centre}=steelStair
  const out=dz*a.u-dx*a.v
  if(out<0||out>landing+tread*count||Math.abs(Math.abs(dx*a.u+dz*a.v)-centre)>half)return base
  // Blend the camera along the nosings, as at Sobornyi 186.
  const blend=Math.max(0,out-landing)/(count*tread)
  return Math.max(base,base*blend+(archBase(a,height)+1.02)*(1-blend))
}
