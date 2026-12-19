import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {coat} from './carFinish.ts'

// colour, roughness, metalness, clear layer, lens fluting
export type Finish=readonly [number,number,number,number,number]
export const finishes={
  chrome:[0xe6e7e4,.05,1,0,0],
  steel:[0xb4b5b2,.3,.86,0,0],
  silver:[0xa9aaa6,.42,.45,.5,0],
  alloy:[0xc3c6c9,.24,.8,.6,0],
  tyre:[0x1b1b1c,.93,0,0,0],
  tread:[0x141414,.97,0,0,0],
  rubber:[0x19191a,.82,0,.12,0],
  plastic:[0x1f2022,.6,0,.35,0],
  void:[0x050505,1,0,0,0],
  mirror:[0xdfe6ea,.02,1,1,0],
  headlamp:[0xeceee9,.06,.86,1.3,1],
  fog:[0xe9dfae,.06,.8,1.3,1],
  amber:[0xf27a12,.12,.5,1.3,1],
  red:[0xb3100c,.12,.5,1.3,1],
  white:[0xd9dcd8,.1,.6,1.3,1]
} as const satisfies Record<string,Finish>
export type FinishName=keyof typeof finishes

let shared:T.MeshStandardMaterial|undefined
// One material carries every fitting. It must exist before reflectCars runs.
export function fittingMaterial(){
  if(!shared){
    shared=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0,side:T.DoubleSide})
    shared.name='Fittings'
    coat(shared,'fitting')
  }
  return shared
}

export function finished(g:T.BufferGeometry,look:FinishName|Finish){
  const [color,rough,metal,clear,flute]=typeof look==='string'?finishes[look]:look
  const out=g.index?g.toNonIndexed():g
  const n=out.attributes.position.count,c=new T.Color(color)
  const colors=new Float32Array(n*3),finish=new Float32Array(n*4)
  for(let i=0;i<n;i++){
    c.toArray(colors,i*3)
    finish.set([rough,metal,clear,flute],i*4)
  }
  out.setAttribute('color',new T.BufferAttribute(colors,3))
  out.setAttribute('finish',new T.BufferAttribute(finish,4))
  for(const name of Object.keys(out.attributes))if(!['position','normal','color','finish'].includes(name))out.deleteAttribute(name)
  return out
}

// Give a part of an imported model a real finish in place of its flat colour.
export function refit(mesh:T.Mesh,look:FinishName|Finish){
  mesh.geometry=mergeVertices(finished(mesh.geometry,look))
  mesh.material=fittingMaterial()
  mesh.castShadow=mesh.receiveShadow=true
}

export class Fittings{
  private readonly parts:T.BufferGeometry[]=[]
  add(g:T.BufferGeometry,look:FinishName|Finish){this.parts.push(finished(g,look));return this}
  box(look:FinishName|Finish,x:number,y:number,z:number,w:number,h:number,d:number,r=0,tilt=0){
    const g=r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.01,h/2.01,d/2.01)):new T.BoxGeometry(w,h,d)
    return this.add(g.rotateX(tilt).translate(x,y,z),look)
  }
  // Profiles are [radius, depth] pairs. Depth grows towards the viewer.
  turn(look:FinishName|Finish,profile:readonly (readonly [number,number])[],place:T.Matrix4,segments=40){
    const g=new T.LatheGeometry(profile.map(([r,d])=>new T.Vector2(r,d)),segments).rotateX(Math.PI/2)
    return this.add(g.applyMatrix4(place),look)
  }
  // A sealed-beam lamp: chrome ring, dark gap and a domed fluted lens.
  round(x:number,y:number,z:number,r:number,forward:1|-1,look:FinishName='headlamp'){
    const at=new T.Matrix4().makeRotationY(forward>0?0:Math.PI).setPosition(x,y,z)
    this.turn('chrome',[[r*1.02,-.03],[r*1.2,-.03],[r*1.21,-.004],[r*1.16,.012],[r*1.07,.012],[r*1.01,.002],[r*1.0,-.012]],at)
    const dome:[number,number][]=[]
    for(let i=0;i<=8;i++){const t=i/8;dome.push([r*1.01*Math.sin(t*Math.PI/2),-.006+.02*Math.cos(t*Math.PI/2)])}
    return this.turn(look,dome.reverse(),at)
  }
  // A moulded lamp unit with a dark seat, so the lens is never flush.
  lens(look:FinishName,x:number,y:number,z:number,w:number,h:number,forward:1|-1,bezel:FinishName='plastic',depth=.026,turned=0){
    const seat=new RoundedBoxGeometry(w+.014,h+.014,depth,2,.008).rotateY(turned).translate(x,y,z)
    const face=new RoundedBoxGeometry(w,h,depth,3,.01).translate(0,0,forward*.008).rotateY(turned).translate(x,y,z)
    return this.add(seat,bezel).add(face,look)
  }
  geometry(){return mergeVertices(mergeGeometries(this.parts))}
  mesh(name='Fittings'){
    const mesh=new T.Mesh(this.geometry(),fittingMaterial())
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}
