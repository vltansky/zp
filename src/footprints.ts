import * as T from 'three'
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
  geometry.setAttribute('at',at)
  geometry.instanceCount=0
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,
    blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      attribute vec4 at;
      varying vec2 st;varying float far;
      void main(){
        st=position.xz;
        // The sign of the turn marks the left foot.
        float turn=abs(at.w)-10.,c=cos(turn),s=sin(turn);
        vec2 p=position.xz*vec2(.092,.185);
        st.x*=sign(at.w);
        vec3 w=vec3(at.x+c*p.x-s*p.y,at.y,at.z+s*p.x+c*p.y);
        far=1.-smoothstep(22.,40.,length(cameraPosition-w));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,fragmentShader:`
      varying vec2 st;varying float far;
      float sole(vec2 p){
        float ball=length((p-vec2(.04,-.38))*vec2(1.45,1.7))-.78;
        float heel=length((p-vec2(-.02,.55))*vec2(1.75,2.4))-.8;
        float waist=max(abs(p.x)-.34,abs(p.y-.12)-.42);
        return min(min(ball,heel),waist);
      }
      void main(){
        float d=sole(st),pixel=fwidth(d);
        float inside=1.-smoothstep(-.06-pixel,.02+pixel,d);
        float rim=(1.-smoothstep(.02,.24,abs(d-.06)))*(1.-inside);
        float tread=.86+.14*step(.5,fract(st.y*4.5));
        // It dims the snow that lies there, so a print fits sun, shade and lamps.
        vec3 hollow=vec3(.50,.565,.70)*tread;
        vec3 tint=mix(vec3(1.),hollow,.8*inside)+.14*rim;
        gl_FragColor=vec4(mix(vec3(1.),tint,far),1.);
      }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Footprints'
  const reach=geometry.boundingSphere=new T.Sphere(new T.Vector3(),42)
  const step=cadence()
  let side=1,cursor=0
  function update(p:Player,moved:number,heading:number,dt:number){
    reach.center.set(p.x,p.y,p.z)
    if(p.drive||p.trip||p.seat||p.passage||p.inClub||p.swim||p.belowStreet||p.craft?.active||Math.abs(p.vertical)>.01){step(0,dt);return}
    if(!step(moved,dt))return
    side=-side
    const c=Math.cos(heading),s=Math.sin(heading),x=p.x+c*.105*side,z=p.z+s*.105*side
    for(const room of p.world.rooms.values()){
      const roof=room.ceiling(x,z,p.y)
      if(roof!==undefined&&p.y<roof)return
    }
    const i=cursor++%prints
    at.setXYZW(i,x,ground(x,z,p.y)+lift,z,side*(10+((heading%(2*Math.PI))+2*Math.PI)%(2*Math.PI)))
    at.addUpdateRange(i*4,4);at.needsUpdate=true
    geometry.instanceCount=Math.min(cursor,prints)
  }
  return {mesh,update}
}
