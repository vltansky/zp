import {markDoor} from './doorways.ts'
import {fittedEave} from './roofBounds.ts'
import {sheetTone} from './buildingStyle.ts'
import {clearThreshold,entryOffsets} from './stairBays.ts'
import {Face,hash,type Batches} from './masonry.ts'
import type {WallScope} from './wallScope.ts'
import type {Point} from './types.ts'

type Lod=0|1|2
type Occupied=(x:number,z:number,r:number)=>boolean

// A mapped apartment door fits a return too short for a window bay.
// At a split straight wall the jamb can continue onto the prior face.
export function shortWallEntries(f:Face,{building,type,id,openings,elevation}:WallScope,ring:Point[],edge:number){
  if(!building.entrances?.length||(type!=='apartments'&&type!=='residential'))return
  for(const at of entryOffsets(f,openings)){
    if(f.length-at<.91)continue
    if(at<.91){
      const prev=ring[(edge+ring.length-1)%ring.length]
      const dx=f.x-prev[0],dz=f.z-prev[1],along=dx*f.u+dz*f.v
      if(along+at<.91||Math.abs(dx*f.v-dz*f.u)>.01*along)continue
    }
    const ground=elevation(f.x+at*f.u,f.z+at*f.v)
    f.box(at,ground+.08,1.81,2.37,.17,.18,0x817761)
    f.pane(at,ground+.14,1.6,2.23,.19,id%2+12)
  }
}

// Pick a single existing window bay on a long wall. Never invent a second
// entrance on the opposite side or place a step against a neighbouring house.
export function compactDoor(ring:Point[],occupied?:Occupied){
  let best=0,point:Point|undefined
  for(const [i,[x,z]] of ring.entries()){
    const [a,c]=ring[(i+1)%ring.length],w=Math.hypot(a-x,c-z)
    if(w<3.44||w<=best)continue
    const n=Math.floor(w/3.44)
    for(const j of [Math.floor(n/2),0,n-1]){
      const t=(j+.5)/n,p:Point=[x+t*(a-x),z+t*(c-z)]
      if(occupied?.(p[0]-(c-z)/w,p[1]+(a-x)/w,.63))continue
      if(!clearThreshold(...p,(a-x)/w,(c-z)/w,occupied))continue
      best=w
      point=p
      break
    }
  }
  return point
}

// Include shallow returns under the eaves. A deep notch is a real courtyard,
// so never span it with the oriented bounding rectangle.
export function domesticRoof(b:Batches,ring:Point[],top:number,id:number,lod:Lod,wall=0xd9d3c4){
  const sides=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  const axis=sides.reduce((a,f)=>f.length>a.length?f:a)
  const {x,z,u,v}=axis
  const along=ring.map(([a,c])=>(a-x)*u+(c-z)*v)
  const inset=ring.map(([a,c])=>(a-x)*v-(c-z)*u)
  const lo=Math.min(...along),hi=Math.max(...along),near=Math.min(...inset),far=Math.max(...inset)
  const w=hi-lo,d=far-near
  const area=Math.abs(ring.reduce((sum,[a,c],i)=>{
    const p=ring[(i+1)%ring.length]
    return sum+a*p[1]-c*p[0]
  },0))*.5
  if(w<3.2||d<3.1||area<w*d*.868)return false
  const at=(s:number):Point=>[x+u*s+v*near,z+v*s-u*near]
  const f=new Face(at(lo),at(hi),b)
  // Most old houses in the private districts carry a plain gable of weathered
  // asbestos sheet; painted sheet and hipped roofs are the minority. The shares
  // are an estimate from street photographs (docs/places/home-survey.md).
  const gable=hash(id+131)<.68
  const y=top+.021,h=Math.min(d*(gable?.33:.252),gable?2.9:2.34),mid=-d/2
  const color=sheetTone(id)
  const hip=gable?0:Math.min(w*.417,d*(hash(id+97)>.6?.23:.43))
  const eave=fittedEave(ring,f,d,hip,.22)
  if(eave===undefined)return 'flat'
  const back=-d-eave,front=eave,left=-eave,right=w+eave
  const start=gable?left:hip,end=gable?right:w-hip
  f.poly([left,y,front],[right,y,front],[end,y+h,mid],[start,y+h,mid],color)
  f.poly([right,y,back],[left,y,back],[start,y+h,mid],[end,y+h,mid],color,.79)
  if(gable){
    // The triangle stands on the wall line; the sheets overhang it.
    const face=hash(id+17)>.6?0x80705c:wall
    f.poly([0,y,-d],[0,y,0],[0,y+h,mid],[0,y+h,mid],face,.86)
    f.poly([w,y,0],[w,y,-d],[w,y+h,mid],[w,y+h,mid],face,.94)
  }else{
    f.poly([left,y,back],[left,y,front],[hip,y+h,mid],[hip,y+h,mid],color,.72)
    f.poly([right,y,front],[right,y,back],[w-hip,y+h,mid],[w-hip,y+h,mid],color,.9)
  }
  const chimney=w*(hash(id+9)>.5?.36:.64)
  f.box(chimney,y,.55,h+.485,mid+.06,.599,0xa37253,true)
  if(lod<2){
    f.box(chimney,y+h+.48,.675,.103,mid+.125,.723,0x524e47,true)
    f.box(w/2,y+h-.036,end-start+.11,.074,mid+.068,.136,0x665b4a,true)
    for(const side of sides)side.box(side.length/2,top-.12,side.length+.395,.126,.205,.243,0x685c50)
  }
  return true
}

export function domesticEntry(f:Face,x:number,ground:number,lod:Lod,seed:number){
  const painted=hash(seed)>.36?0x4e655d:0x714c35
  const y=ground+.145
  markDoor(f,'home',x,y)
  f.panel(x,y-.063,1.265,2.304,.139,0x383432)
  f.pane(x,y,1.046,2.11,.16,12,0xa39d8b)
  if(lod===2)return
  f.box(x,ground-.187,1.44,.307,.598,.621,0x91887c)
  f.box(x,y+2.263,1.74,.083,.737,.77,painted)
  for(const k of [-1,1])f.box(x+k*.568,y-.02,.098,2.188,.202,.212,painted)
  if(lod)return
  for(const k of [-1,1])f.box(x+k*.494,y+2.15,.059,.134,.657,.689,0x4e483e)
  f.box(x-.341,y+.977,.055,.145,.244,.091,0xa49e8e)
  f.patina(x,y+.116,.912,.624,.167,2)
}
