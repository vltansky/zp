import * as T from 'three'
import {markLift,playerFleet,tracks,type Surface} from './vehiclePose.ts'
import type {Player} from './motion.ts'
import {snowfall} from './wetness.ts'
import {winter} from './season.ts'

// The two rear contact patches share one fixed-size ring. Each entry
// owns its endpoints so an interrupted slide never bridges a teleport.
// In snow every metre leaves a rut, which lasts until the ring comes round.
const capacity=winter?900:256
const fade=winter?[150,240]:[8,17],stride=winter?.5:.16,ink=winter?'.10,.12,.16':'.004,.003,.002'
export function tyreTracks(road:Surface){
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
        tread=vec3(metres,stamp.x,stamp.y*(1.-smoothstep(${fade[0]}.,${fade[1]}.,age-stamp.z)));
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
        gl_FragColor=vec4(${ink},tread.z*edge*mix(.62,.43+.39*block*groove,detail));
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
  const targets=Array.from({length:4},()=>new T.Vector3())
  function update(p:Player,dt:number){
    age.value+=dt*(winter?1+2*snowfall.value:1)
    if(age.value-last>fade[1]&&count){count=cursor=0;mesh.visible=false;geometry.setDrawRange(0,0)}
    if(!p.drive||!(winter||p.skid)){previous=-1;return}
    const travel=Math.hypot(p.x-x,p.z-z)
    if(previous===p.model&&travel<stride)return
    const join=previous===p.model&&travel<4.5
    if(!join)metres=0
    const [,rear,track]=tracks[playerFleet[p.model]]
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    let steps=1
    for(let i=0;i<4;i++){
      const lateral=(i<2?-track:track)+(i%2?.103:-.103)
      const px=p.x-rear*sin+cos*lateral,pz=p.z+rear*cos+sin*lateral
      const start=ends[i],target=targets[i].set(px,road(px,pz,p.y)+markLift,pz)
      if(!join)start.copy(target)
      // Keep one segment on flat roads. A chord over a crest can disappear
      // below the surface even when both ends touch it.
      else if(steps===1&&travel>.2){
        const mid=road((px+start.x)/2,(pz+start.z)/2,p.y)+markLift
        if(Math.abs(mid-(start.y+target.y)/2)>.005)steps=Math.ceil(travel/.2)
      }
    }
    previous=p.model;x=p.x;z=p.z
    const mark=winter?.5+.45*p.skid:Math.min(1,p.skid*1.2)
    if(!join)return
    const length=travel/steps,begun=cursor
    for(let step=steps;step>0;step--){
      for(let i=0;i<4;i++){
        const edge=i%2?1:-1,start=cursor*8+(i<2?0:4)+i%2,end=ends[i]
        positions.setXYZ(start,end.x,end.y,end.z)
        end.lerp(targets[i],1/step)
        if(step>1)end.y=road(end.x,end.z,p.y)+markLift
        positions.setXYZ(start+2,end.x,end.y,end.z)
        lengths.setX(start,metres);lengths.setX(start+2,metres+length)
        stamps.setXYZ(start,edge,mark,age.value)
        stamps.setXYZ(start+2,edge,mark,age.value)
      }
      metres+=length
      cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity)
    }
    last=age.value;mesh.visible=true
    geometry.setDrawRange(0,count*12)
    if(winter)for(const a of [lengths,positions,stamps]){
      // The longer ring sends only what this step wrote.
      const row=8*a.itemSize,tail=Math.min(steps,capacity-begun)
      a.clearUpdateRanges();a.addUpdateRange(begun*row,tail*row)
      if(steps>tail)a.addUpdateRange(0,(steps-tail)*row)
    }
    lengths.needsUpdate=positions.needsUpdate=stamps.needsUpdate=true
  }
  return {mesh,update}
}
