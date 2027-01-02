import {throngRoom} from './cityDay/mode.ts'
import {holdFrames,holdRow,holdRows,holdStrips} from './handheldPose.ts'
import {handheld} from './handheldProps.ts'
import {stumbleRows,stumbleStrips,stumbleView} from './stumblePose.ts'
import {fallPose} from './stumble.ts'
import {walkGrade} from './walkGrade.ts'
import {doorstep} from './doorsteps.ts'
import {entryPlacement} from './boarding.ts'
import shapes from '../data/crowdShapes.json' with {type:'json'}
import {knit,drape} from './knit.ts'
import {bounceShader} from './bounceLight.ts'
import {complexions} from './complexions.ts'
import type {hairCards} from './hairCards.ts'
import {tailor,summerTop,forearms,tan} from './outfit.ts'
import {figure,figureShader,skirtHang} from './figure.ts'
import {firstStepSample} from './pivot.ts'
import {pivotRows,pivotStrips} from './pivotStrips.ts'
import {shoeCheck} from './shoeCheck.ts'
import {stairRows,stairStrips} from './stairStrips.ts'
import type {Elevation} from './types.ts'
import {portraitIndex,portraitShader,portraitPart,features,garb,hemline,trouserDye,blink,glance} from './portrait.ts'
import {contact} from './contact.ts'
import {farCrowd,farWalker} from './crowdFar.ts'
import {recolor,rematrix} from './instanceTint.ts'
import {entryFrames,riseDuration,strides} from './stride.ts'
import {realPeople} from './realPeople.ts'
import {eyeCode,eyesAhead,faceSeen} from './scanFace.ts'
import {scanKind} from './playerScan.ts'
import {outfitOf} from './wardrobe.ts'
import {manners} from './manners.ts'
import {personalEffects} from './personalEffects.ts'
import * as T from 'three'
import {pedestrianLimit,type FootTraffic} from './footTraffic.ts'
import {crowdRoom,guestLimit,standIns} from './peerCrowd.ts'
import parts from '../data/pedestrians.json'

type Skin=T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
const frames=32,restFrames=48
const restStart=(frames+1)*strides.length
const leftStart=restStart+restFrames+1,rightStart=leftStart+restFrames+1
const benchStart=rightStart+restFrames+1,riseStart=benchStart+restFrames+1,riseFrames=32
const coachStart=riseStart+riseFrames+1,vanStart=coachStart+entryFrames+1
const exitStart=vanStart+entryFrames+1
const stairsStart=exitStart+entryFrames+1,pivotStart=stairsStart+stairRows,startRow=pivotStart+pivotRows
const startFrames=frames/2+1,stumbleStart=startRow+strides.length*startFrames
const holdStart=stumbleStart+stumbleRows
const slumpStart=holdStart+holdRows,easeStart=slumpStart+restFrames+1,asideStart=easeStart+restFrames+1
const shoeStart=asideStart+restFrames+1,shoeFrames=64,atlasRows=shoeStart+shoeFrames+1
const postures=[slumpStart,easeStart,asideStart]
// One packed displacement per bind vertex, shared by all distance levels.
// Values are signed half-millimetres to keep the standalone payload small.
const models=new Map(Object.entries(shapes).map(([part,bytes])=>
  [part,new T.Int8BufferAttribute(Int8Array.from(atob(bytes),c=>c.charCodeAt(0)),4)]))

// Summer cottons. games/kioskScene.ts picks shirts by index.
const tops=[0x33456b,0xf0eee8,0xb0352f,0x7fa9cc,0xc98a4b,0x2b2d31,0xdfe0dc,0x7d8a63,0xe3cd9f]
// Skirts and dresses. Every third one is dark.
const robes=[0x2a2f45,0xc4574f,0xe9e2d3,0x2b2a2d,0x4f86a3,0xd9a7a0,0x5a3345,0x6f8f6a,0xb8b2a6].map(v=>new T.Color(v))
const pants=[0x6d6f73,0x2d3b55,0xb7a98c,0x2a2b2e,0x5b7698]
const shoes=[0xd8d5cd,0x46413e,0x72452d,0x232120,0xe6e3dc,0x382b24,0xa58a68]
const hair=[0x4b3324,0x33251e,0x9f988c,0x1f1b1c,0x8a6a47]
const palette=(values:number[])=>values.map(v=>new T.Color(v))

function write4(attribute:T.InstancedBufferAttribute,index:number,x:number,y:number,z:number,w:number){
  const a=attribute.array,i=index*4
  const fx=Math.fround(x),fy=Math.fround(y),fz=Math.fround(z),fw=Math.fround(w)
  if(a[i]===fx&&a[i+1]===fy&&a[i+2]===fz&&a[i+3]===fw)return false
  a[i]=fx;a[i+1]=fy;a[i+2]=fz;a[i+3]=fw
  return true
}
function uploadSlice(attribute:T.BufferAttribute,start:number,end:number){
  for(const r of attribute.updateRanges){
    start=Math.min(start,r.start)
    end=Math.max(end,r.start+r.count)
  }
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(start,end-start)
  attribute.needsUpdate=true
}

// Sample the actual walk once before the playable character starts its
// mixer. All parts of Sam share one skeleton with an identity bind matrix.
function* bake(body:T.Group,skin:Skin,clips:T.AnimationClip[],height:Elevation){
  const stumble=stumbleStrips(body,stumbleStart)
  const hold=holdStrips(body,holdStart)
  const turns=pivotStrips(body,pivotStart)
  const stairs=stairStrips(body,height,stairsStart)
  const mixer=new T.AnimationMixer(body)
  const stride=skin.skeleton.bones.length*16
  const data=new Float32Array(stride*atlasRows)
  function sample(row:number,t:number,apply?:()=>void){
    mixer.setTime(t)
    apply?.()
    write(row)
  }
  function write(row:number){
    body.updateMatrixWorld(true)
    skin.skeleton.update()
    data.set(skin.skeleton.boneMatrices!,row*stride)
  }
  // End each strip with its own first frame. Both shader interpolation
  // and attached objects can then read row+1 without crossing into another gait.
  for(const [index,stride] of strides.entries()){
    yield
    const walk=T.AnimationClip.findByName(clips,stride.name)
    if(!walk)throw Error('Missing pedestrian stride '+stride.name)
    mixer.clipAction(walk).play()
    for(let i=0;i<=frames;i++)sample(index*(frames+1)+i,i%frames/frames*walk.duration)
    // The first step joins the unmodified walk at phase .75. The
    // extra endpoint keeps the last interpolated pair within this strip.
    for(let i=0;i<startFrames;i++){
      const phase=.25+i/frames
      mixer.setTime(phase*walk.duration)
      turns.start(phase,()=>write(startRow+index*startFrames+i))
    }
    mixer.stopAllAction()
  }
  for(const [name,start] of [['Idle',restStart],['WaitLeft',leftStart],['WaitRight',rightStart],['Bench',benchStart],['Rise',riseStart],['BoardCoach',coachStart],['BoardVan',vanStart],['ExitVan',exitStart],['BenchSlump',slumpStart],['BenchEase',easeStart],['BenchAside',asideStart],['ShoeCheck',shoeStart]] as const){
    yield
    const clip=T.AnimationClip.findByName(clips,name)!
    const action=mixer.clipAction(clip).play()
    const loops=start<riseStart||start>=slumpStart&&start<shoeStart
    const count=loops?restFrames:name==='Rise'?riseFrames:name==='ShoeCheck'?shoeFrames:entryFrames
    // Idle loops. The final sample of the rise must be upright, or the
    // actor snaps back onto the bench just before taking the first step.
    if(!loops){
      action.setLoop(T.LoopOnce,1)
      action.clampWhenFinished=true
    }
    for(let i=0;i<=count;i++)sample(start+i,i/count*clip.duration)
    mixer.stopAllAction()
  }
  mixer.clipAction(T.AnimationClip.findByName(clips,'Idle')!).play()
  yield
  turns.bake((row,fit)=>sample(row,0,fit))
  stumble((row,fit)=>sample(row,0,fit))
  const idle=T.AnimationClip.findByName(clips,'Idle')!.duration
  hold((row,t,fit)=>sample(row,t*idle,fit))
  mixer.stopAllAction()
  const easy=T.AnimationClip.findByName(clips,'WalkEasy')!
  mixer.clipAction(easy).play()
  yield
  stairs.bake((row,t,fit)=>sample(row,t*easy.duration,fit))
  mixer.stopAllAction()
  mixer.uncacheRoot(body)
  body.updateMatrixWorld(true)
  // Pack GPU bone matrices as RGBA16F (sub-mm precision in [-2, 2] m): halves
  // bone atlas VRAM (6.36 -> 3.18 MB) and vertex-shader fetch bandwidth.
  const half=new Uint16Array(data.length)
  for(let i=0;i<data.length;i++)half[i]=T.DataUtils.toHalfFloat(data[i])
  const texture=new T.DataTexture(half,stride/4,atlasRows,T.RGBAFormat,T.HalfFloatType)
  texture.needsUpdate=true
  return {texture,data,stairs,turns}
}

function animated(m:T.MeshStandardMaterial|T.MeshDepthMaterial,texture:T.DataTexture,dyed:boolean,part='',garment='',atlas?:ReturnType<typeof complexions>,legs=garment==='pants'){
  const isDepth=m instanceof T.MeshDepthMaterial
  m.customProgramCacheKey=()=>isDepth?'pedestrian-depth':'pedestrian-'+part+'-'+garment+'-'+dyed
  m.onBeforeCompile=s=>{
    s.uniforms.poses={value:texture}
    s.vertexShader=`
      ${isDepth?'':'#define FIGURE_LIT'}
      #define USE_SKINNING
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute vec4 stepPhase;
      // Slope under both feet, then the build with the complexion, and the stoop.
      attribute vec4 walkSlope;
      uniform highp sampler2D poses;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      vec4 joint(int x,float walk){
        float t=stepPhase.x;
        int y=int(t);
        vec4 v=vec4(0.);
        if(walk>0.)v=mix(texelFetch(poses,ivec2(x,y),0),texelFetch(poses,ivec2(x,y+1),0),fract(t));
        if(walk<1.){
          int r=int(stepPhase.z);
          vec4 rest=mix(texelFetch(poses,ivec2(x,r),0),texelFetch(poses,ivec2(x,r+1),0),fract(stepPhase.z));
          v=mix(rest,v,walk);
        }
        return v;
      }
      mat4 getBoneMatrix(float index){
        int x=int(index)*4;
        // Upper arm to fingertips: people swing their arms unequally, and
        // one with a bag hardly at all.
        float walk=stepPhase.y;
        if(index>9.5&&index<28.5)walk*=floor(stepPhase.w)/32.;
        else if(index>29.5&&index<49.5)walk*=fract(stepPhase.w)*32./31.;
        return mat4(joint(x,walk),joint(x+1,walk),joint(x+2,walk),joint(x+3,walk));
      }
    `+s.vertexShader.replace('#include <skinning_pars_vertex>','')
    // Both distance levels and the depth pass fit the sole after skinning.
    // Fade up the shin to keep the hips and attached accessories upright.
    s.vertexShader=s.vertexShader.replace('#include <skinning_vertex>',`
      #include <skinning_vertex>
      ${legs&&(garment||!isDepth)?skirtHang:''}
      ${figureShader}
      transformed.y+=dot(walkSlope.xy,transformed.xz)*(1.-smoothstep(.18,.62,transformed.y));
    `)
    // All dyed instances share one compiled program. Keep material-specific
    // exposure in a uniform so draw order cannot recolour other garments.
    if(garment)tailor(s,garment)
    if(garment==='top'&&dyed)drape(s,'fabric')
    portraitShader(s,part,atlas)
    if(part==='skin'&&!isDepth){
      const tone='flat varying float complexionTone;\n'
      s.vertexShader=tone+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncomplexionTone=fract(walkSlope.z);')
      s.fragmentShader=tone+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=${tan};`)
    }
    if(part===''&&!garment&&!isDepth&&dyed){
      const varying='varying vec3 shoeAt; flat varying float shoeKind;\n'
      s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshoeAt=vec3(abs(position.x)-.201,position.yz);shoeKind=fract(walkSlope.z*13.);')
      // One pair of lasts: canvas shoes with a pale sole, sandals, or Sam's own.
      s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float px=clamp(length(fwidth(shoeAt)),.0004,.01);
        if(shoeKind<.34){
          float strap=min(min(abs(shoeAt.z-.12),abs(shoeAt.z-.07)),max(abs(shoeAt.y-.062),shoeAt.z-.02))-.011;
          float open=smoothstep(-px,px,strap)*smoothstep(.019-px,.019+px,shoeAt.y);
          float tone=fract(shoeKind*76.9);
          diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.5,.285,.155)*mix(1.12,.72,tone),open);
        }else if(shoeKind<.78){
          float sole=1.-smoothstep(.023-px,.023+px,shoeAt.y+.02*smoothstep(.1,.2,shoeAt.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.61,.57),sole);
          float lace=step(abs(shoeAt.x),.021)*step(.05,shoeAt.z)*step(shoeAt.z,.125)*step(.04,shoeAt.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6),lace*.8*smoothstep(-.1,.3,sin(shoeAt.z*520.))*(1.-smoothstep(.001,.004,px)));
        }
      `)
    }
    if(dyed){
      const exposure=m.name.endsWith('bottom')?12:m.name.endsWith('short01')?21:m.name.endsWith('shoes01')?3.6:6
      s.uniforms.clothExposure={value:exposure}
      s.fragmentShader='uniform float clothExposure;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=vec3(clamp(value*clothExposure,.075,${garment==='top'?'1.06':'1.4'}));
        ${garment==='pants'?`
          // The scan's stains read as dirt on light cotton and on skirts.
          // Keep them for denim, with the thighs washed out.
          float blue=smoothstep(.03,.12,vColor.b-vColor.r);
          diffuseColor.rgb=mix(vec3(.62),diffuseColor.rgb,mix(.34,1.,blue)*(1.-.8*robed));
          float thigh=exp(-pow((trouser.x-.66)/.16,2.));
          diffuseColor.rgb*=1.+.42*blue*(1.-robed)*thigh;
          diffuseColor.rgb*=1.-.27*robed;
        `:''}
        ${garment==='top'?'diffuseColor.rgb=mix(vec3(.64),diffuseColor.rgb,mix(.62,.39,smoothstep(.14,.195,abs(fabric.x))*step(2.5,fabric.w)));':''}
      `)
    }
    if(!isDepth)bounceShader(s,'body')
  }
}

export function* crowd(body:T.Group,clips:T.AnimationClip[],height:Elevation,cuts:ReturnType<typeof hairCards>){
  const group=new T.Group()
  const atlas=complexions()
  const tint=palette(hair),shirts=palette(tops),trousers=palette(pants),head=new T.Matrix4()
  cuts.attach(group)
  const skins:Skin[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh&&parts.some(p=>p.name===o.material.name))skins.push(o as Skin)})
  const {texture,data,stairs,turns}=yield* bake(body,skins[0],clips,height)
  const held=handheld(group,skins[0].skeleton,data)
  const effects=personalEffects(group,skins[0].skeleton,data,contact())
  const shadows=new Map<string,T.MeshDepthMaterial>()
  // Batch the torso separately so a short sleeve adds no hidden sweater
  // underneath. Skin and trousers still share draws across both wardrobes.
  const levels=['street','distant','skin','portrait','long','short','longFar','shortFar','hair','hairFar'].map(mode=>{
    const summer=mode.startsWith('short'),outfit=summer||mode.startsWith('long')
    const far=mode==='distant'||mode.endsWith('Far')
    const matrices=new T.InstancedBufferAttribute(new Float32Array(16*crowdRoom),16).setUsage(T.DynamicDrawUsage)
    const faces=new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
    const expressions=new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
    const slopes=new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
    const phases=new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
    const styles=new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
    let hasPortrait=false,hasStyle=false
    const batches=skins.flatMap((o,i)=>{
      const part=parts[i]
      // No cuff is short enough to show the inner lining.
      if(part.name==='Original dark ankle lining')return []
      if(o.material.name!==part.name||o.geometry.index?.count!==part.count)throw Error('Regenerate pedestrian LODs')
      const profile=portraitPart(part.name),arm=summer&&profile==='skin'
      const garment=arm?'arms':part.name.endsWith('top')?'top':part.name.endsWith('bottom')?'pants':''
      // Split the original hair into its own batch. The new head meshes
      // replace Sam's hair completely, including in the shadow pass.
      if(mode.startsWith('hair')!==(profile==='hair'))return []
      if(!arm){
        if(outfit!==(garment==='top'))return []
        if(!far&&(mode==='skin'||mode==='portrait')!==(profile==='skin'))return []
      }
      const indices=arm?null:summer?summerTop(o.geometry,far):
        mode==='portrait'?portraitIndex(o.geometry):part.lod[far?1:0]
      if(Array.isArray(indices)&&indices.length===0)return []
      const g=arm?forearms(far):new T.BufferGeometry()
      if(!arm){
        for(const [key,a] of Object.entries(o.geometry.attributes))g.setAttribute(key,a)
        g.setIndex(indices??o.geometry.index)
      }
      g.setAttribute('stepPhase',phases)
      g.setAttribute('walkSlope',slopes)
      const m=o.material.clone(),name=m.name
      if(arm)m.name='Sam | forearms'
      if(garment==='top')knit(m)
      if(garment){
        const model=models.get(garment==='pants'?'bottom':garment)!
        if(model.count!==g.attributes.position.count)throw Error('Regenerate crowd shapes')
        g.setAttribute('modelDelta',model)
        g.setAttribute('style',styles)
        hasStyle=true
      }
      if(summer&&!arm)m.side=T.DoubleSide
      const dye=name.endsWith('top')?tops:name.endsWith('bottom')?pants:name.endsWith('short01')?hair:name.endsWith('shoes01')?shoes:undefined
      if(profile){
        g.setAttribute('features',faces)
        g.setAttribute('expression',expressions)
        hasPortrait=true
      }
      if(profile==='skin')m.roughness=.68
      if(profile==='eyes')m.roughness=.29
      if(profile==='brows')m.alphaTest=.16
      animated(m,texture,!!dye,profile,garment,atlas)
      // Eyes, eyebrows and inner ankle linings are enclosed by the head/legs
      // and never contribute a shadow pixel; skip casting and depth shaders.
      const castsShadow=profile!=='eyes'&&profile!=='brows'
      const mesh=new T.InstancedMesh(g,m,crowdRoom)
      // All parts of one level share identical instance transforms; one upload feeds every batch.
      mesh.instanceMatrix=matrices
      if(dye){
        mesh.setColorAt(0,new T.Color())
        mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
      }
      if(castsShadow){
        const key=profile+garment
        // The shadow pass must apply the same pre-skinning deformation.
        if(!shadows.has(key)){
          const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
          animated(depth,texture,false,profile,garment)
          shadows.set(key,depth)
        }
        mesh.customDepthMaterial=shadows.get(key)
      }
      mesh.frustumCulled=false
      mesh.castShadow=castsShadow
      mesh.receiveShadow=true
      mesh.matrixAutoUpdate=false
      mesh.matrixWorldAutoUpdate=false
      group.add(mesh)
      return [{mesh,colors:dye&&palette(dye),jersey:dye===tops,legs:dye===pants,colorStart:Infinity,colorEnd:0}]
    })
    return {
      batches,matrices,slopes,phases,styles,faces,expressions,hasPortrait,hasStyle,
      n:0,mStart:Infinity,mEnd:0,pStart:Infinity,pEnd:0,eStart:Infinity,eEnd:0,
      slopesStart:Infinity,slopesEnd:0,facesStart:Infinity,facesEnd:0,stylesStart:Infinity,stylesEnd:0
    }
  })
  const background=farCrowd(m=>animated(m,texture,false,'','',undefined,true),crowdRoom+throngRoom)
  group.add(background.mesh)
  const habits=manners()
  const real=realPeople(group,m=>animated(m,texture,false))
  // Who is drawn as which body. Kept out of view too: the pick depends on who
  // else is about, and nobody may look different after a glance aside.
  const known=new WeakMap<FootTraffic['people'][number],{seed:number;body:number}>()
  // Cached ground grade per walker: skips 5-point terrain probes when stationary
  // or between 0.5 m steps past farWalker.
  const graded=new WeakMap<FootTraffic['people'][number],{x:number;z:number;wy:number;h:number;tall:number;breadth:number;dy:number;gx:number;gy:number}>()
  // All crowd children are identity InstancedMeshes; transforms live in instanceMatrix.
  group.matrixAutoUpdate=false
  group.matrixWorldAutoUpdate=false
  for(const child of group.children){
    child.matrixAutoUpdate=false
    child.matrixWorldAutoUpdate=false
  }
  const grade=new T.Vector2(),support=new T.Matrix4()
  const pose={frame:1,stoop:0,right:1,bag:0,hair:0,real:false,pack:undefined as T.BufferGeometry|undefined,seated:false as boolean|undefined}
  const mat=new T.Matrix4(),axes=new T.Vector3(),sphere=new T.Sphere(new T.Vector3(),1.3)
  const fallAxis=new T.Vector3(),fallRot=new T.Matrix4(),fallYaw=new T.Matrix4()
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  function update(flow:FootTraffic,cam:T.PerspectiveCamera){
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const level of levels){
      level.n=0
      level.mStart=level.pStart=level.eStart=level.slopesStart=level.facesStart=level.stylesStart=Infinity
      level.mEnd=level.pEnd=level.eEnd=level.slopesEnd=level.facesEnd=level.stylesEnd=0
      for(const b of level.batches){b.colorStart=Infinity;b.colorEnd=0}
    }
    effects.start()
    held.start()
    cuts.start()
    background.start()
    real.start()
    habits.tick(flow.seconds)
    let drawn=0,guests=0
    // Other players come first and have places of their own, so a full street
    // never hides one.
    const peers=standIns.walkers,cast=flow.cast,riders=flow.riders,people=flow.people,played=peers.length+cast.length,staged=played+riders.length,street=staged+people.length,throng=flow.throng,total=street+throng.length
    for(let wi=0;wi<total;wi++){
      const guest=wi<peers.length
      const mass=wi>=street,w=guest?peers[wi]:wi<played?cast[wi-peers.length]:wi<staged?riders[wi-played]:mass?throng[wi-street]:people[wi-staged]
      const glide=!guest&&w.acc&&w.speed>.05&&!w.ride&&!w.seated&&!w.reaction?w.acc*w.speed:0
      const wx=glide?w.x+Math.sin(w.heading)*glide:w.x,wz=glide?w.z+Math.cos(w.heading)*glide:w.z
      sphere.center.set(wx,w.y+.9,wz)
      const range=sphere.center.distanceTo(cam.position)
      // A crowd of players steps down to the plain figure sooner.
      const distance=guest?range*1.8:mass?Math.max(range,farWalker+.01):range
      const inside=w.ride?.phase==='aboard',climbing=w.ride?.phase==='climb'
      if(inside&&distance>39)continue
      if(range>15&&!frustum.intersectsSphere(sphere))continue
      // The buffers hold the street limit. Staged people take places from it.
      if(guest){if(guests++>=guestLimit)continue}
      else if(!mass&&drawn++>=pedestrianLimit){
        if(!throng.length)break
        continue
      }
      const distant=distance>18
      const f=features(w.seed)
      let body=-1
      if(w.garb===undefined){
        const last=known.get(w)
        // Bodies that arrive late must not replace Sam in front of the player.
        if(last?.seed===w.seed&&(last.body>=0||distance<=farWalker||!real.ready))body=last.body
        else{
          if(real.ready)body=real.kind(w.seed,f.tile<4)
          known.set(w,{seed:w.seed,body})
        }
        if(body>=0)real.seen(body,distance)
      }
      else if(w.suit!==undefined&&real.ready)body=scanKind(w.suit)
      const tall=body<0?w.scale:w.scale*(f.tile<4?.935:.985)
      const breadth=body<0?w.scale*((f.tile<4?.91:1.015)+.064*f.frame+.038*((w.seed%19)/9-1)):tall*(1+.03*f.frame)
      const fallen=!!(w.reaction?.fall&&w.reaction.age<w.reaction.duration)
      if(climbing)entryPlacement(mat,w.ride!.mount,w.ride!.t,w.ride!.car.service!.coach,tall,breadth,!!w.ride!.exit)
      else if(inside)mat.copy(w.ride!.mount)
      else if(fallen){
        const {tilt,lift}=fallPose(w.reaction!)
        fallAxis.set(w.reaction!.dz,0,-w.reaction!.dx)
        fallRot.makeRotationAxis(fallAxis,tilt)
        fallYaw.makeRotationY(w.heading)
        mat.multiplyMatrices(fallRot,fallYaw).setPosition(wx,w.y+lift*tall,wz)
      }
      else mat.makeRotationY(w.heading).setPosition(wx,w.y,wz)
      mat.scale(axes.set(breadth,tall,tall))
      grade.set(0,0)
      // Stairs, seats and vehicles already have authored support heights. A player
      // may stand on a roof or a bridge.
      if(!guest&&!fallen&&!w.edge.crossing&&!w.ride&&!w.seated){
        const cached=graded.get(w)
        if(cached&&cached.tall===tall&&cached.breadth===breadth&&(
          cached.x===w.x&&cached.z===w.z&&cached.wy===w.y&&cached.h===w.heading||
          distance>farWalker&&(w.x-cached.x)**2+(w.z-cached.z)**2<.25&&Math.abs(w.heading-cached.h)<.15
        )){
          mat.elements[13]=w.y+cached.dy
          grade.set(cached.gx,cached.gy)
        }else{
          walkGrade(grade,mat,flow.ground,height)
          const dy=mat.elements[13]-w.y
          if(cached){cached.x=w.x;cached.z=w.z;cached.wy=w.y;cached.h=w.heading;cached.tall=tall;cached.breadth=breadth;cached.dy=dy;cached.gx=grade.x;cached.gy=grade.y}
          else graded.set(w,{x:w.x,z:w.z,wy:w.y,h:w.heading,tall,breadth,dy,gx:grade.x,gy:grade.y})
        }
      }
      if(distance<farWalker&&!w.edge?.crossing&&!w.ride&&!w.seated){
        const lift=doorstep(w.x,w.z,mat.elements[13])
        if(lift>0){
          mat.elements[13]+=lift
          grade.multiplyScalar(Math.max(0,1-lift/.08))
        }
      }
      support.copy(mat)
      support.elements[1]+=grade.x*tall
      support.elements[9]+=grade.y*tall
      const si=strides.indexOf(w.stride),cycle=w.stride.length,step=si*(frames+1)+(w.phase+glide)%cycle/cycle*frames
      const idle=restStart+w.rest*restFrames
      let t=step,blend=w.blend
      const cover=w.ride||w.seated?0:w.cover??0,raise=w.seated?0:w.raise??0
      let r=cover?holdRow(holdStart,'umbrella',w.rest):idle
      if(w.reaction&&w.reaction.age<w.reaction.duration)({t,r,blend}=stumbleView(w.reaction,stumbleStart,r,t))
      else if(w.festivalPose){
        r=holdRow(holdStart,w.festivalPose,w.rest)
      }
      else if(w.pivot)({t,r,blend}=turns.view(w.pivot,r))
      else if(w.starting)t=startRow+si*startFrames+(firstStepSample(w)-.25)*frames
      else if(climbing)r=(w.ride!.exit?exitStart:w.ride!.car.service!.coach?coachStart:vanStart)+Math.min(.99999,w.ride!.t)*entryFrames
      else if(w.seated){
        const remaining=w.waiting!-riseDuration
        // Sitting down is getting up in reverse.
        if(w.settling)r=riseStart+Math.min(.99999,w.settling/riseDuration)*riseFrames
        else if(remaining>0){
          const loop=(1-remaining%7.8/7.8)*restFrames
          t=postures[habits.posture(w)]+loop;r=benchStart+loop;blend=habits.lean(w)
        }
        else r=riseStart+Math.min(.99999,-remaining/riseDuration)*riseFrames
      }else if(!w.reaction&&(w.waiting||w.ride?.phase==='approach')){
        // During an approach the walk slot is already in use. Keep the
        // original waiting arm until locomotion takes over, then prepare
        // the neutral entry posture before the first step onto the bus.
        const choice=((w.jersey??0)+(w.ride?.stop??w.stop??0))%3
        const pose=(choice===1?leftStart:choice===2?rightStart:restStart)+w.rest*restFrames
        if(w.ride){
          r=w.ride.t<.5?pose:restStart+w.rest*restFrames
        }else{
          const shoe=shoeCheck(w)
          if(shoe){
            r=pose;t=shoeStart+Math.min(.99999,shoe.t)*shoeFrames;blend=shoe.weight
          }else{
            t=pose
            blend=T.MathUtils.smoothstep(w.waiting!,0,.65)
          }
        }
      }
      else if(raise&&!w.reaction){
        // The hands come up from the resting pose.
        t=idle
        r=holdRow(holdStart,w.doing??w.did??'phone',w.rest)
        blend=1-T.MathUtils.smoothstep(raise,0,1)
      }
      const run=w.edge.crossing?.run(w.x,w.z)
      if(run){
        const {row,weight}=stairs.view(w,run)
        // The same pair of atlas slots blends pavement into stairs.
        // A stopped walker holds the last stair pose instead of dropping
        // both shoes onto the same horizontal plane.
        r=t;t=row;blend=weight
      }
      r=Math.fround(r)
      const style=w.garb??garb(w.seed),hem=hemline(w.seed,style,f.tile)
      // A game may dictate the clothes; then nothing else is added to them.
      const look=figure(w.seed),own=w.garb===undefined
      const robe=own&&look.skirt>0,print=own?look.print:0
      const dyeAt=trouserDye(w.seed)
      const shirt=shirts[w.jersey??(w.seed>>>3)%shirts.length]
      const legDye=robe?look.dress?shirt:robes[Math.floor(dyeAt*robes.length)]:trousers[Math.floor(dyeAt*trousers.length)]
      const cutStyle=own&&look.sleeveless&&w.jersey===undefined?8:style
      // Bound to a bench, a step or a stumble, the body keeps Sam's posture.
      const free=!w.ride&&!w.seated&&!run&&!w.reaction
      const stoop=free?look.stoop:0
      const both=raise&&!w.reaction
      const loose=free&&!both
      const left=loose?look.left:1,right=both?1:(loose?look.right:1)*(1-cover)
      const swing=Math.round(left*32)+Math.round(right*31)/32
      const build=Math.floor(look.frame*64)+Math.min(.98,look.tone)
      pose.frame=Math.floor(look.frame*64)/64;pose.stoop=stoop;pose.right=Math.round(right*31)/31;pose.bag=own&&free?look.bag:0;pose.hair=look.hair
      pose.real=body>=0;pose.seated=w.seated
      if((cover||raise)&&distance<farWalker*2)held.fit(mat,w.seed,t,blend*pose.right,r,cover,raise,w.doing??w.did,distance,pose)
      if(body>=0){
        pose.frame=1;pose.stoop=0;pose.pack=real.look(body).pack
        // A third keeps the shirt of the scan, the rest wear the game's cottons.
        const dressed=w.suit===undefined?undefined:outfitOf(real.look(body),w.suit)
        const wear=dressed?dressed.shirt:real.wear(body,w.seed,(w.seed>>>5)%3===0&&w.jersey===undefined?undefined:shirt)
        const crown=dressed?dressed.hair:real.hair(body,w.seed),legs=dressed?dressed.legs:real.legs(body,w.seed)
        const lead=w.lead??0,yaw=lead+(1-Math.min(1,Math.abs(lead)*3))*w.blend*glance(w.seed,flow.seconds)
        if(!mass)effects.fit(mat,w.seed,t,blend,r,distance,!inside&&!climbing,0,0,yaw,run,w.heading,undefined,support,pose)
        if(distance<=farWalker)real.add(body,distance,mat,t,blend,r,swing,grade,yaw,distance<faceSeen?eyeCode(w.seed,flow.seconds):eyesAhead,wear,crown,legs)
        else{
          const own=real.look(body)
          background.add(mat,t,blend,r,grade,build,0,swing,wear??own.shirt,1,legs??own.legs,0,crown??own.hair)
        }
        continue
      }
      if(distance>farWalker){
        if(!mass)effects.fit(mat,w.seed,t,blend,r,distance,!inside&&!climbing,0,0,0,run,w.heading,undefined,support,pose)
        background.add(mat,t,blend,r,grade,build,stoop,swing,shirt,cutStyle>7.5?2:style>=3?1:0,
          legDye,robe?1+look.hem:hem,tint[(w.seed>>>3)%tint.length])
        continue
      }
      const lead=w.lead??0
      const yaw=lead+(1-Math.min(1,Math.abs(lead)*3))*w.blend*glance(w.seed,flow.seconds)
      const lid=blink(w.seed,flow.seconds),sin=Math.sin(yaw),cos=Math.cos(yaw)
      const original=!cuts.loaded.has(f.cut)
      effects.fit(mat,w.seed,t,blend,r,distance,!inside&&!climbing,f.width,f.jaw,yaw,run,w.heading,original?undefined:head,support,pose)
      if(!original)cuts.place(f.cut,distant,head,tint[(w.seed>>>3)%tint.length],look.hair)
      // Keep outfit, build and colour stable across waiting, boarding and LOD.
      const outfit=(distant?6:4)+(style>=3?1:0)
      for(let pass=original?-1:0;pass<(distant?2:3);pass++){
        const mesh=distant?1:pass===1?0:distance<3.1?3:2
        const index=pass<0?(distant?9:8):pass===0?outfit:mesh
        const level=levels[index],id=level.n++
        // Original hair owns a separate batch. Reuse its length slot on
        // the other meshes so the atlas doesn't cost another attribute.
        if(level.hasPortrait){
          if(write4(level.faces,id,f.width,f.jaw,f.stubble,pass<0?f.length:f.tile)){
            if(id<level.facesStart)level.facesStart=id
            level.facesEnd=id+1
          }
          if(write4(level.expressions,id,lid,sin,cos,f.age)){
            if(id<level.eStart)level.eStart=id
            level.eEnd=id+1
          }
        }
        if(level.hasStyle&&write4(level.styles,id,pass===0?cutStyle+10*print:robe?1+look.hem+10*(look.dress?print:0):hem,look.fit,f.frame,f.tile<4?1:0)){
          if(id<level.stylesStart)level.stylesStart=id
          level.stylesEnd=id+1
        }
        if(write4(level.slopes,id,grade.x,grade.y,build,stoop)){
          if(id<level.slopesStart)level.slopesStart=id
          level.slopesEnd=id+1
        }
        if(write4(level.phases,id,t,blend,r,swing)){
          if(id<level.pStart)level.pStart=id
          level.pEnd=id+1
        }
        if(rematrix(level.matrices,id,mat)){
          if(id<level.mStart)level.mStart=id
          level.mEnd=id+1
        }
        for(const batch of level.batches){
          if(batch.colors){
            const dye=batch.legs?legDye:batch.jersey?shirt:batch.colors[(w.seed>>>3)%batch.colors.length]
            if(recolor(batch.mesh.instanceColor!,id,dye)){
              if(id<batch.colorStart)batch.colorStart=id
              batch.colorEnd=id+1
            }
          }
        }
      }
    }
    effects.finish()
    held.finish()
    cuts.finish()
    background.finish()
    real.finish()
    for(const level of levels){
      const {batches,matrices,slopes,phases,styles,faces,expressions,n}=level
      if(n){
        if(level.mEnd)uploadSlice(matrices,level.mStart*16,level.mEnd*16)
        if(level.pEnd)uploadSlice(phases,level.pStart*4,level.pEnd*4)
        if(level.eEnd)uploadSlice(expressions,level.eStart*4,level.eEnd*4)
        if(level.slopesEnd)uploadSlice(slopes,level.slopesStart*4,level.slopesEnd*4)
        if(level.facesEnd)uploadSlice(faces,level.facesStart*4,level.facesEnd*4)
        if(level.stylesEnd)uploadSlice(styles,level.stylesStart*4,level.stylesEnd*4)
      }
      for(const batch of batches){
        const {mesh}=batch
        mesh.count=n
        mesh.visible=n>0
        if(!n)continue
        if(batch.colorEnd)uploadSlice(mesh.instanceColor!,batch.colorStart*3,batch.colorEnd*3)
      }
    }
  }
  return {group,update}
}
