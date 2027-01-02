import * as T from 'three'
import {markLift,playerFleet,tracks,type Surface} from './vehiclePose.ts'
import {launchHeight} from './games/launch.ts'
import type {CrashRoll} from './crashRoll.ts'
import type {WheelSupport} from './vehiclePose.ts'
import type {Player} from './motion.ts'
import {pools,snowfall} from './wetness.ts'
import {telemetry} from './telemetry.ts'
import {winter} from './season.ts'

// The two rear contact patches share one fixed-size ring. Each entry
// owns its endpoints so an interrupted slide never bridges a teleport.
// Marks in snow last until the ring comes round. Like on asphalt, only
// sliding or braking tyres leave them.
const wetAge=10
const capacity=winter?900:256
const fade=winter?[150,240]:[8,17],stride=winter?.5:.16,ink=winter?'.10,.12,.16':'.004,.003,.002'
type Spray=(x:number,y:number,z:number,u:number,v:number,slip:number,dist:number,wet:boolean)=>void
export function tyreTracks(road:Surface,spray?:Spray){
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
  let cursor=0,count=0,previous=-1,x=0,z=0,last=-Infinity,metres=0
  const ends=Array.from({length:4},()=>new T.Vector3())
  const targets=Array.from({length:4},()=>new T.Vector3())
  // A crash can move a wheel across its own axle. Construct each strip
  // perpendicular to that wheel's actual path, even during a pure spin.
  type Footprint={x:number;z:number;y:number;metres:number;down:boolean}
  const history=new WeakMap<object,{frame:number;model:number;version:number;feet:Footprint[]}>()
  let frame=0,budget=0,wet=false
  const buffers=[lengths,positions,stamps].map(a=>({a,tail:{start:0,count:0},head:{start:0,count:0}}))
  let first=0
  // The ring is written consecutively by every car in this frame.
  // Upload only those rows, splitting once at the wrap boundary.
  function upload(){
    for(const {a,tail,head} of buffers){
      const row=8*a.itemSize
      tail.start=first*row
      tail.count=((cursor>first?cursor:capacity)-first)*row
      head.count=cursor<=first?cursor*row:0
      a.clearUpdateRanges()
      a.updateRanges.push(tail)
      if(head.count)a.updateRanges.push(head)
      a.needsUpdate=true
    }
  }
  function trace(id:object,x:number,y:number,z:number,u:number,v:number,model:number,side:number,spin:number,
    locked:number,hit?:CrashRoll,support?:WheelSupport,version=0){
    if(!budget||hit?.air||Math.abs(side)+Math.abs(spin)*1.5+locked<.8)return
    budget--
    let h=history.get(id)
    if(!h){
      h={frame:-1,model,version,feet:Array.from({length:4},()=>({x:0,z:0,y:0,metres:0,down:false}))}
      history.set(id,h)
    }
    const join=h.frame===frame-1&&model===h.model&&version===h.version
    h.frame=frame;h.model=model;h.version=version
    const [front,rear,half]=tracks[model]
    const raised=hit?hit.lift>.05+Math.abs(Math.sin(hit.angle))*half:false
    let wrote=false
    for(let axle=0;axle<2;axle++){
      const d=axle?-rear:front,slip=Math.abs(side+spin*d)+locked
      let row=-1
      for(let i=0;i<2;i++){
        const f=h.feet[2*axle+i],offset=i?half:-half
        if(slip<.8||hit&&(hit.angle*offset>.045||raised)){
          f.down=false;continue
        }
        const px=x+u*d-v*offset,pz=z+v*d+u*offset
        const dx=px-f.x,dz=pz-f.z,sq=dx*dx+dz*dz
        if(join&&f.down&&sq<.035)continue
        const py=support?support.contact(d,offset):road(px,pz,y)+markLift
        if(join&&f.down&&sq<6.25&&Math.abs(py-f.y)<.65){
          const dist=Math.sqrt(sq),sx=-dz*.108/dist,sz=dx*.108/dist
          const mark=Math.min(1,.18+slip*.15)*(wet&&!winter?.45:1)
          if(row<0){
            row=cursor*8;cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity)
            // Empty the other wheel if it is lifted or moving too slowly.
            for(let j=0;j<4;j++)positions.setXYZ(row+4+j,px,py,pz)
          }
          for(let j=0;j<2;j++){
            const edge=j?1:-1,k=row+j
            positions.setXYZ(k,f.x+sx*edge,f.y,f.z+sz*edge)
            positions.setXYZ(k+2,px+sx*edge,py,pz+sz*edge)
            lengths.setX(k,f.metres);lengths.setX(k+2,f.metres+dist)
            stamps.setXYZ(k,edge,mark,age.value);stamps.setXYZ(k+2,edge,mark,age.value)
          }
          row+=4;f.metres+=dist;wrote=true
          if(slip>2.4)spray?.(px,py,pz,dx/dist,dz/dist,slip,dist,wet)
        }else f.metres=0
        f.x=px;f.z=pz;f.y=py;f.down=true
      }
    }
    if(!wrote)return
    wetOnly=false;last=age.value;mesh.visible=true;geometry.setDrawRange(0,count*12)
    // Append to the same fixed ring and draw call as ordinary braking.
    upload()
  }
  let version=-1,reported=false,previousAxle=2,wetOnly=true
  function update(p:Player,dt:number,rain=false,detail=true){
    frame++;budget=dt>0?5:0;wet=rain
    age.value+=dt*(winter?1+2*snowfall.value:1)
    if(count&&(age.value-last>fade[1]||!detail&&wetOnly)){
      count=cursor=0;last=-Infinity;wetOnly=true;mesh.visible=false;geometry.setDrawRange(0,0)
    }
    first=cursor
    if(version!==p.poseVersion){version=p.poseVersion;previous=-1}
    const water=p.roadContact?.rain,surface=p.roadContact?.surface
    if(water){
      if(winter||!p.drive||!pools.value||p.belowStreet||p.inClub||p.passage||p.rollHit||p.collisionSpin||
        p.impactDelay||launchHeight.get(p)||!(surface==='asphalt'||surface==='concrete'||surface==='plates'||surface==='pavers'))water.reset()
      else if(dt>0){
        water.sample(p.x,p.z,p.yaw,p.grade,p.model,p.poseVersion,tracks[playerFleet[p.model]],pools.value,dt,detail)
        if(!reported&&Math.abs(p.speed)>2&&Math.max(water.left,water.right)>.5){
          reported=true;telemetry?.used('drive','puddle')
        }
      }
    }
    if(p.drive&&(p.rollHit||p.collisionSpin||p.impactDelay)){
      previous=-1
      if(!launchHeight.get(p)&&p.roadContact?.surface!=='grass'){
        const lock=p.impactDelay?Math.min(Math.abs(p.speed),p.impact?.strength??0)*p.impactDelay:0
        trace(p,p.x,p.y,p.z,Math.sin(p.yaw),-Math.cos(p.yaw),playerFleet[p.model],p.side,p.collisionSpin||0,lock,p.rollHit,undefined,p.poseVersion)
      }
      return
    }
    const axle=p.speed<0&&p.skid<.05?0:2
    const trails=detail&&water?.detail&&Math.max(water.film[axle],water.film[axle+1])>.06?water:undefined
    if(!p.drive||!trails&&p.skid<.05||launchHeight.get(p)){previous=-1;return}
    if(previousAxle!==axle){previous=-1;previousAxle=axle}
    const travel=Math.hypot(p.x-x,p.z-z)
    if(previous===p.model&&travel<stride)return
    const join=previous===p.model&&travel<4.5
    if(!join)metres=0
    const [front,rear,track]=tracks[playerFleet[p.model]]
    const offset=trails&&axle===0?-front:rear
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    let steps=1
    for(let i=0;i<4;i++){
      const lateral=(i<2?-track:track)+(i%2?.103:-.103)
      const px=p.x-offset*sin+cos*lateral,pz=p.z+offset*cos+sin*lateral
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
    const skid=p.skid<.05?0:winter?Math.min(.95,.3+.65*p.skid):Math.min(1,p.skid*1.2)
    if(!join)return
    const length=travel/steps
    for(let step=steps;step>0;step--){
      for(let i=0;i<4;i++){
        const edge=i%2?1:-1,start=cursor*8+(i<2?0:4)+i%2,end=ends[i]
        positions.setXYZ(start,end.x,end.y,end.z)
        end.lerp(targets[i],1/step)
        if(step>1)end.y=road(end.x,end.z,p.y)+markLift
        positions.setXYZ(start+2,end.x,end.y,end.z)
        lengths.setX(start,metres);lengths.setX(start+2,metres+length)
        // Wet rubber clears sooner than skids, using the existing fade.
        const wheel=axle+(i<2?0:1)
        const trail=trails?.film[wheel]??0
        const mark=Math.max(skid,.55*trail)
        const stamp=age.value-(mark>skid?wetAge:0)
        stamps.setXYZ(start,edge,mark,stamp)
        stamps.setXYZ(start+2,edge,mark,stamp)
      }
      metres+=length
      cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity)
    }
    if(skid)wetOnly=false
    last=Math.max(last,age.value-(skid?0:wetAge));mesh.visible=true
    geometry.setDrawRange(0,count*12)
    upload()
  }
  return {mesh,update,trace}
}
