import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

/** Collects small solids of one colour each into a single mesh with vertex colours. */
export class PaintedKit{
  parts:T.BufferGeometry[]=[]
  add(g:T.BufferGeometry,x:number,y:number,z:number,tint:number,turn?:T.Euler){
    const part=g.index?g.toNonIndexed():g
    if(turn)part.applyMatrix4(new T.Matrix4().makeRotationFromEuler(turn))
    part.translate(x,y,z)
    const n=part.attributes.position.count,c=new T.Color(tint),colors=new Float32Array(3*n)
    for(let i=0;i<n;i++)c.toArray(colors,3*i)
    part.setAttribute('color',new T.BufferAttribute(colors,3))
    part.deleteAttribute('uv')
    this.parts.push(part)
  }
  box(x:number,y:number,z:number,l:number,h:number,w:number,tint:number,turn?:T.Euler){this.add(new T.BoxGeometry(l,h,w),x,y,z,tint,turn)}
  ball(x:number,y:number,z:number,a:number,b:number,c:number,tint:number,turn?:T.Euler,sides=14){
    this.add(new T.SphereGeometry(1,sides,Math.ceil(sides*.7)).scale(a,b,c),x,y,z,tint,turn)
  }
  /** Tapered limb between two points. */
  limb(a:readonly number[],b:readonly number[],ra:number,rb:number,tint:number,sides=10){
    const from=new T.Vector3(...a as [number,number,number]),d=new T.Vector3(...b as [number,number,number]).sub(from),l=d.length()
    const g=new T.CylinderGeometry(rb,ra,l,sides).translate(0,l/2,0)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
    this.add(g,from.x,from.y,from.z,tint)
  }
  cord(points:readonly (readonly [number,number,number])[],r:number,tint:number,segments=10){
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),segments,r,6,false),0,0,0,tint)
  }
  /** Solid of revolution about y through (x, z). Radii may be flattened along z. */
  turn(profile:readonly (readonly [number,number])[],x:number,z:number,tint:number,flat=1,sides=16){
    this.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),sides).scale(1,1,flat),x,0,z,tint)
  }
  finish(){return mergeGeometries(this.parts)!}
}
