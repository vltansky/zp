import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {coat} from './carFinish.ts'

// colour, roughness, metalness, clear layer, lens fluting
export type Finish=readonly [number,number,number,number,number]
const finishes={
  chrome:[0xe6e7e4,.05,1,0,0],
  steel:[0xb4b5b2,.24,.9,0,0],
  silver:[0x929390,.42,.45,.5,0],
  alloy:[0xc3c6c9,.19,.85,.6,0],
  // A gilded maker's plate.
  gold:[0xd6a53a,.3,.45,.6,0],
  // Wheels of the sixties, brushed over by the owner.
  ivory:[0xcfc8b2,.42,0,.6,0],
  tyre:[0x1b1b1c,.93,0,0,0],
  tread:[0x141414,.97,0,0,0],
  rubber:[0x19191a,.82,0,.12,0],
  plastic:[0x1f2022,.6,0,.35,0],
  // Unpainted bumpers and grilles, bleached by a few summers.
  bumper:[0x303335,.7,0,.12,0],
  pipe:[0x4a443d,.62,.55,0,0],
  void:[0x050505,1,0,0,0],
  mirror:[0xdfe6ea,.02,1,1,0],
  headlamp:[0xeceee9,.06,.86,1.3,1],
  // A reflector bowl set into a square housing.
  housed:[0xe6e8df,.07,.8,1.3,3],
  fog:[0xe9dfae,.06,.8,1.3,1],
  amber:[0xf27a12,.12,.5,1.3,1],
  // Turn signals at the front: thin plastic, paler than the tail lamps.
  flasher:[0xff9a2e,.2,.12,1.3,1],
  red:[0xb3100c,.12,.5,1.3,1],
  white:[0xd9dcd8,.1,.6,1.3,1],
  // A clear cover over several bowls, and a smoked turn signal.
  lens:[0xdcdfdc,.1,.84,1.3,0],
  smoke:[0xaaa299,.14,.5,1.3,1],
  // The blackened bowl behind one clear cover.
  bezel:[0x14171a,.1,.25,1.3,0]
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

// Primitives keep the index they are built with: welding every vertex of
// every fitting again added a third of a second to the first load.
function finished(g:T.BufferGeometry,look:FinishName|Finish){
  const [color,rough,metal,clear,flute]=typeof look==='string'?finishes[look]:look
  let out=new T.BufferGeometry().setIndex(g.index)
  for(const name of ['position','normal'])out.setAttribute(name,g.getAttribute(name))
  if(!g.index)out=mergeVertices(out)
  const n=out.attributes.position.count,c=new T.Color(color)
  const colors=new Float32Array(n*3),finish=new Float32Array(n*4)
  for(let i=0;i<n;i++){
    c.toArray(colors,i*3)
    finish[i*4]=rough;finish[i*4+1]=metal;finish[i*4+2]=clear;finish[i*4+3]=flute
  }
  return out.setAttribute('color',new T.BufferAttribute(colors,3)).setAttribute('finish',new T.BufferAttribute(finish,4))
}

// Give a part of an imported model a real finish in place of its flat colour.
// Its parts may share one large vertex buffer, so take only the used vertices.
export function refit(mesh:T.Mesh,look:FinishName|Finish){
  mesh.geometry=finished(mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry,look)
  mesh.material=fittingMaterial()
  mesh.castShadow=mesh.receiveShadow=true
}

// A lens face with the normals of a shallow dome, so the shader can place a
// reflector behind it.
function lensFace(w:number,h:number,bulge:number){
  const g=new T.PlaneGeometry(w,h,10,8),at=g.attributes.position,n=g.attributes.normal
  for(let i=0;i<at.count;i++){
    const u=at.getX(i)*2/w,v=at.getY(i)*2/h,edge=Math.max(Math.abs(u),Math.abs(v))**6
    at.setZ(i,bulge*(1-edge))
    const l=Math.hypot(u*.36,v*.36,1)
    n.setXYZ(i,u*.36/l,v*.36/l,1/l)
  }
  return g
}

// Keep the part of a convex outline where the distance is positive.
function cut(ring:T.Vector3[],distance:(p:T.Vector3)=>number){
  return ring.flatMap((p,i)=>{
    const q=ring[(i+1)%ring.length],d=distance(p),e=distance(q),out=d>=0?[p]:[]
    if(d*e<0)out.push(p.clone().lerp(q,d/(d-e)))
    return out
  })
}

// Reuse the lamp faces of an imported body. Each side gets the normals of a
// shallow dome seen from the front, so one reflector fills each lamp however
// many triangles the source spent on it. The band keeps the part of each lamp
// between two distances from the centre line, to part it from its indicator.
export function lampFace(source:T.BufferGeometry,forward:1|-1,sink=0,[near,far]:readonly [number,number]=[0,Infinity]){
  const g=source.index?source.toNonIndexed():source,at=g.attributes.position
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),face=new T.Triangle(a,b,c),n=new T.Vector3()
  const sides=new Map([[-1,{box:new T.Box3(),points:[] as number[],slope:new T.Vector3()}],[1,{box:new T.Box3(),points:[] as number[],slope:new T.Vector3()}]])
  let reach=0
  for(let i=0;i<at.count;i++)reach=Math.max(reach,at.getZ(i)*forward)
  for(let i=0;i<at.count;i+=3){
    a.fromBufferAttribute(at,i);b.fromBufferAttribute(at,i+1);c.fromBufferAttribute(at,i+2)
    face.getNormal(n)
    // Wing repeaters share the glass of the front lamps on some bodies.
    if((a.z+b.z+c.z)/3*forward<reach-.35||Math.abs(n.z)<.35)continue
    // Some exports wind their glass inwards, and a double-sided material
    // turns the normal over with the winding.
    const inside=n.z*forward<0
    if(inside)n.negate()
    const sign=a.x+b.x+c.x<0?-1:1,side=sides.get(sign)!
    let ring=inside?[a.clone(),c.clone(),b.clone()]:[a.clone(),b.clone(),c.clone()]
    for(const [edge,keep] of [[near,1],[far,-1]])if(edge>0&&edge<Infinity)ring=cut(ring,p=>(p.x*sign-edge)*keep)
    if(ring.length<3)continue
    side.slope.addScaledVector(n,face.getArea())
    for(let j=1;j<ring.length-1;j++)for(const p of [ring[0],ring[j],ring[j+1]]){side.box.expandByPoint(p);side.points.push(p.x,p.y,p.z-forward*sink)}
  }
  const position:number[]=[],normal:number[]=[]
  for(const {box,points,slope} of sides.values()){
    slope.normalize()
    const {min,max}=box
    for(let i=0;i<points.length;i+=3){
      const u=(points[i]-min.x)/(max.x-min.x)*2-1,v=(points[i+1]-min.y)/(max.y-min.y)*2-1
      n.set(u*.36+slope.x*.12,v*.36+slope.y*.12,forward).normalize()
      position.push(points[i],points[i+1],points[i+2]);normal.push(n.x,n.y,n.z)
    }
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(position,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  return out
}

export type Corner=readonly [number,number,number]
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
    const face=lensFace(w,h,.007).translate(0,0,depth/2+.001).rotateY((forward<0?Math.PI:0)+turned).translate(x,y,z)
    return this.add(seat,bezel).add(face,look)
  }
  // A lamp on a sloped or twisted panel, given by its four corners in order.
  pane(look:FinishName,corners:readonly [Corner,Corner,Corner,Corner],forward:1|-1,grow=0){
    const g=new T.PlaneGeometry(1,1,6,4),at=g.attributes.position
    const [p,q,r,s]=corners.map(v=>new T.Vector3(...v)),mid=p.clone().add(q).add(r).add(s).divideScalar(4)
    const top=new T.Vector3(),low=new T.Vector3()
    for(let i=0;i<at.count;i++){
      const u=at.getX(i)+.5,v=at.getY(i)+.5
      top.lerpVectors(p,q,u);low.lerpVectors(s,r,u).lerp(top,v).sub(mid).multiplyScalar(1+grow).add(mid)
      at.setXYZ(i,low.x,low.y,low.z)
    }
    return this.add(lampFace(g,forward,grow*.03),look)
  }
  geometry(){return mergeGeometries(this.parts)}
  // The same parts for a body whose front looks along +X instead of +Z.
  // Lenses are marked so the shader looks for their reflector along X.
  sideways(){
    const g=this.geometry().rotateY(Math.PI/2),finish=g.attributes.finish
    for(let i=0;i<finish.count;i++)finish.setW(i,finish.getW(i)*2)
    return g
  }
  mesh(name='Fittings'){
    const mesh=new T.Mesh(this.geometry(),fittingMaterial())
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}
