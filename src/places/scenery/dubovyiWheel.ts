import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Site} from '../../landmarks.ts'
import type {World} from '../../geography.ts'
import {time} from '../../surface.ts'
import {wheel,wheelYaw,hub,radius,cabins,period} from './dubovyiPlan.ts'

const step=2*Math.PI/cabins,ivory=0xf2ecda,steel=0x6b7477
const paint=[0x256891,0xb64236,0xcc942a,0x2d8078]
const up=new T.Vector3(0,1,0)
function tube(a:T.Vector3,b:T.Vector3,r:number){
  const d=b.clone().sub(a)
  return new T.CylinderGeometry(r,r,d.length(),5,1,true)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()))
    .translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
}

// One radial sector. The two hoops are joined at each axle, with a
// narrower lattice ring bracing the spokes halfway out from the hub.
function spoke(){
  const p=(r:number,z:number,a=0)=>new T.Vector3(r*Math.cos(a),r*Math.sin(a),z)
  const parts=[tube(p(radius,-1.16),p(radius,1.16),.075)]
  for(const side of [-1,1]){
    const z=1.08*side
    parts.push(tube(p(.32,z),p(radius,z),.061),tube(p(radius,z),p(radius,z,step),.055),
      tube(p(5.3,z),p(5.3,z,step),.085),tube(p(5.3,z),p(radius,z,step),.028),
      tube(p(5.3,z,step),p(radius,z),.028),tube(p(5.3,z),p(5.3,-z,step),.038))
  }
  return mergeGeometries(parts)
}

function basket(){
  const bowl=(top:number,base:number,height:number,y:number)=>
    new T.CylinderGeometry(top,base,height,14).translate(0,y,0)
  const parts=[bowl(.94,.85,.13,-2.07),bowl(.84,.98,.22,-.24),
    bowl(.05,.05,.22,-.1),bowl(.94,.88,.45,-1.83),
    new T.TorusGeometry(.95,.036,4,16).rotateX(Math.PI/2).translate(0,-1.23,0)]
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=.92*Math.cos(a),z=.92*Math.sin(a)
    parts.push(tube(new T.Vector3(x,-1.65,z),new T.Vector3(x,i%3?-1.23:-.28,z),i%3?.018:.032))
  }
  return mergeGeometries(parts)
}

// Two instanced draws. The frame turns in local space. Only the suspension
// point travels on each basket, so the floor stays level throughout a turn.
function rotating(frame:boolean){
  const m=new T.MeshStandardMaterial({name:frame?'wheel spokes':'wheel baskets',roughness:.61})
  m.customProgramCacheKey=()=>frame?'dubovyi-frame':'dubovyi-basket'
  m.onBeforeCompile=shader=>{
    shader.uniforms.rideTime=time
    shader.vertexShader='uniform float rideTime;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float a=rideTime*${2*Math.PI/period};
        mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
        ${frame?'objectNormal.xy=turn*objectNormal.xy;':''}
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        ${frame?'transformed.xy=turn*position.xy;':'transformed.xy+=turn*instanceMatrix[3].xy-instanceMatrix[3].xy;'}
      `)
  }
  const mesh=new T.InstancedMesh(frame?spoke():basket(),m,cabins)
  for(let i=0;i<cabins;i++){
    const a=i*step
    mesh.setMatrixAt(i,frame?new T.Matrix4().makeRotationZ(a):
      new T.Matrix4().makeTranslation(radius*Math.cos(a),radius*Math.sin(a),0))
    mesh.setColorAt(i,new T.Color(frame?ivory:paint[i%paint.length]))
  }
  // Positions shift in the shader, so include all orientations in the cull.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),radius+2.4)
  mesh.receiveShadow=true
  return mesh
}

export function drawWheel(w:World,s:Site,out:T.Group){
  const [x,z]=wheel,y=w.height(x,z)
  s.at(x,y,z,wheelYaw)
  s.put(0,.09,0,11.55,.78,6.35,0x9a958a)
  s.put(0,.51,0,11.64,.12,6.45,0xc6bfb2)
  s.bar(0,hub,-2.17,0,hub,2.17,1.02,steel)
  for(const side of [-1,1]){
    const v=side*2.72
    s.bar(0,hub,side*1.58,0,hub,side*1.99,1.47,ivory)
    for(const end of [-1,1]){
      s.put(end*4.87,.78,v,1.2,.55,.85,steel)
      s.bar(end*4.87,.96,v,0,hub,side*1.79,.69,ivory)
      s.bar(end*4.87,.96,v,end*.53,hub-.21,side*1.79,.19,ivory)
    }
    s.bar(-2.65,7.45,side*2.31,2.65,7.45,side*2.31,.21,steel)
    s.bar(-5.6,1.52,v,5.6,1.52,v,.068,0x287779)
    for(let i=-5;i<=5;i++)s.bar(i,.55,v,i,1.52,v,.056,0x287779)
  }
  const assembly=new T.Group()
  assembly.position.set(x,y+hub,z)
  assembly.rotation.y=wheelYaw
  assembly.add(rotating(true),rotating(false))
  out.add(assembly)
}
