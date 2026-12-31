import {aristokratId,frame,plan,world as pavilion} from './aristokratPlan.ts'
import {archBase,courtArches,steelCeiling,type CourtArch} from './courtyardArchPlan.ts'
import {distance,key,nearest,size,type World} from './geography.ts'
import type {Player} from './motion.ts'
import {rows} from './passageRows.ts'
import {club} from './rossiyaPlan.ts'
import {galleryDepth,galleryEdge,roundHouseId} from './roundGallery.ts'
import {beneath,packRoofs,streetRoofs,stride,type Cover} from './snowShelter.ts'
import type {Building,Point} from './types.ts'

// Where poplar fluff must not fly: the roofs that stop rain, and every place
// inside a building a player can enter. The planes and the shader are those of
// snowShelter.ts. The list is separate, because fluff is seen three times
// farther than rain and has room for more roofs than the lit materials do.
const capacity=16
const planes=new Float32Array(capacity*stride)
export const fluffRooms={value:planes},fluffRule={value:new Float32Array(4)},fluffCapacity=capacity
// Seeds fade out 35 m away. The list is renewed after 6 m along either axis.
const reach=46,step=6

const crest=(a:CourtArch)=>a.clearance??(a.style==='joint'?8.6:a.style==='cafe'?6.2:
  a.style==='university'?3.2+a.half:a.grand?steelCeiling:4.46)
// A drive or a footway through a house. Skewed mouths follow the facade.
function archCover(a:CourtArch,w:World):Cover{
  const {x,z,u,v,half,length,trim}=a
  const at=(t:number,d:number):Point=>[x+t*u+d*v,z+t*v-d*u]
  const near=(t:number)=>at(t,t*(trim?.start??0)),far=(t:number)=>at(t,length+t*(trim?.end??0))
  return {corners:[near(-half),near(half),far(half),far(-half)],
    floor:Math.min(w.height(...at(0,0)),w.height(...at(0,length)))-.4,roof:archBase(a,w.height)+crest(a)}
}
/** The walks through and under one house. Room above a ceiling is masonry. */
export function walkCovers(b:Building,w:World){
  const arch=courtArches.get(b),list=(rows.get(b)??(arch?[arch]:[])).map(a=>archCover(a,w))
  if(b.id===aristokratId){
    const f=frame(b.p),{width,depth,eaves,apex}=plan,base=w.height(...pavilion(f,width/2,0))+.12
    list.push({corners:[pavilion(f,0,0),pavilion(f,0,depth),pavilion(f,width,depth),pavilion(f,width,0)],
      floor:base-.8,roof:base+eaves,slope:(apex-eaves)/(width/2+.2)})
  }else if(b.id===roundHouseId)for(let i=0;i<b.p.length;i++){
    const p=b.p[i],q=b.p[(i+1)%b.p.length]
    if(!galleryEdge(p,q))continue
    const l=Math.hypot(q[0]-p[0],q[1]-p[1]),u=(q[0]-p[0])/l,v=(q[1]-p[1])/l,y=w.height((p[0]+q[0])/2,(p[1]+q[1])/2)
    const inner=([x,z]:Point):Point=>[x-galleryDepth*v,z+galleryDepth*u]
    list.push({corners:[p,q,inner(q),inner(p)],floor:y-1.5,roof:y+4.5})
  }
  return list
}

/** The invented room behind a door, or the club. Neither is part of the map. */
function roomCover(p:Pick<Player,'room'|'inClub'|'y'>):Cover|undefined{
  if(p.room){
    const {door:{x,z,nx,nz},size:{left,right,back,roof},y,kind}=p.room
    const at=(a:number,e:number):Point=>[x+a*nz-e*nx,z-a*nx-e*nz]
    // The stairs of a hall go on above its ceiling.
    return {corners:[at(left,0),at(right,0),at(right,back),at(left,back)],floor:y,roof:y+roof+(kind==='hall'?1.4:0)}
  }
  if(!p.inClub)return
  const {x,z,halfWidth:w,halfDepth:d}=club
  return {corners:[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]],floor:p.y,roof:p.y+3.2}
}

function away({corners}:Cover,x:number,z:number){
  let gap=Infinity,side=0
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4]
    side+=Math.sign((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))
    gap=Math.min(gap,distance([x,z],nearest(x,z,a,b)))
  }
  return Math.abs(side)===4?0:gap
}
/** Every cover within reach of an eye, nearest first. */
export function coversAround(w:World,x:number,z:number){
  const list:(Cover&{distance:number})[]=streetRoofs(w,x,z,false,4.5),seen=new Set<Building>()
  const add=(cover:Cover)=>{
    const distance=away(cover,x,z)
    // The two halves of a shared drive describe the same opening.
    if(distance<reach&&!list.some(c=>c.corners.every(([a,b],i)=>a===cover.corners[i][0]&&b===cover.corners[i][1])))
      list.push({...cover,distance})
  }
  // The bare worlds of the browser checks have no rooms.
  for(const room of w.rooms?.values()??[])room.shelters?.forEach(add)
  for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)
    for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++)
      for(const b of w.cells.get(key(i,j))?.walls??[]){
        if(seen.has(b))continue
        seen.add(b)
        walkCovers(b,w).forEach(add)
      }
  return list.sort((a,b)=>a.distance-b.distance)
}

let map:World|undefined,behind:unknown,known=-1,lastX=Infinity,lastZ=Infinity
/** Renew the list for an eye. Cheap to call every frame. */
export function shelterFluff(w:World,x:number,z:number,p:Pick<Player,'room'|'inClub'|'y'>){
  const inside=p.room??p.inClub
  if(map===w&&behind===inside&&known===(w.rooms?.size??0)&&Math.abs(lastX-x)<step&&Math.abs(lastZ-z)<step)return
  map=w;behind=inside;known=w.rooms?.size??0;lastX=x;lastZ=z
  const around=coversAround(w,x,z),room=roomCover(p)
  if(room)around.unshift({...room,distance:0})
  fluffRule.value[2]=packRoofs(planes,around)
}
/** What the shader decides for a seed. */
export const fluffHidden=(x:number,y:number,z:number)=>beneath(planes,fluffRule.value[2],x,y-lift,z)
// The listed roofs end a little below the real eaves, as for rain.
export const lift=.25
