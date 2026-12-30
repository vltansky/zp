import {aim} from '../stride.ts'
import * as T from 'three'
import {Kit} from './kit.ts'

const tints=[0xffbb48,0xffbb48,0x85dcff,0xff7194]
let sparks:T.BufferGeometry,wire:T.MeshBasicMaterial,stick:T.BufferGeometry,cap:T.Mesh
const tip=new T.Vector3()
const closest=new T.Vector3(),previous=new T.Vector3()
let distance=Infinity
export function resetSparks(){distance=Infinity}
export function warmLight(lamp:T.PointLight){
  if(distance>16**2)return
  const {intensity,distance:reach}=lamp,pos=previous.copy(lamp.position)
  lamp.position.copy(closest)
  lamp.distance=2.6
  lamp.intensity=.68+.12*Math.sin(performance.now()*.042)
  return ()=>{lamp.position.copy(pos);lamp.distance=reach;lamp.intensity=intensity}
}
export function festiveHat(){
  if(!cap){
    const kit=new Kit()
    kit.rod(.035,.155,.24,0xc80e22,.04,.2,0,0,0,-.32,20)
    kit.rod(.154,.157,.065,0xfff8ee,0,.082,0,0,0,0,22)
    kit.ball(.055,0xfffffa,.095,.33,0)
    cap=kit.mesh('New Year hat')
  }
  return cap.clone()
}
export function sparkler(){
  if(!stick){
    stick=new T.CylinderGeometry(.002,.002,.34,6).translate(0,.12,0)
    wire=new T.MeshBasicMaterial({color:0x978778})
    sparks=new T.BufferGeometry()
    const data=[]
    for(let i=0;i<164;i++)data.push(i,Math.random(),Math.random())
    sparks.setAttribute('position',new T.Float32BufferAttribute(data,3))
    sparks.boundingSphere=new T.Sphere(new T.Vector3(),.69)
  }
  const wand=new T.Mesh(stick,wire)
  wand.name='Sparkler'
  wand.userData.tilt=new T.Euler(-.48,0,-.24)
  const clock={value:0},ink={value:new T.Color()},size={value:1}
  const mat=new T.ShaderMaterial({
    uniforms:{clock,ink,size},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,size;
    varying float heat,halo,thin;
    varying vec2 along;
    void main(){
      float age=clock*(2.55+2.1*position.z)+position.y;
      float a=position.x*2.4+floor(age)*1.7;
      float t=fract(age);
      float speed=.055+.28*position.z*position.z;
      vec3 direction=vec3(sin(a),cos(a),sin(a*4.)*.62);
      // Transform the launch direction first so gravity stays vertical
      // when the wrist turns. Short, fast sparks cool before falling far.
      float flight=1.-exp(-1.6*t);
      vec3 launch=mat3(modelViewMatrix)*direction*speed;
      vec3 down=-viewMatrix[1].xyz*(1.18-.84*position.z);
      vec3 p=launch*flight+down*(t-flight/1.6);
      halo=position.x<1.?1.:0.;
      if(position.x<2.)p=vec3(0.);
      vec4 v=modelViewMatrix[3]+vec4(p,0.);
      gl_Position=projectionMatrix*v;
      heat=position.x<2.?1.:pow(1.-t,1.15);
      vec3 velocity=launch*1.6*(1.-flight)+down*flight;
      vec2 axis=velocity.xy+v.xy*velocity.z/max(.05,-v.z);
      along=normalize(axis+vec2(.0001));
      float pixels=size*.5*abs(projectionMatrix[1][1])/max(.05,-v.z);
      float extent=position.x<2.?(halo>.5?.24:.025):.002+.084*length(axis);
      gl_PointSize=clamp(pixels*extent,1.65,156.);
      thin=position.x<2.?1.:max(1.,gl_PointSize/max(1.7,.0021*pixels));
    }`,
    fragmentShader:`uniform vec3 ink;
    varying float heat,halo,thin;
    varying vec2 along;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      q.y=-q.y;
      vec2 streak=vec2(dot(q,along),dot(q,vec2(-along.y,along.x))*thin);
      float r=dot(streak,streak);
      float hot=exp(-r*2.4)*(1.-smoothstep(.49,1.,r));
      float tail=thin>1.?.77+.58*streak.x:1.;
      gl_FragColor=vec4(mix(mix(vec3(.93,.16,.018),ink,smoothstep(.05,.48,heat)),vec3(1.,.94,.78),heat*heat*.85),heat*(halo>.5?.34*exp(-6.*r):hot*tail*1.95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const fire=new T.Points(sparks,mat)
  fire.position.y=.29
  fire.onBeforeRender=renderer=>{size.value=renderer.domElement.height}
  wand.add(fire)
  const phase=Math.random()*7
  let forearm:T.Object3D|undefined
  const saved=new T.Quaternion(),elbow=new T.Vector3(),wrist=new T.Vector3(),toward=new T.Vector3()
  return {wand,dispose:()=>mat.dispose(),
    restore(){
      if(forearm)forearm.quaternion.copy(saved)
      forearm=undefined
    },
    raise(model:T.Object3D){
      forearm=model.getObjectByName('lowerarm_r')!
      const hand=model.getObjectByName('hand_r')!
      saved.copy(forearm.quaternion)
      forearm.getWorldPosition(elbow)
      hand.getWorldPosition(wrist)
      toward.set(-.48,.74,.86).applyQuaternion(model.quaternion)
      aim(forearm,wrist.sub(elbow),toward)
      hand.getWorldPosition(wand.position)
      wand.rotation.set(.44,model.rotation.y,.52,'YXZ')
      wand.visible=true
    },
    frame(colour:number,eye:T.Vector3){
      ink.value.setHex(tints[colour]??tints[0])
      clock.value=performance.now()*.001+phase
      fire.getWorldPosition(tip)
      const d=eye.distanceToSquared(tip)
      if(d<distance){distance=d;closest.copy(tip)}
    }}

}
