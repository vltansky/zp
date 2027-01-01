import * as T from 'three'
import {poseFrames,poseRow,type Baked} from './poses.ts'
import type {Look,Slot} from './stadium.ts'

// Full 3D supporters from the scanned passers-by of realPeople.ts. Every fan is
// an instance; the pose, the hop and the clap run on the GPU from a clock, so
// nothing is uploaded while the player stands still.

const unit=1/8000
export type Scan={name:string;near:T.BufferGeometry;far:T.BufferGeometry;map:T.Texture;shirtMean:number;hairMean:number;female:boolean;dyed:boolean;grey:boolean}

/** The scans already loaded by the street crowd, near and far level of each. */
export function findScans(root:T.Object3D):Scan[]|undefined{
  const found=new Map<string,T.InstancedMesh[]>()
  root.traverse(o=>{
    if(!(o instanceof T.InstancedMesh))return
    const m=o.material as T.MeshStandardMaterial
    if(!m.name?.startsWith('Real | ')||!m.userData.look)return
    const list=found.get(m.name)??[]
    list.push(o);found.set(m.name,list)
  })
  if(!found.size)return
  return [...found.entries()].map(([name,[near,far]])=>{
    const m=near.material as T.MeshStandardMaterial,look=m.userData.look as {female:boolean;dyed:boolean;grey:boolean}
    const copy=(o:T.InstancedMesh)=>{
      const g=new T.BufferGeometry()
      for(const key of ['position','normal','uv','skinIndex','skinWeight'])g.setAttribute(key,o.geometry.getAttribute(key))
      g.setIndex(o.geometry.index)
      return g
    }
    return {name,near:copy(near),far:copy(far??near),map:m.map!,shirtMean:m.userData.shirtMean,hairMean:m.userData.hairMean,
      female:look.female,dyed:look.dyed,grey:look.grey}
  })
}

/** The crowd follows the match by allegiance: x neutral, y Shakhtar, z Tavriya.
 * `fanBeat` is each side's own clock of the songs, so a faster tempo never
 * jumps the phase; `fanLift` scales the hops, `fanRoar` adds quick hops even
 * to seated people after a goal. */
type Mood={fanBeat:{value:T.Vector3};fanLift:{value:T.Vector3};fanRoar:{value:T.Vector3}}
export type Clock={fanTime:{value:number};fanPoses:{value:T.Texture};fanPocket:{value:T.Vector4[]};fanLod:{value:T.Vector4};fanLetters:{value:T.Texture}}&Mood
export function clock(baked:Baked,letters:T.Texture):Clock{
  return {fanTime:{value:0},fanPoses:{value:baked.texture},fanPocket:{value:[new T.Vector4(),new T.Vector4()]},fanLod:{value:new T.Vector4(0,0,1e6,1)},fanLetters:{value:letters},
    fanBeat:{value:new T.Vector3()},fanLift:{value:new T.Vector3(1,1,1)},fanRoar:{value:new T.Vector3()}}
}

// Pose lookup, the pocket round the player and the fade to the impostors.
// `fanLod` is the centre of the close set, its cut and the width of the fade.
export const fanPars=`
  attribute vec4 fanPose;
  uniform highp sampler2D fanPoses;
  uniform float fanTime;
  uniform vec4 fanPocket[2];
  uniform vec4 fanLod;
  uniform vec3 fanBeat,fanLift,fanRoar;
  float fanCycle;
  vec3 fanShift;
  float fanFade;
  // fanPose.w is the hop height plus ten times the side the fan is on.
  float fanSide(){return floor(fanPose.w/10.+.001);}
  vec3 fanPick(){float s=fanSide();return vec3(step(s,.5),step(.5,s)*step(s,1.5),step(1.5,s));}
  vec4 fanJoint(int x,float t){
    int y=int(t);
    return mix(texelFetch(fanPoses,ivec2(x,y),0),texelFetch(fanPoses,ivec2(x,y+1),0),fract(t));
  }
  mat4 fanBone(float index){
    int x=int(index)*4;
    float t=fanPose.x+fanCycle*${poseFrames}.;
    return mat4(fanJoint(x,t),fanJoint(x+1,t),fanJoint(x+2,t),fanJoint(x+3,t));
  }
  float fanHop(){float h=fanCycle*2.;return h<1.?4.*h*(1.-h):0.;}
  // The song's hop, louder or quieter with the match, and after a goal a
  // quick jump for everyone on the scoring side, in a seat or not.
  float fanLiftY(){
    vec3 k=fanPick();
    float jump=fanPose.w-fanSide()*10.;
    float q=fract(fanTime*2.3+fanPose.y)*2.,quick=q<1.?4.*q*(1.-q):0.;
    return jump*dot(fanLift,k)*fanHop()+dot(fanRoar,k)*quick;
  }
  float fanScore(vec3 at,vec2 facing){
    vec2 rel=at.xz-fanLod.xy;
    return length(rel)*(dot(rel,facing)<0.?1.6:1.);
  }
  void fanPlace(vec3 at,vec2 facing){
    fanCycle=fract(dot(fanBeat,fanPick())*fanPose.z+fanPose.y);
    fanShift=vec3(0.);fanFade=1.;
    // Round the player's eye, and in the chase view along the line from the
    // camera to the player too. Fans step aside and fade before they fill the lens.
    vec4 p=fanPocket[0],e=fanPocket[1];
    if(p.w>0.){
      vec2 d=at.xz-p.xz;
      float l=length(d);
      if(l<p.w*1.7&&abs(at.y+1.-p.y)<1.6){
        fanShift.xz+=d/max(l,.001)*(p.w*1.7-l)*.45;
        fanFade=smoothstep(p.w*.55,p.w,l);
      }
    }
    if(e.w>0.){
      vec2 ray=p.xz-e.xz;
      float k=clamp(dot(at.xz-e.xz,ray)/max(dot(ray,ray),.001),0.,1.);
      float l=length(at.xz-e.xz-ray*k);
      // Only those tall enough to cut the sight line.
      if(at.y+1.9>mix(e.y,p.y-.9,k))fanFade=min(fanFade,smoothstep(e.w*.6,e.w,l));
    }
    fanFade=min(fanFade,1.-smoothstep(fanLod.z-fanLod.w,fanLod.z,fanScore(at,facing)));
  }
  vec3 fanLocal(vec3 v){
    #ifdef USE_INSTANCING
      return transpose(mat3(instanceMatrix))*v/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
    #else
      return v;
    #endif
  }
`
const fanStart=`
  #ifdef USE_INSTANCING
    fanPlace(instanceMatrix[3].xyz,normalize(instanceMatrix[2].xz));
  #endif
`
const dither=`
  varying float vFanFade;
  float fanNoise(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
`

function fanBody(m:T.MeshStandardMaterial,c:Clock,baked:Baked,scan:Scan){
  m.customProgramCacheKey=()=>'matchday-fan'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,c)
    s.uniforms.shirtMean={value:scan.shirtMean}
    s.uniforms.hairMean={value:scan.hairMean}
    s.vertexShader=`
      #define USE_SKINNING
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute vec4 fanDye,fanTrim,fanCrown;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      flat varying vec4 vFanDye,vFanTrim,vFanCrown;
      varying vec3 vFanBody;
      varying float vFanHead,vFanFade;
      ${fanPars}
      mat4 getBoneMatrix(float index){return fanBone(index);}
    `+s.vertexShader
      .replace('#include <skinning_pars_vertex>','')
      .replace('#include <skinbase_vertex>',fanStart+'#include <skinbase_vertex>')
      .replace('#include <begin_vertex>',`
        vec3 transformed=position*${unit};
        vFanBody=transformed;
        vFanDye=fanDye;vFanTrim=fanTrim;vFanCrown=fanCrown;
        vFanHead=dot(skinWeight,step(abs(skinIndex-${baked.index('head')}.),vec4(.5)));
        vFanFade=fanFade;
      `)
      .replace('#include <skinning_vertex>',`
        #include <skinning_vertex>
        transformed.y+=fanLiftY();
        transformed+=fanLocal(fanShift);
      `)
    // Alpha marks what may be dyed, as in realPeople.ts: hair on the head,
    // the shirt below it. Shirts get a club pattern and lettering on the back.
    s.fragmentShader=`
      flat varying vec4 vFanDye,vFanTrim,vFanCrown;
      varying vec3 vFanBody;
      varying float vFanHead;
      uniform float shirtMean,hairMean;
      uniform sampler2D fanLetters;
      ${dither}
    `+s.fragmentShader.replace('#include <map_fragment>',`
      if(fanNoise()>vFanFade)discard;
      #include <map_fragment>
      float marked=smoothstep(.85,.4,diffuseColor.a),value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      if(vFanHead>.5)diffuseColor.rgb=mix(diffuseColor.rgb,vFanCrown.rgb*min(value/hairMean,2.6),marked*vFanCrown.w);
      else{
        vec3 cloth=vFanDye.rgb,b=vFanBody;
        float pattern=mod(vFanTrim.w,10.),word=floor(vFanTrim.w/10.+.01);
        // 5: the vertical stripes of Shakhtar, 6: a broad band over the chest.
        float trim=pattern>5.5?step(1.29,b.y)*step(b.y,1.42):pattern>4.5?step(.5,fract(b.x*5.5+.25)):
          pattern>3.5?step(.5,fract(b.y*6.5)):pattern>2.5?smoothstep(.165,.185,abs(b.x)):
          pattern>1.5?step(0.,b.x):pattern>.5?step(abs(b.y-1.25),.05):0.;
        if(word>.5&&b.z< -.02){
          vec2 q=vec2((.16-b.x)/.32,(b.y-1.06)/.32);
          // Letters take the other colour of whatever they are printed on.
          if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)trim=mix(trim,1.-trim,texture2D(fanLetters,vec2(q.x,(4.-word+q.y)/4.)).r);
        }
        cloth=mix(cloth,vFanTrim.rgb,trim);
        diffuseColor.rgb=mix(diffuseColor.rgb,cloth*min(.74*value/shirtMean,1.2),marked*vFanDye.w);
      }
      diffuseColor.a=1.;
    `)
  }
  return m
}

// A scarf round the neck: tails down the chest, a band round the back of the
// neck. Bind space, fixed to the upper spine.
function neckScarf(baked:Baked){
  const n=baked.bind('neck_01'),points:{p:T.Vector3;w:T.Vector3;u:number}[]=[]
  const across=new T.Vector3(.047,0,0),up=new T.Vector3(0,.04,0)
  for(let i=0;i<=5;i++){const t=i/5;points.push({p:new T.Vector3(.065,-.44+.34*t,.15-.05*t),w:across,u:t*.3})}
  for(let i=0;i<=12;i++){
    const a=(50+i*260/12)*Math.PI/180
    points.push({p:new T.Vector3(Math.sin(a)*.085,-.07,Math.cos(a)*.08+.005),w:up,u:.3+.4*i/12})
  }
  for(let i=0;i<=5;i++){const t=i/5;points.push({p:new T.Vector3(-.065,-.1-.34*t,.1+.05*t),w:across,u:.7+.3*t})}
  const position:number[]=[],uv:number[]=[],index:number[]=[]
  for(const [i,{p,w,u}] of points.entries()){
    const c=p.clone().add(n)
    position.push(...c.clone().sub(w).toArray(),...c.clone().add(w).toArray())
    uv.push(u,0,u,1)
    if(i)index.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// A scarf held up between two fists: position.x runs from one end to the
// other, 0 and 1 at the hands; position.y across it.
function heldScarf(){
  const position:number[]=[],uv:number[]=[],index:number[]=[],n=20
  for(let i=0;i<=n;i++){
    const s=-.35+1.7*i/n
    position.push(s,-1,0,s,1,0)
    uv.push(i/n,0,i/n,1)
    if(i)index.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(position.map((_,i)=>i%3===2?1:0),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}
function scarfCloth(m:T.MeshStandardMaterial,c:Clock,baked:Baked,held:boolean){
  const chest=baked.index('spine_03'),[l,r]=['_l','_r'].map(s=>({bone:baked.index('hand'+s),grip:baked.bind('middle_01'+s).lerp(baked.bind('hand'+s),.35)}))
  const vec=(v:T.Vector3)=>`vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`
  m.customProgramCacheKey=()=>held?'matchday-scarf-held':'matchday-scarf'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,c)
    s.vertexShader=`
      varying float vFanFade,vFanScarf;
      ${fanPars}
    `+s.vertexShader
      .replace('#include <beginnormal_vertex>',fanStart+(held?`
        vec3 fanL=(fanBone(${l.bone}.)*vec4(${vec(l.grip)},1.)).xyz,fanR=(fanBone(${r.bone}.)*vec4(${vec(r.grip)},1.)).xyz;
        vec3 fanSpan=fanR-fanL,fanAlong=normalize(fanSpan+vec3(.0001));
        float fanS=position.x,fanT=position.y;
        vec3 fanAt=fanS<0.?fanL+vec3(0.,fanS*1.05,0.)+fanAlong*fanT*.085:fanS>1.?fanR+vec3(0.,(1.-fanS)*1.05,0.)+fanAlong*fanT*.085:
          mix(fanL,fanR,fanS)+vec3(0.,fanT*.09-.07*4.*fanS*(1.-fanS),0.);
        vec3 objectNormal=normalize(cross(fanAlong,vec3(0.,1.,0.))+vec3(0.,.001,0.));
      `:`
        mat4 fanChest=fanBone(${chest}.);
        vec3 objectNormal=mat3(fanChest)*normal;
        vec3 fanAt=(fanChest*vec4(position,1.)).xyz;
      `))
      .replace('#include <begin_vertex>',`
        vec3 transformed=fanAt;
        transformed.y+=fanLiftY();
        transformed+=fanLocal(fanShift);
        vFanFade=fanFade;
        vFanScarf=step(1.5,fanSide());
      `)
    // Knitted on both faces, so the name reads from behind as well. The
    // upper half of the map is Shakhtar's scarf, the lower one Tavriya's.
    s.fragmentShader='varying float vFanScarf;\n'+dither+s.fragmentShader.replace('#include <map_fragment>',`
      if(fanNoise()>vFanFade)discard;
      vec2 fanUv=vec2(vMapUv.x,.5+.5*vMapUv.y-.5*vFanScarf);
      if(!gl_FrontFacing)fanUv.x=1.-fanUv.x;
      diffuseColor*=texture2D(map,fanUv);
    `)
  }
  return m
}

const tint=new T.Color()
type Batch={mesh:T.InstancedMesh;attributes:T.InstancedBufferAttribute[]}
function batch(g:T.BufferGeometry,m:T.Material,size:number,names:string[]):Batch{
  const geometry=new T.BufferGeometry()
  for(const [key,a] of Object.entries(g.attributes))geometry.setAttribute(key,a)
  geometry.setIndex(g.index)
  const attributes=names.map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,a)
    return a
  })
  const mesh=new T.InstancedMesh(geometry,m,size)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.castShadow=false
  mesh.receiveShadow=true
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),1)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return {mesh,attributes}
}

export type FanWrite={slot:Slot;look:Look;near:boolean}
/** Instanced meshes for `size` fans: two levels of every scan and both scarves. */
export function fanMeshes(scans:Scan[],baked:Baked,c:Clock,size:number,scarfMap:T.Texture){
  const group=new T.Group()
  group.name='Matchday fans'
  const bodies=scans.map(scan=>{
    const m=fanBody(new T.MeshStandardMaterial({map:scan.map,roughness:.82}),c,baked,scan)
    m.name='Matchday fan | '+scan.name
    return [scan.near,scan.far].map(g=>batch(g,m,size,['fanPose','fanDye','fanTrim','fanCrown']))
  })
  const scarfMaterial=(held:boolean)=>scarfCloth(new T.MeshStandardMaterial({map:scarfMap,roughness:.92,side:T.DoubleSide}),c,baked,held)
  const scarves=[batch(neckScarf(baked),scarfMaterial(false),size,['fanPose']),batch(heldScarf(),scarfMaterial(true),size,['fanPose'])]
  for(const b of [...bodies.flat(),...scarves])group.add(b.mesh)
  const all=[...bodies.flat(),...scarves],matrix=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),scale=new T.Vector3(),at=new T.Vector3()
  const room=new T.Box3()
  let triangles=0
  return {
    group,
    get triangles(){return triangles},
    /** Rewrites every instance. Cheap: a few hundred fans, only when the set changes. */
    write(list:readonly FanWrite[]){
      for(const b of all)b.mesh.count=0
      room.makeEmpty()
      triangles=0
      for(const {slot,look,near} of list){
        at.set(slot.x,slot.y,slot.z)
        room.expandByPoint(at)
        matrix.compose(at,q.setFromAxisAngle(up,slot.yaw),scale.setScalar(slot.scale))
        const pose=[poseRow(look.pose),slot.phase,slot.rate,slot.jump+10*slot.side] as const
        const body=bodies[look.kind][near?0:1],i=body.mesh.count++
        body.mesh.setMatrixAt(i,matrix)
        const [p,dye,trim,crown]=body.attributes,scan=scans[look.kind]
        p.setXYZW(i,...pose)
        tint.set(look.shirt)
        dye.setXYZW(i,tint.r,tint.g,tint.b,scan.dyed?1:0)
        tint.set(look.trim)
        trim.setXYZW(i,tint.r,tint.g,tint.b,look.pattern+10*look.word)
        tint.set(look.crown)
        crown.setXYZW(i,tint.r,tint.g,tint.b,scan.grey?1:0)
        triangles+=body.mesh.geometry.index!.count/3
        if(look.scarf){
          const scarf=scarves[look.scarf-1],k=scarf.mesh.count++
          scarf.mesh.setMatrixAt(k,matrix)
          scarf.attributes[0].setXYZW(k,...pose)
          triangles+=scarf.mesh.geometry.index!.count/3
        }
      }
      for(const {mesh,attributes} of all){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        // Head, raised arms and a hop around everybody in this set.
        room.getBoundingSphere(mesh.boundingSphere!).radius+=2.6
        for(const a of [mesh.instanceMatrix,...attributes]){
          a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
        }
      }
    },
    materials:()=>[...new Set(all.map(b=>b.mesh.material as T.Material))],
    dispose(){
      for(const b of all)b.mesh.dispose()
    }
  }
}
type Fans=ReturnType<typeof fanMeshes>
