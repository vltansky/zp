import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {lightBlend,nightPower} from './lampGlow.ts'

// Shared building blocks of the boats and the helicopter. Local axes follow
// the traffic models: x forward, y up, z to the right.
export type V3=readonly [number,number,number]
const tone=new T.Color()

// Collects coloured pieces and merges them into one draw.
export class Parts{
  private pieces:T.BufferGeometry[]=[]
  // Takes geometry that already carries vertex colours.
  list(g:T.BufferGeometry){this.pieces.push(g);return this}
  add(g:T.BufferGeometry,color:number){
    const geo=g.index?g.toNonIndexed():g
    for(const name of Object.keys(geo.attributes))if(name!=='position'&&name!=='normal')geo.deleteAttribute(name)
    const values=new Float32Array(geo.attributes.position.count*3)
    tone.set(color)
    for(let i=0;i<values.length;i+=3)tone.toArray(values,i)
    geo.setAttribute('color',new T.BufferAttribute(values,3))
    this.pieces.push(geo)
    return this
  }
  box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,lean=0){
    return this.add(new T.BoxGeometry(w,h,d).rotateZ(lean).rotateY(yaw).translate(x,y,z),color)
  }
  // The same box on both sides of the centre line.
  pair(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,lean=0){
    return this.box(color,x,y,z,w,h,d,yaw,lean).box(color,x,y,-z,w,h,d,-yaw,lean)
  }
  rod(color:number,a:V3,b:V3,r:number,sides=6,tip=r){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),len=from.distanceTo(to)
    const g=new T.CylinderGeometry(tip,r,len,sides,1)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),to.clone().sub(from).divideScalar(len)))
    const mid=from.add(to).multiplyScalar(.5)
    return this.add(g.translate(mid.x,mid.y,mid.z),color)
  }
  ball(color:number,x:number,y:number,z:number,a:number,b:number,c:number,w=12,h=8){
    return this.add(new T.SphereGeometry(.5,w,h).scale(a,b,c).translate(x,y,z),color)
  }
  merge(){
    const g=mergeGeometries(this.pieces)
    for(const part of this.pieces)part.dispose()
    this.pieces=[]
    return g
  }
}

// Quads between consecutive lines of points. Normals are smooth inside one
// surface, so a chine or a deck edge stays sharp between two of them.
export function skin(lines:readonly (readonly V3[])[],flip=false){
  const m=lines[0].length,positions:number[]=[],index:number[]=[]
  for(const line of lines)for(const p of line)positions.push(...p)
  for(let i=0;i+1<lines.length;i++)for(let j=0;j+1<m;j++){
    const a=i*m+j,b=a+1,c=a+m,d=c+1
    if(flip)index.push(a,c,b,b,c,d)
    else index.push(a,b,c,b,d,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export const craftFinish=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.08,side:T.DoubleSide})

// Navigation lights: camera-facing dots without any scene light. A pixel
// floor keeps them visible across the river. The colour is per instance.
const quad=new T.PlaneGeometry()
export function navLamps(capacity:number){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,...lightBlend,uniforms:{nightPower},
    vertexShader:`
      varying vec2 disk;
      varying vec3 tone;
      varying float power;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix[3];
        float reach=length(p.xyz),extent=length(instanceMatrix[0].xyz);
        float size=extent+reach*.011;
        p.xy+=position.xy*size;
        power=(1.-smoothstep(1500.,2600.,reach))*mix(1.,.45,smoothstep(60.,900.,reach));
        disk=uv*2.-1.;
        tone=instanceColor;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float nightPower;
      varying vec2 disk;
      varying vec3 tone;
      varying float power;
      void main(){
        float r=dot(disk,disk);
        if(r>1.)discard;
        vec3 light=tone*(.16*exp(-5.*r)+1.1*exp(-34.*r))+vec3(1.3)*exp(-150.*r);
        gl_FragColor=vec4(light*nightPower*power,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(quad,material,capacity)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.name='navigation-lights'
  mesh.renderOrder=4
  return mesh
}
