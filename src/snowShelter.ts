import {isReleased,released} from './looseCars.ts'
import {key,size} from './grid.ts'
import {bayWidth,platform,shelterSize} from './platforms.ts'
import type {Point} from './types.ts'
import type {Cell,Edge,World} from './geography.ts'
import type {Shelter} from './places/place.ts'

// Four inward-facing edge equations and the vertical limits of each room.
// Typed arrays stay shared when Three clones its built-in material uniforms.
const capacity=8
export const stride=20
const planes=new Float32Array(capacity*stride)
export const snowRooms={value:planes}
// Rain binds its own roof count as `snowRule`. The one in snowCover.ts reaches
// every lit material and stays at rest in summer.
export const rainRule={value:new Float32Array(4)}
let source:World['rooms']|undefined,known=-1,loose=0
let roofs:Shelter[]=[],map:World|undefined
let lastX=Infinity,lastZ=Infinity,active=0

// Reuse the streamed map footprints instead of rendering a second depth pass.
// The fixed uniform budget goes to interiors first, then nearby roofs.
export type Cover=Shelter&{grade?:number}
/** Stop shelters, stair covers, decks and, unless told otherwise, parked cars,
 * nearest first. `pit` is how far a stair cover reaches below the pavement. */
export function streetRoofs(w:World,x:number,z:number,parked=true,pit=.4){
  const list:(Cover&{distance:number})[]=[],seen=new Set<Edge>(),details=new Set<Cell['details'][number]>()
  function add(cx:number,cz:number,u:number,v:number,l:number,d:number,floor:number,roof:number,grade=0){
    const distance=Math.hypot(Math.max(0,Math.abs((x-cx)*u+(z-cz)*v)-l),Math.max(0,Math.abs((z-cz)*u-(x-cx)*v)-d))
    if(distance>46)return
    const corner=(a:number,b:number):Point=>[cx+a*u-b*v,cz+a*v+b*u]
    list.push({distance,floor,roof,grade,corners:[corner(-l,-d),corner(l,-d),corner(l,d),corner(-l,d)]})
  }
  for(let i=Math.floor((x-56)/size);i<=Math.floor((x+56)/size);i++){
    for(let j=Math.floor((z-56)/size);j<=Math.floor((z+56)/size);j++){
      const cell=w.cells.get(key(i,j))
      if(!cell)continue
      for(const r of cell.details){
        if(details.has(r))continue
        if(!r.portal&&!r.shelterRoof&&r.kind!=='shelter'&&!(r.kind==='bus_stop'&&r.stop?.shelter))continue
        details.add(r)
        const [cx,cz]=r.p[0],a=r.angle??0,u=Math.cos(a),v=Math.sin(a)
        const spec=platform(r.id),offset=spec||r.portal||r.shelterRoof?0:.08
        const roof=r.portal??r.shelterRoof??(spec?{length:bayWidth*spec.bays,depth:2.16}:shelterSize(r))
        const y=w.height(cx,cz)
        add(cx-v*offset,cz+u*offset,u,v,roof.length/2,roof.depth/2,y-(r.portal?pit:.4),y+2.25)
      }
      for(const e of cell.edges){
        if(!e.r.bridge||!e.len||seen.has(e)||!w.bridges.has(e.r)&&!w.deckProfiles.has(e.r))continue
        seen.add(e)
        const [ax,az]=e.a,[bx,bz]=e.b,a=w.deck(e,0),b=w.deck(e,1)
        add((ax+bx)/2,(az+bz)/2,(bx-ax)/e.len,(bz-az)/e.len,e.len/2,e.r.w/2,Math.min(a,b)-80,a-.18,(b-a)/e.len)
      }
    }
  }

  // A car shields the ground, but its bonnet and roof still collect powder.
  const cars=parked&&w.cells.get(key(Math.floor(x/size),Math.floor(z/size)))?.parked||[]
  for(const car of cars){
    if(Math.hypot(car.x-x,car.z-z)>14||isReleased(car.x,car.z))continue
    const y=w.height(car.x,car.z)
    add(car.x,car.z,car.dx,car.dz,1.86,.79,y-.35,y+.41)
  }
  return list.sort((a,b)=>a.distance-b.distance)
}

export function nearbyRoofs(rooms:World['rooms']|undefined,x:number,z:number,world?:World){
  if(!rooms)return 0
  if(map!==world||source!==rooms||known!==rooms.size){
    map=world;source=rooms;known=rooms.size
    roofs=Array.from(rooms.values()).flatMap(room=>room.shelters??[])
  }else if(loose===released.size&&Math.abs(lastX-x)<6&&Math.abs(lastZ-z)<6)return active
  loose=released.size;lastX=x;lastZ=z
  const near=roofs.filter(({corners:[[cx,cz]]})=>Math.abs(cx-x)<=220&&Math.abs(cz-z)<=220)
  active=packRoofs(planes,world?[...near,...streetRoofs(world,x,z)]:near)
  return active
}

/** Write as many roofs as fit, in order, and return how many did. */
export function packRoofs(planes:Float32Array,covers:readonly Cover[]){
  const capacity=planes.length/stride
  let count=0,minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(const {corners,floor,roof,slope=0,grade} of covers){
    const start=count++*stride
    for(let i=0;i<4;i++){
      const [a,b]=corners[i],[c,d]=corners[(i+1)%4],[u,v]=corners[(i+2)%4]
      minX=Math.min(minX,a);minZ=Math.min(minZ,b);maxX=Math.max(maxX,a);maxZ=Math.max(maxZ,b)
      const scale=Math.sign((b-d)*(u-a)+(c-a)*(v-b))/Math.hypot(c-a,d-b)
      const nx=(b-d)*scale,nz=(c-a)*scale,k=start+4*i
      planes[k]=nx;planes[k+1]=nz;planes[k+2]=-nx*a-nz*b
    }
    planes[start+16]=floor-.25;planes[start+17]=roof-.025;planes[start+18]=slope;planes[start+19]=grade??0
    if(count===capacity)break
  }
  // Reuse unused components of the first four edge equations. Most
  // fragments lie outside the entire cluster of roofs, even on a busy street.
  if(count){
    planes[3]=minX-.05;planes[7]=minZ-.05;planes[11]=maxX+.05;planes[15]=maxZ+.05
  }
  return count
}

/** underRoof() below for the processor, over the roofs nearbyRoofs() found last. */
export const roofed=(x:number,y:number,z:number)=>beneath(planes,active,x,y,z)
export function beneath(planes:Float32Array,count:number,x:number,y:number,z:number){
  if(!count||x<planes[3]||z<planes[7]||x>planes[11]||z>planes[15])return false
  const gap=(k:number)=>x*planes[k]+z*planes[k+1]+planes[k+2]
  for(let k=0;k<count*stride;k+=stride){
    if(y<planes[k+16])continue
    const side=Math.min(gap(k),gap(k+8)),along=gap(k+12)
    if(Math.min(side,gap(k+4),along)>=-.015&&y<planes[k+17]+side*planes[k+18]+along*planes[k+19])return true
  }
  return false
}

export const roofShader=(capacity:number)=>`
uniform vec4 snowRule;
uniform vec4 snowRooms[${capacity*5}];
bool underRoof(vec3 p){
  if(snowRule.z<.5||p.x<snowRooms[0].w||p.z<snowRooms[1].w||
     p.x>snowRooms[2].w||p.z>snowRooms[3].w)return false;
  for(int i=0;i<int(snowRule.z);i++){
    int k=5*i;
    vec4 limits=snowRooms[k+4];
    if(p.y<limits.x||(p.y>=limits.y&&limits.z==0.&&limits.w==0.))continue;
    vec3 q=vec3(p.xz,1.);
    float side=min(dot(q,snowRooms[k].xyz),dot(q,snowRooms[k+2].xyz));
    float along=dot(q,snowRooms[k+3].xyz);
    float endGap=min(dot(q,snowRooms[k+1].xyz),along);
    if(min(side,endGap)>=-.015 && p.y<limits.y+side*limits.z+along*limits.w)return true;
  }
  return false;
}
`
export const snowShelter=roofShader(capacity)
