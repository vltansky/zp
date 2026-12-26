import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {doorOpenings} from './busDoors.ts'

// Inside of the Bogdan A092 family, after interior photographs of city buses
// for sale (docs/places/sobornyi-minibuses.md): dark rubber floor with raised
// seat platforms and metal nosings, grey side panels, a pale ceiling with a
// hatch, yellow handrails, the engine cover beside the driver. Sizes follow
// the donor shell, the layout of rails and curtains is an estimate.
const floor=.69,roof=2.43,wall=1.085
const rubber=0x2b2d2f,metal=0xb9bbb9,panel=0xb4b6b1,ceiling=0xe4e1d6,yellow=0xe0a51d,dark=0x1d1f21
const saloonRails={z:.4,y:2.27}

/** The donor shell is closed by a flat deck at sill height. Without it one looks down to the floor. */
export function openSaloon(source:T.BufferGeometry){
  const p=source.getAttribute('position'),index=source.index!
  const kept:number[]=[],v=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  const side=new T.Vector3(),other=new T.Vector3()
  for(let i=0;i<index.count;i+=3){
    const at=[0,1,2].map(k=>index.getX(i+k))
    at.forEach((n,k)=>v[k].fromBufferAttribute(p,n))
    const inside=v.every(a=>a.y>1.3&&a.y<1.6&&Math.abs(a.x)<3.42&&Math.abs(a.z)<1.07)
    if(inside&&Math.abs(side.subVectors(v[1],v[0]).cross(other.subVectors(v[2],v[0])).normalize().y)>.7)continue
    // The front wheel tub runs right across the aisle. Its ends stay in the arches.
    if(v.every(a=>a.y>.4&&a.y<1.05&&a.x>1.5&&a.x<2.8)&&v.some(a=>Math.abs(a.z)<.64))continue
    kept.push(...at)
  }
  const geometry=source.clone()
  geometry.setIndex(kept)
  return geometry
}

type Vec=[number,number,number]
function kit(){
  const parts:T.BufferGeometry[]=[],tint=new T.Color()
  const add=(g:T.BufferGeometry,color:number)=>{
    const flat=g.index?g.toNonIndexed():g,n=flat.getAttribute('position').count,c=new Float32Array(n*3)
    tint.setHex(color)
    for(let i=0;i<n;i++)tint.toArray(c,i*3)
    flat.setAttribute('color',new T.BufferAttribute(c,3))
    flat.deleteAttribute('uv')
    parts.push(flat)
    if(flat!==g)g.dispose()
  }
  const box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,color:number)=>
    add(new T.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),color)
  const from=new T.Vector3(),to=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3(0,1,0)
  const rod=(a:Vec,b:Vec,color=yellow,r=.017)=>{
    from.set(...a);to.set(...b);axis.subVectors(to,from)
    const g=new T.CylinderGeometry(r,r,axis.length(),7,1,true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()))
    add(g.translate((from.x+to.x)/2,(from.y+to.y)/2,(from.z+to.z)/2),color)
  }
  const build=()=>{
    const geometry=mergeGeometries(parts)
    for(const g of parts)g.dispose()
    return geometry
  }
  return {add,box,rod,build}
}

/** Sprinter and Ruta: trimmed sides, a pale ceiling and one rail, all inside both shells. */
export function van(){
  const {box,rod,build}=kit()
  box(-2.62,1.45,.608,.616,-.72,.72,rubber)
  for(const [side,x0,x1] of [[-1,-2.6,1.3],[1,-2.6,-.06]]){
    const z=side*.89
    box(x0,x1,.61,1.27,z-.006,z+.006,panel)
    box(x0,x1,1.26,1.285,z-.03,z+.03,0x4a4d4e)
    for(let x=x0+.8;x<x1-.2;x+=.8)box(x-.005,x+.005,.66,1.26,z-side*.01-.004,z-side*.01+.004,0x8d908c)
  }
  box(-2.6,1,2.29,2.3,-.79,.79,ceiling)
  for(const x of [-2,-1.2,-.4,.4]){
    box(x-.006,x+.006,2.286,2.291,-.78,.78,0xa9a79e)
    box(x+.25,x+.55,2.268,2.29,-.06,.06,0xfff8e4)
  }
  rod([-2.3,2.17,.28],[.9,2.17,.28]);for(const x of [-2.3,-1.2,-.1,.9])rod([x,2.17,.28],[x,2.29,.28],yellow,.012)
  rod([1.1,.61,.42],[1.1,2.29,.4])
  return build()
}

export function saloon(){
  const {add,box,rod,build}=kit()
  // Floor finish, seat platforms and their nosings.
  box(-3.42,3.3,floor,floor+.008,-1.05,1.05,rubber)
  for(const x of [-2.9,-2.2,-1.5,-.8,-.1,.6,1.3,2])for(const z of [-.2,0,.2])box(x,x+.62,floor+.008,floor+.012,z-.012,z+.012,0x45484a)
  const step=floor+.13
  for(const [x0,x1,side] of [[-3.4,2.22,-1],[-2.36,2.22,1]] as const){
    const z0=side<0?-1.08:.46,z1=side<0?-.46:1.08,lip=side*.46
    box(x0,x1,floor,step,z0,z1,0x3a3d3f)
    box(x0,x1,step-.014,step+.004,lip-.018,lip+.018,metal)
    box(side>0?x0-.006:x1-.01,side>0?x0+.01:x1+.006,step-.014,step+.004,z0,z1,metal)
  }
  // Lower side panels, broken at the doors on the kerb side.
  const spans=(side:number)=>{
    if(side<0)return [[-3.45,3.3]]
    const [[rear,rearWidth],[front,frontWidth]]=doorOpenings
    return [[rear+rearWidth/2+.02,front-frontWidth/2-.02]]
  }
  for(const side of [-1,1])for(const [x0,x1] of spans(side)){
    const a=side*wall,b=side*(wall+.016)
    box(x0,x1,floor,1.345,Math.min(a,b),Math.max(a,b),panel)
    box(x0,x1,1.335,1.365,Math.min(side*1.045,b),Math.max(side*1.045,b),0x4a4d4e)
    box(x0,x1,step+.1,step+.13,Math.min(side*1.065,b),Math.max(side*1.065,b),0x7d807e)
    for(let x=x0+.95;x<x1-.2;x+=.95)box(x-.006,x+.006,step,1.33,Math.min(side*1.08,b),Math.max(side*1.08,b),0x8d908c)
    // Short curtains tied back at the pillars.
    for(const x of [-1.42,-.72,.28,1.32])for(let k=0;k<3;k++){
      const u=x+k*.045,z=side*(1.035-.012*(k%2))
      box(u-.021,u+.021,1.62-.05*k,2.3,Math.min(z,z+side*.014),Math.max(z,z+side*.014),k%2?0x71323a:0x853c44)
    }
    rod([x0+.1,2.31,side*1.03],[x1-.1,2.31,side*1.03],metal,.007)
  }
  box(-3.46,-3.44,floor,1.345,-1.05,1.05,panel)
  // Ceiling, seams, hatch and two rows of lamps.
  box(-3.4,3.05,roof,roof+.012,-1,1,ceiling)
  for(const x of [-2.6,-1.75,.4,1.25,2.1])box(x-.007,x+.007,roof-.004,roof,-.98,.98,0xa9a79e)
  box(-1.18,-.22,roof-.022,roof,-.42,.42,0xbdbbb2)
  box(-1.12,-.28,roof-.03,roof-.02,-.36,.36,0xefece2)
  box(-.76,-.64,roof-.055,roof-.03,-.06,.06,dark)
  for(const side of [-1,1])for(const x of [-2.6,-1.55,.35,1.4,2.4])
    box(x-.2,x+.2,roof-.03,roof,side*.66-.06,side*.66+.06,0xfff8e4)
  // Handrails: two along the ceiling, uprights by the seats and doors.
  const {z:rail,y:high}=saloonRails
  for(const side of [-1,1]){
    rod([-3.2,high,side*rail],[2.3,high,side*rail])
    for(const x of [-3.2,-2.1,-1,.1,1.2,2.3])rod([x,high,side*rail],[x,roof,side*rail],yellow,.012)
  }
  for(const x of [1.52,-.18,-1.88])rod([x,step,-.47],[x,high,-rail])
  for(const x of [.67,-1.05])rod([x,step,.47],[x,high,rail])
  // Guards beside both doors.
  for(const x of [2.3,-2.36]){
    rod([x,floor,.47],[x,high,.4])
    rod([x,1.5,.47],[x,1.5,1.05])
    rod([x,.98,.47],[x,.98,1.05])
    box(x-.008,x+.008,step+.02,.96,.49,1.07,0x8f9493)
  }
  // Screen behind the driver with the notices every route pinned to it.
  const screen=2.24
  box(screen-.012,screen+.012,floor,1.38,-1.07,-.2,panel)
  for(const z of [-1.05,-.2])rod([screen,floor,z],[screen,roof,z])
  rod([screen,1.95,-1.05],[screen,1.95,-.2])
  rod([screen,1.4,-1.05],[screen,1.4,-.2])
  for(const [z,y,w,h,c] of [[-.84,1.55,.21,.3,0xf4f2ea],[-.58,1.58,.19,.27,0xf0df8a],[-.36,1.5,.2,.28,0xf4f2ea]]){
    box(screen-.014,screen-.01,y,y+h,z-w/2,z+w/2,c)
    for(let k=0;k<6;k++)box(screen-.017,screen-.013,y+h-.06-k*.034,y+h-.048-k*.034,z-w*.38,z+w*(k%3?.38:.16),0x5b5b58)
  }
  box(3.345,3.375,floor,1.37,.4,1.1,0x4a4d4e)
  // Boxed wheel arches between the platforms and the side panels.
  for(const x of [2.17,-1.35])for(const side of [-1,1]){
    const a=side*.655,b=side*1.09
    box(x-.54,x+.54,floor,1.02,Math.min(a,b),Math.max(a,b),0x55585a)
  }
  // Dashboard under the windscreen.
  box(3.02,3.4,floor,1.36,-1,.42,0x35383a)
  box(2.97,3.4,1.34,1.39,-1.02,.45,0x26282a)
  box(2.985,3.02,1.13,1.33,-.82,-.36,0x17191b)
  for(const z of [-.7,-.48])add(new T.CylinderGeometry(.075,.075,.012,14).rotateZ(Math.PI/2).translate(2.98,1.24,z),0xd9dcdb)
  // Engine cover, steering wheel, change tray and lever.
  box(2.42,3.1,floor,1.08,-.22,.26,0x3b3e40)
  box(2.46,3.06,1.08,1.13,-.18,.22,0x4d5153)
  box(2.55,2.78,1.13,1.16,-.1,.14,0x8c6a3f)
  rod([2.93,1.1,-.24],[2.86,1.36,-.25],dark,.012)
  const wheel=new T.TorusGeometry(.215,.017,6,20).rotateY(Math.PI/2).rotateZ(-.95).translate(2.9,1.42,-.59)
  add(wheel,dark)
  rod([2.9,1.42,-.59],[3.08,1.28,-.59],dark,.03)
  for(const a of [0,2.1,4.2]){
    const z=.205*Math.sin(a),h=.205*Math.cos(a)
    rod([2.9,1.42,-.59],[2.9+h*Math.sin(.95),1.42+h*Math.cos(.95),-.59+z],dark,.012)
  }
  return build()
}
