import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {World} from '../geography.ts'

// Small painted things of a New Year square, merged into one draw per site.
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.78})
paint.name='New Year paint'
const gloss=new T.MeshStandardMaterial({roughness:.23,metalness:.37})
gloss.name='New Year baubles'
// Lacquer reflects the bright snow below, dark crown and points of
// light above. No environment capture or further lights per ornament.
gloss.customProgramCacheKey=()=>'holiday-glass'
gloss.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float ground=1.-smoothstep(-.76,-.18,ray.y);
    float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
    vec3 glint=ray-vec3(.48,.6,.64);
    outgoingLight+=diffuseColor.rgb*(.09+.32*ground)+vec3(.16,.21,.28)*rim+
      vec3(1.8,1.39,.77)*exp(-44.*dot(glint,glint));
    vec3 streak=ray-vec3(-.67,.54,.5);
    vec3 lamp=ray-vec3(.06,.19,.98);
    outgoingLight+=vec3(.95,.68,.32)*exp(-130.*dot(streak,streak))+
      vec3(.86,.92,1.)*exp(-65.*dot(lamp,lamp));
    #include <opaque_fragment>`)
}

export class Kit{
  private parts:T.BufferGeometry[]=[]
  private matrix=new T.Matrix4()
  put(g:T.BufferGeometry,colour:number,x:number,y:number,z:number,yaw=0,pitch=0,roll=0){
    const part=g.index?g.toNonIndexed():g.clone()
    part.applyMatrix4(this.matrix.makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z))
    const c=new T.Color(colour),n=part.getAttribute('position').count
    part.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n*3},(_,i)=>[c.r,c.g,c.b][i%3]),3))
    part.deleteAttribute('uv')
    this.parts.push(part)
    return this
  }
  box(w:number,h:number,d:number,colour:number,x:number,y:number,z:number,yaw=0,pitch=0,roll=0){
    return this.put(new T.BoxGeometry(w,h,d),colour,x,y,z,yaw,pitch,roll)
  }
  ball(r:number,colour:number,x:number,y:number,z:number,flat=1){
    return this.put(new T.SphereGeometry(r,18,12).scale(1,flat,1),colour,x,y,z)
  }
  rod(a:number,b:number,h:number,colour:number,x:number,y:number,z:number,yaw=0,pitch=0,roll=0,sides=12){
    return this.put(new T.CylinderGeometry(a,b,h,sides),colour,x,y,z,yaw,pitch,roll)
  }
  get size(){return this.parts.length}
  geometry(){return mergeGeometries(this.parts)}
  mesh(name:string){
    const m=new T.Mesh(this.geometry(),paint)
    m.name=name;m.castShadow=m.receiveShadow=true
    return m
  }
}

export function baubles(list:{at:readonly number[];r:number;colour:number}[]){
  const shell=new T.SphereGeometry(1,16,12)
  const cap=new T.CylinderGeometry(.18,.23,.19,8).translate(0,1.04,0)
  const hanger=new T.TorusGeometry(.132,.024,4,10).translate(0,1.22,0)
  const mesh=new T.InstancedMesh(mergeGeometries([shell,cap,hanger]),gloss,list.length),m=new T.Matrix4()
  for(const [i,{at,r,colour}] of list.entries()){
    mesh.setMatrixAt(i,m.makeScale(r,r,r).setPosition(at[0],at[1],at[2]))
    mesh.setColorAt(i,new T.Color(colour))
  }
  mesh.name='Baubles';mesh.castShadow=mesh.receiveShadow=true
  mesh.computeBoundingSphere()
  return mesh
}

const ribbon=(shapes:number[][])=>{
  // Each stroke of a light figure is a flat bar: x0,y0,x1,y1,width.
  const xyz:number[]=[],index:number[]=[]
  for(const [a,b,c,d,w] of shapes){
    const l=Math.hypot(c-a,d-b)||1,nx=-(d-b)/l*w/2,ny=(c-a)/l*w/2,i=xyz.length/3
    xyz.push(a+nx,b+ny,0,a-nx,b-ny,0,c+nx,d+ny,0,c-nx,d-ny,0)
    index.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setIndex(index)
  return g
}
export function flake(r=1,w=.07){
  const bars:number[][]=[]
  for(let k=0;k<6;k++){
    const a=k*Math.PI/3+Math.PI/6,c=Math.cos(a),s=Math.sin(a)
    bars.push([0,0,c*r,s*r,w])
    for(const [t,l] of [[.42,.3],[.7,.24]])for(const q of [-1,1]){
      const b=a+q*Math.PI/3
      bars.push([c*r*t,s*r*t,c*r*t+Math.cos(b)*r*l,s*r*t+Math.sin(b)*r*l,w*.8])
    }
  }
  return ribbon(bars)
}
export function star(r=1,w=.09){
  const p=Array.from({length:10},(_,i)=>{const a=Math.PI/2+i*Math.PI/5,q=i%2?.42*r:r;return [Math.cos(a)*q,Math.sin(a)*q]})
  return ribbon(p.map((a,i)=>[...a,...p[(i+1)%10],w]))
}
export function comet(){
  const head=star(.42,.07).translate(.5,-.35,0),tail=ribbon([.14,.0,-.14].map((q,i)=>[.25,-.2+q,-.95+.12*i,.6+q*1.6,.06]))
  return mergeGeometries([head,tail])
}

/** Light lying on the snow round a tree, laid over the real slope. The mesh is local to (x,z). */
export function pool(w:World,x:number,z:number,r:number,material:T.Material){
  const g=new T.PlaneGeometry(2*r,2*r,14,14).rotateX(-Math.PI/2),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++)p.setY(i,w.height(x+p.getX(i),z+p.getZ(i))+.035)
  const m=new T.Mesh(g,material)
  m.renderOrder=1
  m.name='Light on the snow'
  return m
}
