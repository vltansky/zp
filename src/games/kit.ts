import * as T from 'three'
import {device} from '../deviceProfile.ts'

// Merges simple solids into one vertex-coloured mesh. Each game scene is a
// handful of draw calls and needs no asset download.
const cube=new T.BoxGeometry(),up=new T.Vector3(0,1,0)
const m=new T.Matrix4(),n=new T.Matrix3(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),e=new T.Euler(),v=new T.Vector3(),c=new T.Color()
export type Vec=[number,number,number]
export class Kit{
  private xyz:number[]=[];private norm:number[]=[];private rgb:number[]=[];private index:number[]=[]
  add(geo:T.BufferGeometry,at:Vec,scale:Vec,color:number,turn:Vec=[0,0,0]){
    m.compose(p.set(...at),q.setFromEuler(e.set(...turn)),s.set(...scale))
    return this.put(geo,color)
  }
  private put(geo:T.BufferGeometry,color:number){
    const base=this.xyz.length/3,a=geo.attributes.position,b=geo.attributes.normal
    n.getNormalMatrix(m);c.set(color)
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(m);this.xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(b,i).applyMatrix3(n).normalize();this.norm.push(v.x,v.y,v.z)
      this.rgb.push(c.r,c.g,c.b)
    }
    if(geo.index)for(const i of geo.index.array)this.index.push(base+i)
    else for(let i=0;i<a.count;i++)this.index.push(base+i)
    return this
  }
  box(at:Vec,size:Vec,color:number,turn?:Vec){return this.add(cube,at,size,color,turn)}
  rod(a:Vec,b:Vec,r:number,color:number,sides=6){
    const from=p.set(...a).clone(),to=s.set(...b).clone(),len=from.distanceTo(to)
    const geo=new T.CylinderGeometry(r,r,len,sides)
    m.compose(from.clone().add(to).multiplyScalar(.5),q.setFromUnitVectors(up,to.sub(from).normalize()),s.set(1,1,1))
    this.put(geo,color)
    geo.dispose()
    return this
  }
  // A geometry made for this call only.
  shape(geo:T.BufferGeometry,at:Vec,color:number,scale:Vec=[1,1,1],turn?:Vec){this.add(geo,at,scale,color,turn);geo.dispose();return this}
  mesh(material:T.Material){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geo.setIndex(this.index)
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    return mesh
  }
}
// Frees everything below a game's root. Nothing in a game scene is shared
// with the city, so geometry, materials and textures all go.
export function discard(root:T.Object3D){
  root.removeFromParent()
  const materials=new Set<T.Material>()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    o.geometry.dispose()
    for(const x of [o.material].flat() as T.Material[])materials.add(x)
  })
  for(const x of materials){(x as T.MeshStandardMaterial).map?.dispose();x.dispose()}
}
export function canvas(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  draw(sheet.getContext('2d')!)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
// A soft dark patch that stands in for a cast shadow. The city's shadow map
// is cached and does not know about moving game props.
export function patch(size:[number,number]){
  const map=canvas(64,64,g=>{
    const fade=g.createRadialGradient(32,32,4,32,32,32)
    fade.addColorStop(0,'#000c');fade.addColorStop(.55,'#0008');fade.addColorStop(1,'#0000')
    g.fillStyle=fade;g.fillRect(0,0,64,64)
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(...size).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  mesh.renderOrder=2
  return mesh
}
