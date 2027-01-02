import * as T from 'three'
import type {World} from './geography.ts'
import {key,size} from './grid.ts'
import type {Point} from './types.ts'

// Parallax-corrected cube sampling (Lagarde & Zanuttini 2012). Each street
// capture carries a box aligned to the nearest drivable street, walled by the
// facades measured around the probe. A ray from the shaded point is clipped
// at that box and the cube is read towards the hit, so facades on a car body
// line up with the street and slide as the car drives past them.
// Columns: min (u,y,v) and max relative to the probe, then (axis.x, axis.z, on).
export const probeBox=()=>({value:new T.Matrix3().set(0,0,0,0,0,0,0,0,0)})

const reach=90,floorMin=12,ceilMax=70
export const top=(b:{height?:number;levels?:number;guess?:number})=>b.height??(b.levels??b.guess??4)*3.1

function hit(o:Point,d:Point,walls:Set<{p:Point[]}>){
  let best=reach
  for(const w of walls)for(let i=0,j=w.p.length-1;i<w.p.length;j=i++){
    const a=w.p[j],b=w.p[i],ex=b[0]-a[0],ez=b[1]-a[1]
    const den=d[0]*ez-d[1]*ex
    if(Math.abs(den)<1e-9)continue
    const ax=a[0]-o[0],az=a[1]-o[1]
    const t=(ax*ez-az*ex)/den,s=(ax*d[1]-az*d[0])/den
    if(t>.05&&t<best&&s>=0&&s<=1)best=t
  }
  return best
}
const median=(v:number[])=>v.sort((a,b)=>a-b)[v.length>>1]

// Five parallel rays per side so one alley or arch does not open the wall.
export function measureBox(world:World,x:number,y:number,z:number,box:T.Matrix3){
  const walls=new Set<{p:Point[];height?:number;levels?:number}>()
  for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)
    for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++)
      for(const w of world.cells.get(key(i,j))?.walls??[])walls.add(w)
  const e=world.street(x,z,false,true).edge
  let ux=1,uz=0
  if(e){const l=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]);if(l>.01){ux=(e.b[0]-e.a[0])/l;uz=(e.b[1]-e.a[1])/l}}
  const vx=-uz,vz=ux
  const side=(dx:number,dz:number,px:number,pz:number,offsets:number[])=>
    median(offsets.map(k=>hit([x+px*k,z+pz*k],[dx,dz],walls)))
  const span=[-10,-5,0,5,10],lane=[-3,0,3]
  const v0=Math.max(2,side(-vx,-vz,ux,uz,span)),v1=Math.max(2,side(vx,vz,ux,uz,span))
  const u0=Math.max(8,side(-ux,-uz,vx,vz,lane)),u1=Math.max(8,side(ux,uz,vx,vz,lane))
  const ground=world.height(x,z)
  let roof=0
  for(const w of walls)roof=Math.max(roof,top(w))
  const ceil=Math.min(ceilMax,Math.max(floorMin,roof+4))
  box.set(-u0,u1,ux,ground-y-.03,ground+ceil-y,uz,-v0,v1,1)
}

// pos and ray in world space, center the probe position, strength 0..1.
// Outside the box the cube has no valid parallax, so the raw ray is kept.
export const boxProjection=`
  // A macro: vViewPosition is declared after this prelude.
  #define carWorld() (cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz)
  vec3 boxRay(vec3 pos,vec3 ray,vec3 center,mat3 box,float strength){
    if(box[2].z<.5)return ray;
    vec2 a=box[2].xy,b=vec2(-a.y,a.x);
    vec3 d=pos-center;
    vec3 p=vec3(dot(d.xz,a),d.y,dot(d.xz,b)),r=vec3(dot(ray.xz,a),ray.y,dot(ray.xz,b));
    if(any(lessThan(p,box[0]))||any(greaterThan(p,box[1])))return ray;
    vec3 safe=mix(vec3(-1e-4),vec3(1e-4),step(0.,r));
    r=mix(r,safe,step(abs(r),vec3(1e-4)));
    vec3 far=(mix(box[0],box[1],step(0.,r))-p)/r;
    float t=min(min(far.x,far.y),far.z);
    return normalize(mix(ray,normalize(d+t*ray),strength));
  }`
