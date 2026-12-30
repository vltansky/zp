import * as T from 'three'
import {snowfall} from './wetness.ts'
import {snowRule} from './snowCover.ts'
import {snowRooms,snowShelter} from './snowShelter.ts'
import type {Person} from './footTraffic.ts'
import {snowTrail} from './snowTrail.ts'
import {cadence} from './stepSound.ts'
import type {Player} from './motion.ts'
import type {Surface} from './vehiclePose.ts'

// Boot prints in the snow behind the player. A print is a small quad with a
// sole pressed into it: a blue hollow and a pale rim on the side of the light.
const prints=420
const lift=.012
export function footprints(ground:Surface){
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,-1,1,0,-1,-1,0,1,1,0,1],3))
  geometry.setIndex([0,2,1,1,2,3])
  const at=new T.InstancedBufferAttribute(new Float32Array(prints*4),4).setUsage(T.DynamicDrawUsage)
  const born=new T.InstancedBufferAttribute(new Float32Array(prints),1).setUsage(T.DynamicDrawUsage)
  const deposit={value:0}
  geometry.setAttribute('born',born)
  geometry.setAttribute('at',at)
  geometry.instanceCount=0
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,
    blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{deposit,snowRule,snowRooms},
    vertexShader:`
      ${snowShelter}
      attribute float born;
      uniform float deposit;
      attribute vec4 at;
      varying vec2 st;varying float far;
      void main(){
        float age=deposit-born;
        if(age>=85.||underRoof(at.xyz)){gl_Position=vec4(2.,2.,2.,1.);return;}
        st=position.xz;
        // The sign of the turn marks the left foot.
        float turn=abs(at.w)-10.,c=cos(turn),s=sin(turn);
        vec2 p=position.xz*vec2(.092,.185);
        st.x*=sign(at.w);
        vec3 w=vec3(at.x+c*p.x-s*p.y,at.y,at.z+s*p.x+c*p.y);
        far=(1.-smoothstep(22.,40.,length(cameraPosition-w)))*(1.-smoothstep(4.,85.,age));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,fragmentShader:`
      varying vec2 st;varying float far;
      float sole(vec2 p){
        float ball=length((p-vec2(.04,-.38))*vec2(1.45,1.7))-.78;
        float heel=length((p-vec2(-.02,.55))*vec2(1.75,2.4))-.8;
        float waist=max(abs(p.x+.04)-.38,abs(p.y-.12)-.42);
        return min(min(ball,heel),waist);
      }
      void main(){
        float d=sole(st),pixel=fwidth(d);
        float inside=1.-smoothstep(-.06-pixel,.02+pixel,d);
        float rim=(1.-smoothstep(.03,.24+pixel,abs(d-.06)))*(1.-inside)*(1.-smoothstep(.18,.55,pixel));
        float groove=st.y*5.5-abs(st.x)*.68;
        float tread=.93+.07*sin(groove*6.283)*(1.-smoothstep(.15,.55,fwidth(groove)));
        float bevel=smoothstep(-.32,.02,d)*inside;
        // Twice the source times the destination can also brighten a lip.
        vec3 hollow=vec3(.48,.56,.71)*tread+bevel*(.28*st.y-.12);
        vec3 tint=mix(vec3(1.),hollow,.83*inside)+(.105+.065*st.y)*rim;
        gl_FragColor=vec4(mix(vec3(1.),tint,far)*.5,1.);
      }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Footprints'
  const reach=geometry.boundingSphere=new T.Sphere(new T.Vector3(),42)
  const step=cadence()
  let side=1,cursor=0
  const trail=new WeakMap<Person,{x:number;z:number;side:number}>()
  function stamp(p:Player,actor:Player|Person,heading:number,side:number){
    const x=actor.x+Math.cos(heading)*.105*side,z=actor.z+Math.sin(heading)*.105*side
    for(const room of p.world.rooms.values()){
      const roof=room.ceiling(x,z,actor.y)
      if(roof!==undefined&&actor.y<roof)return
    }
    // The sole points where the walker heads: a short stroke, heel to toe.
    const u=Math.sin(heading)*.09,v=-Math.cos(heading)*.09
    snowTrail.stroke(x-u,z-v,x+u,z+v,.07,.9,.6)
    const i=cursor++%prints
    at.setXYZW(i,x,ground(x,z,actor.y)+lift,z,side*(10+((heading%(2*Math.PI))+2*Math.PI)%(2*Math.PI)))
    born.setX(i,deposit.value);born.addUpdateRange(i,1);born.needsUpdate=true
    at.addUpdateRange(i*4,4);at.needsUpdate=true
    geometry.instanceCount=Math.min(cursor,prints)
  }
  function update(p:Player,moved:number,heading:number,dt:number,people:readonly Person[]=[]){
    reach.center.set(p.x,p.y,p.z)
    if(dt<=0)return
    deposit.value+=dt*snowfall.value
    if(p.drive||p.trip||p.seat||p.passage||p.inClub||p.swim||p.belowStreet||p.craft?.active||Math.abs(p.vertical)>.01)step(0,dt)
    else if(step(moved,dt)){side=-side;stamp(p,p,heading,side)}
    for(const w of people){
      if(w.ride||w.seated||Math.abs(w.x-p.x)>14||Math.abs(w.z-p.z)>14){trail.delete(w);continue}
      const last=trail.get(w)
      if(!last){trail.set(w,{x:w.x,z:w.z,side:1});continue}
      const d=(w.x-last.x)**2+(w.z-last.z)**2
      if(d<(.66*w.scale)**2)continue
      last.x=w.x;last.z=w.z
      if(d<4){last.side=-last.side;stamp(p,w,w.heading,last.side)}
    }
  }
  return {mesh,update}
}
