import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {lightBlend,nightPower} from './lampGlow.ts'
import {looks,type Look} from './craftFinish.ts'

// Shared building blocks of the boats and the helicopter. Local axes follow
// the traffic models: x forward, y up, z to the right.
export type V3=readonly [number,number,number]
const tone=new T.Color()

const up=new T.Vector3(0,1,0)
type Turn=readonly (readonly [radius:number,along:number])[]
export type Axis='x'|'y'|'z'

// Collects coloured pieces with a finish and merges them into one draw.
export class Parts{
  private pieces:T.BufferGeometry[]=[]
  private look:Look='paint'
  // The finish of every piece added from here on.
  as(look:Look){this.look=look;return this}
  // Takes geometry that already carries its colours and finish.
  list(g:T.BufferGeometry){this.pieces.push(g);return this}
  add(g:T.BufferGeometry,color:number){
    const geo=g.index?g.toNonIndexed():g
    for(const name of Object.keys(geo.attributes))if(name!=='position'&&name!=='normal')geo.deleteAttribute(name)
    const n=geo.attributes.position.count,values=new Float32Array(n*3),finish=new Float32Array(n*4)
    tone.set(color)
    for(let i=0;i<n;i++){tone.toArray(values,i*3);finish.set(looks[this.look],i*4)}
    geo.setAttribute('color',new T.BufferAttribute(values,3)).setAttribute('finish',new T.BufferAttribute(finish,4))
    this.pieces.push(geo)
    return this
  }
  box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,lean=0){
    return this.add(new T.BoxGeometry(w,h,d).rotateZ(lean).rotateY(yaw).translate(x,y,z),color)
  }
  // A box with rounded edges, for cushions, cowls and cabin corners.
  soft(color:number,x:number,y:number,z:number,w:number,h:number,d:number,r:number,lean=0,steps=2){
    return this.add(new RoundedBoxGeometry(w,h,d,steps,Math.min(r,w/2.01,h/2.01,d/2.01)).rotateZ(lean).translate(x,y,z),color)
  }
  // The same box on both sides of the centre line.
  pair(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,lean=0){
    return this.box(color,x,y,z,w,h,d,yaw,lean).box(color,x,y,-z,w,h,d,-yaw,lean)
  }
  rod(color:number,a:V3,b:V3,r:number,sides=6,tip=r,open=false){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),len=from.distanceTo(to)
    const g=new T.CylinderGeometry(tip,r,len,sides,1,open)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,to.clone().sub(from).divideScalar(len)))
    const mid=from.add(to).multiplyScalar(.5)
    return this.add(g.translate(mid.x,mid.y,mid.z),color)
  }
  // A bent tube through several points.
  tube(color:number,points:readonly V3[],r:number,sides=6,steps=points.length*4,closed=false){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed,'centripetal')
    return this.add(new T.TubeGeometry(curve,steps,r,sides,closed),color)
  }
  // A turned part: [radius, distance along the axis] pairs.
  turn(color:number,x:number,y:number,z:number,axis:Axis,profile:Turn,sides=16){
    const g=new T.LatheGeometry(profile.map(([r,d])=>new T.Vector2(r,d)),sides)
    if(axis==='x')g.rotateZ(-Math.PI/2)
    if(axis==='z')g.rotateX(Math.PI/2)
    return this.add(g.translate(x,y,z),color)
  }
  ring(color:number,x:number,y:number,z:number,axis:Axis,r:number,tube:number,sides=16,round=6){
    const g=new T.TorusGeometry(r,tube,round,sides)
    if(axis==='x')g.rotateY(Math.PI/2)
    if(axis==='y')g.rotateX(Math.PI/2)
    return this.add(g.translate(x,y,z),color)
  }
  ball(color:number,x:number,y:number,z:number,a:number,b:number,c:number,w=12,h=8){
    return this.add(new T.SphereGeometry(.5,w,h).scale(a,b,c).translate(x,y,z),color)
  }
  // Adjust the piece added last.
  squash(x:number,z:number){this.pieces[this.pieces.length-1].scale(x,1,z);return this}
  move(x:number,y:number,z:number){this.pieces[this.pieces.length-1].translate(x,y,z);return this}
  merge(){
    const g=mergeGeometries(this.pieces)
    for(const part of this.pieces)part.dispose()
    this.pieces=[]
    return g
  }
}

// A seated person facing forward, with a build of about 1.75 m.
export function rider(p:Parts,x:number,y:number,z:number,shirt:number,hair=0x3a2d22,trousers=0x34414f){
  const skinTone=0xd2a07c
  p.as('cloth')
  for(const s of [-1,1]){
    // Thigh, shin and shoe, then the upper arm and the forearm.
    p.rod(trousers,[x-.02,y+.1,z+s*.09],[x+.4,y+.11,z+s*.11],.088,7,.068).rod(trousers,[x+.4,y+.13,z+s*.11],[x+.46,y-.28,z+s*.11],.066,7,.05)
    p.soft(0x1d1c1b,x+.51,y-.31,z+s*.11,.25,.09,.095,.035,0,1)
    p.rod(shirt,[x-.03,y+.53,z+s*.19],[x+.07,y+.29,z+s*.245],.062,7,.052).rod(shirt,[x+.07,y+.29,z+s*.245],[x+.24,y+.3,z+s*.2],.05,7,.042)
    p.ball(shirt,x-.03,y+.53,z+s*.18,.15,.14,.13,8,6)
  }
  p.turn(shirt,0,0,0,'y',[[.13,0],[.165,.06],[.155,.2],[.175,.38],[.18,.48],[.12,.57],[.06,.6]],12)
  // The torso is oval: narrow it front to back in place.
  p.squash(.78,1.08).move(x-.02,y+.03,z)
  p.as('vinyl')
  for(const s of [-1,1])p.rod(skinTone,[x+.24,y+.3,z+s*.2],[x+.33,y+.32,z+s*.17],.034,6,.03).ball(skinTone,x+.355,y+.325,z+s*.165,.09,.06,.075,7,5)
  p.rod(skinTone,[x-.02,y+.58,z],[x,y+.71,z],.055,8,.05).ball(skinTone,x+.02,y+.79,z,.195,.235,.165,12,9).ball(skinTone,x+.115,y+.775,z,.04,.05,.03,6,5)
  p.as('cloth').ball(hair,x-.008,y+.83,z,.205,.19,.185,12,8).ball(hair,x-.045,y+.77,z,.14,.19,.17,10,7)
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
