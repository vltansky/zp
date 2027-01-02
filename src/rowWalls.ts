import {Face,type Batches,type Vertex} from './masonry.ts'
import {ceilingStrip} from './porchLights.ts'
import {archBase} from './courtyardArchPlan.ts'
import type {RowArch} from './passageRows.ts'
import type {Elevation} from './types.ts'
import type {Mouth} from './courtyardArch.ts'
import {curve} from './april.ts'

type Lod=0|1|2
const sand=0xd5b397,light=0xf0dfc7,iron=0x463a36

// Clip each wall independently. An endpoint often sits on a vertex, so
// exactly half of a mouth can belong to the next wall of the same wing.
export function rowCuts(f:Face,arches:RowArch[],grade:Elevation){
  const result:Mouth[]=[]
  for(const a of arches){
    const dot=f.u*a.u+f.v*a.v
    if(Math.abs(dot)<(a.trim?.8:.9))continue
    const front=dot>0,d=front?0:a.length
    if(a.trim&&(front?a.trim.innerStart:a.trim.innerEnd))continue
    const dx=a.x+a.v*d-f.x,dz=a.z-a.u*d-f.z
    if(Math.abs(dx*f.v-dz*f.u)>.37)continue
    const mid=(dx*a.u+dz*a.v)/dot,half=a.half/Math.abs(dot)
    const l=Math.max(0,mid-half),r=Math.min(f.length,mid+half)
    if(l+.002>=r)continue
    result.push({x:(l+r)/2,half:(r-l)/2,front,ceiling:archBase(a,grade)+a.clearance,grand:false,spans:[]})
  }
  // A single ordered pass owns all solid intervals between openings.
  result.sort((a,b)=>a.x-b.x)
  if(result.length){
    let prev=0
    for(const m of result){
      const end=m.x-m.half
      if(end>prev+.001)result[0].spans.push([(prev+end)/2,end-prev])
      prev=m.x+m.half
    }
    if(f.length>prev+.001)result[0].spans.push([(prev+f.length)/2,f.length-prev])
  }
  return result
}

// Compare a window sill or balcony slab with the lintel, not the whole
// storey. Stair lights over the former door are shortened at the lintel.
export function intersectsFootway(m:Mouth,x:number,floor:number,j:number,rise:number,door:boolean,balcony:boolean){
  const half=door&&!j?1.34:balcony&&j?1.6:1.1
  const low=door&&!j?floor:balcony&&j?floor+.08:floor+rise*.33-.15
  return Math.abs(x-m.x)<m.half+half&&low<m.ceiling
}

function axisFace(b:Batches,a:RowArch){
  return new Face([a.x-a.u*a.half,a.z-a.v*a.half],[a.x+a.u*a.half,a.z+a.v*a.half],b)
}
// Sky visibility falls as both openings recede. Sample it on the surface,
// not per camera, to keep the two directions and the LOD transitions alike.
function exposure(d:number,length:number,height:number){
  const end=Math.max(0,Math.min(d,length-d))
  return .26+.74/(1+Math.pow(2.4*end/height,2))
}

function lining(f:Face,r:number,len:number,y:number,h:number,side:number,lod:Lod,stone:boolean){
  const finish=f.batches.stucco,base=f.batches.basement
  const n=lod===0?Math.ceil(len/1.3):4
  const x=r+side*(r-.008)
  function panel(a:number,b:number,low:number,high:number,d:number,c:number,bottom:number,top:number){
    const buf=d?base:finish
    function vertex(z:number,level:number,shade:number){
      f.vertex(buf,[x-side*d,y+level,-z],c,z/2.35,level/2.35,shade*exposure(z,len,h))
    }
    vertex(a,low,bottom);vertex(b,low,bottom);vertex(b,high,top);vertex(a,high,top)
    buf.quad()
  }
  for(let i=0;i<n;i++){
    const a=len*(side<0?i:i+1)/n,b=len*(side<0?i+1:i)/n
    const tone=stone?0xd5baa0:0xb9aa96
    panel(a,b,.756,1.38,0,tone,.54,.86)
    panel(a,b,1.38,h-.43,0,tone,.86,.71)
    panel(a,b,h-.43,h,0,tone,.71,.31)
    panel(a,b,-1,.73,.019,0xa18d7e,.22,.94)
  }
  if(lod)return
  // Use the existing paint and weathering maps, without placing a new
  // obstacle on the walkway or moving the collision walls.
  const at=(z:number):[number,number]=>[f.x+f.u*x+f.v*z,f.z+f.v*x-f.u*z]
  const wall=new Face(at(side<0?0:len),at(side<0?len:0),f.batches)
  for(let i=0;i<4;i++)wall.patina(len*(i+.5)/4,y+.75,len*.251,h-.76,.004,i)
  for(let i=0;i<Math.ceil(len/1.28);i++)wall.panel(i*1.28,y-.45,.012,1.16,.021,0x372f2b)
  wall.panel(len/2,y+.363,len,.014,.021,0x423732)
  wall.panel(len/2,y+.815,len,.017,.009,0x69574c)
  if(!stone)return
  for(const at of [.28,len-.28])wall.panel(at,y+.8,.023,h-.81,.012,0x826c5e)
  for(let d=1;d<len;d+=2.6){
    const u=side<0?d:len-d
    wall.box(u,y+h-.32,.241,.218,.093,.104,0x827262,true)
    wall.box(u,y+h-.18,.319,.113,.144,.155,0xac907a,true)
  }
}

function passageFloor(f:Face,a:RowArch,grade:Elevation,lod:Lod){
  const {half:r,length:len}=a,buf=f.batches.basement
  const lanes=[-r,-r+.18,0,r-.18,r]
  function point(x:number,d:number){
    const y=yAt(x,d)-.005
    const weight=Math.abs(x)===r?.42:1
    f.vertex(buf,[x+r,y,-d],0xe1d9d1,x/1.83,d/1.83,weight*exposure(d,len,a.clearance))
  }
  const count=Math.ceil(len)
  for(let i=0;i<count;i++){
    const a=i*len/count,b=(i+1)*len/count
    for(let j=1;j<lanes.length;j++){
      const l=lanes[j-1],right=lanes[j]
      point(l,a);point(right,a);point(right,b);point(l,b);buf.quad()
    }
  }
  if(lod||!a.walkOnly)return
  for(let i=1;i<count;i++){
    const d=i*len/count
    for(const s of [-1,1]){
      const start:Vertex=[r,yAt(0,d),-d],end:Vertex=[r+s*r,yAt(s*r,d),-d]
      const [l,t]=s===1?[start,end]:[end,start]
      f.poly(l,t,[t[0],t[1],-d-.013],[l[0],l[1],-d-.013],0x534e4b)
    }
  }
  function yAt(x:number,d:number){
    return grade(a.x+x*a.u+d*a.v,a.z+x*a.v-d*a.u)+.074
  }
}

// Horizontal slices stay joined even where the path turns. Interpolate
// both jamb depths independently so no beam projects from a slanting wall.
function footwayLining(f:Face,a:RowArch,y:number,lod:Lod){
  const {half:r,length:len,clearance:h}=a,{start,end,innerStart,innerEnd}=a.trim!
  const n=lod===0?Math.ceil(len):4
  const depth=(x:number,t:number)=>start*x*(1-t)+(len+end*x)*t
  const shade=(t:number)=>exposure((innerStart?len:0)+t*len,(innerStart||innerEnd?2:1)*len,h)
  for(let i=0;i<n;i++){
    const t=i/n,u=(i+1)/n
    for(const x of [-r,r]){
      const first=x<0?t:u,last=x<0?u:t
      for(const base of [false,true]){
        const buf=base?f.batches.basement:f.batches.stucco,colour=base?0x857f78:0xc5bfb3
        const low=base?-2:.7,high=base?.7:h
        for(const [s,level] of [[first,low],[last,low],[last,high],[first,high]]){
          const d=depth(x,s)
          f.vertex(buf,[x+r,y+level,-d],colour,d/2.4,level/2.4,shade(s)*(level===h?.58:.85))
        }
        buf.quad()
      }
    }
    const roof=f.batches.stucco
    for(const [x,s] of [[-r,t],[-r,u],[r,u],[r,t]]){
      const d=depth(x,s)
      f.vertex(roof,[x+r,y+h,-d],0xb0aaa1,x/2.4,d/2.4,shade(s)*.62)
    }
    roof.quad()
  }
}

export function rowLining(b:Batches,a:RowArch,id:number,grade:Elevation,lod:Lod){
  const f=axisFace(b,a),r=a.half,len=a.length,y=archBase(a,grade),h=a.clearance
  if(a.trim){
    if(!a.walkOnly&&a.paved)passageFloor(f,a,grade,lod)
    return footwayLining(f,a,y,lod)
  }
  const cinema=id===680080215,clock=id===92417267,hospital=id===113560155,utility=h<4.1
  const stone=utility?0x979189:clock?0xd8bea2:sand
  const spring=cinema?h-r:h
  for(const side of [-1,1]){
    const x=r+side*(r+.07)
    f.box(x,y-2,.14,spring+2,.15,len+.3,utility?0x7d736a:0xa78a74,true)
    f.box(x,y-1.2,.17,1.93,.18,len+.36,0x594d45,true)
    f.box(x,y+.71,.19,.064,.18,len+.36,stone,true)
    if(lod!==2)lining(f,r,len,y,spring,side,lod,clock||cinema)
    if(hospital||clock)continue
    for(const z of [.16,-len+.13]){
      f.box(x,y-1,.34,spring+1,z,.3,stone,true)
      f.box(x,y+spring-.2,.46,.2,z+.084,.48,light,true)
      if(!lod&&!utility)for(let j=0;j<spring-.9;j+=.39)f.box(x,y+.76+j,.36,.021,z+.02,.34,iron,true)
    }
  }
  if(cinema){
    const arc=(i:number,d:number,rad=r):Vertex=>{
      const t=i*Math.PI/24
      return [r-rad*Math.cos(t),y+spring+rad*Math.sin(t),d]
    }
    for(let i=0;i<24;i++){
      f.poly(arc(i,.16),arc(i,-len-.14),arc(i+1,-len-.14),arc(i+1,.16),0x816550)
      for(const d of [.17,-len-.16]){
        const p=arc(i,d),q=arc(i+1,d)
        const t:Vertex=[q[0],y+h,d],s:Vertex=[p[0],y+h,d]
        if(d>0)f.poly(p,q,t,s,stone)
        else f.poly(s,t,q,p,stone)
      }
      if(lod!==2)for(let d=0;d<len;d+=2.4)
        f.poly(arc(i,d*-1,r-.045),arc(i,-d-.12,r-.045),arc(i+1,-d-.12,r-.045),arc(i+1,-d,r-.045),sand)
    }
    curve(f,r,y+spring,r+.12,.26,.25,light)
    curve(f,r,y+spring,r+.32,.28,.096,iron)
    f.box(r,y+h-.19,.42,.62,.4,.51,light,true)
  }else{
    f.box(r,y+h,2*r+.04,.13,.11,len+.24,0x8d7b69,true)
    if(!hospital&&!clock)for(const d of [.32,-len+.12]){
      f.box(r,y+h,2*r+.62,.19,d,.46,stone,true)
      f.box(r,y+h+.17,2*r+.81,.097,d+.04,.54,light,true)
      // Keystone proud of both bands, so no face shares their planes.
      if(a.paved)f.box(r,y+h-.21,.34,.58,d+.07,.6,light,true)
    }
  }
  if(lod!==2){
    for(let d=1;d<len;d+=2.6){
      if(!cinema)f.box(r,y+h-.11,2*r,.12,-d,.23,stone,true)
      f.box(r,y+h-.18,.64,.088,-d,.26,iron,true)
      f.lightStrip(r,y+h-.16,.49,.044,.004-d,0xffdc99)
      b.plain.porches.push(ceilingStrip(f,r,y+h-.19,-d-.13))
    }
  }
  if(cinema||clock||a.paved)passageFloor(f,a,grade,lod)
}
