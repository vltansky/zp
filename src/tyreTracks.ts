import * as T from 'three'
import type {Player} from './motion.ts'

// The two rear contact patches share one fixed-size ring. Each entry
// owns its endpoints so an interrupted slide never bridges a teleport.
const capacity=256
const axles=[[.966,.716],[1.28,.66],[1.15,.69],[1.12,.72],[.9975,.614]] as const
export function tyreTracks(){
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(capacity*8*3),3).setUsage(T.DynamicDrawUsage)
  const stamps=new T.BufferAttribute(new Float32Array(capacity*8*3),3).setUsage(T.DynamicDrawUsage)
  const lengths=new T.BufferAttribute(new Float32Array(capacity*8),1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('metres',lengths)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('stamp',stamps)
  const indices:number[]=[]
  for(let i=0;i<capacity*8;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3)
  geometry.setIndex(indices)
  geometry.setDrawRange(0,0)
  const age={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{age},transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,
    vertexShader:`
      uniform float age;
      attribute vec3 stamp;
      attribute float metres;
      varying vec3 tread;
      void main(){
        tread=vec3(metres,stamp.x,stamp.y*(1.-smoothstep(8.,17.,age-stamp.z)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tread;
      void main(){
        float x=abs(tread.y);
        float edge=1.-smoothstep(.78,1.,x);
        // Opposed tread blocks share continuous distance across segments.
        // Fade the repeating pattern below pixel resolution.
        float phase=tread.x*6.5-x*.57;
        float block=smoothstep(.06,.22,abs(fract(phase)-.5));
        float detail=1.-smoothstep(.12,.53,fwidth(phase));
        float groove=smoothstep(.035,.105,min(abs(x-.26),abs(x-.65)));
        gl_FragColor=vec4(.004,.003,.002,tread.z*edge*mix(.62,.43+.39*block*groove,detail));
        #include <colorspace_fragment>
      }`
  })
  // Flat quads on the road show one side at a time, so the back-then-front
  // transparent pass would only add a second program and draw.
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.visible=false;mesh.name='Tyre tracks'
  let cursor=0,count=0,previous=-1,x=0,z=0,last=0,metres=0
  const ends=Array.from({length:4},()=>new T.Vector3())
  function update(p:Player,dt:number){
    age.value+=dt
    if(age.value-last>17&&count){count=cursor=0;mesh.visible=false;geometry.setDrawRange(0,0)}
    if(!p.drive||!p.skid){previous=-1;return}
    const travel=Math.hypot(p.x-x,p.z-z)
    if(previous===p.model&&travel<.16)return
    const join=previous===p.model&&travel<4.5
    if(!join)metres=0
    const [rear,track]=axles[p.model]
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(let i=0;i<4;i++){
      const edge=i%2?1:-1,lateral=(i<2?-track:track)+edge*.103
      const px=p.x-rear*sin+cos*lateral,pz=p.z+rear*cos+sin*lateral
      const end=ends[i],start=cursor*8+(i<2?0:4)+i%2
      if(join)positions.setXYZ(start,end.x,end.y,end.z)
      end.set(px,p.world.ground(px,pz,p.y)+.04,pz)
      if(join){
        positions.setXYZ(start+2,end.x,end.y,end.z)
        lengths.setX(start,metres);lengths.setX(start+2,metres+travel)
        stamps.setXYZ(start,edge,p.skid,age.value)
        stamps.setXYZ(start+2,edge,p.skid,age.value)
      }
    }
    previous=p.model;x=p.x;z=p.z
    if(!join)return
    metres+=travel
    cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity)
    last=age.value;mesh.visible=true
    geometry.setDrawRange(0,count*12)
    lengths.needsUpdate=positions.needsUpdate=stamps.needsUpdate=true
  }
  return {mesh,update}
}
