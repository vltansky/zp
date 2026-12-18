import type {Elevation} from './types.ts'
import {stairPose} from './stairPose.ts'
import {contact} from './contact.ts'
import {seatedModels} from './seated.ts'
import {naturalStride,walkSpeed} from './stride.ts'
import {footfall} from './footfall.ts'
import {footContact} from './footContact.ts'
import {knit,drape} from './knit.ts'
import {dressPlayer} from './outfit.ts'
import {hairCards} from './hairCards.ts'
import {crowd} from './crowd.ts'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import source from '../assets/sam-pedestrian.glb'
import type {Player} from './motion.ts'

const motions=['Idle','Walk','Run'] as const
type Motion=typeof motions[number]
const authoredSpeed={Idle:0,Walk:walkSpeed,Run:4.5}

export async function walker(height:Elevation){
  const cuts=hairCards()
  const {scene:body,animations:raw}=await new GLTFLoader().loadAsync(source)
  body.traverse(object=>{
    if(object instanceof T.Mesh)object.castShadow=object.receiveShadow=true
  })
  const stairs=stairPose(body),steps=footfall(body)
  const animations=naturalStride(body,raw)
  const riders=seatedModels(body,animations)
  const passers=crowd(body,animations,height,cuts)
  // After the crowd clones the undyed materials, grade only the player's
  // clothes, preserving the GLB's weave, seams and worn denim.
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return
    const m=o.material as T.MeshStandardMaterial
    const tint=m.name.endsWith('top')?0x354762:m.name.endsWith('bottom')?0x364659:m.name.endsWith('shoes01')?0x4e4039:0
    if(!tint)return
    m.color.setHex(tint)
    m.roughness=.88
    const shirt=m.name.endsWith('top')
    if(shirt)knit(m)
    m.customProgramCacheKey=()=>shirt?'player-polo':'player-jeans'
    m.onBeforeCompile=s=>{
      if(shirt){
        s.vertexShader='varying vec3 panel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanel=position;')
        s.fragmentShader='varying vec3 panel;\n'+s.fragmentShader
        drape(s,'vec4(panel,2.4)')
      }
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        vec3 cloth=diffuseColor.rgb;
        #include <map_fragment>
        float value=dot(diffuseColor.rgb/cloth,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=cloth*clamp(.16+value*9.,.16,1.8);
        ${shirt?`
          float side=abs(panel.x);
          float arm=smoothstep(.138,.20,side);
          float rib=1.-smoothstep(.067,.071,length(vec2(.76*side,1.525-panel.y)));
          float seam=1.-smoothstep(.002,.005,abs(panel.y-.92));
          diffuseColor.rgb=mix(diffuseColor.rgb,cloth*.82,.18+.37*arm);
          diffuseColor.rgb*=1.-.31*rib-.13*seam;
        `:''}
      `)
    }
  })
  dressPlayer(body)
  const shade=footContact(1,contact())
  body.add(shade.shadows)
  const feet=[1,-1].map(side=>{
    const bone=body.getObjectByName(side===1?'foot_l':'foot_r')!
    bone.updateWorldMatrix(true,false)
    return {bone,side,inverse:bone.matrixWorld.clone().invert()}
  })
  const root=new T.Matrix4(),local=new T.Matrix4(),pose=new T.Matrix4()
  const mixer=new T.AnimationMixer(body)
  const actions=motions.map(name=>{
    const clip=T.AnimationClip.findByName(animations,name)
    if(!clip)throw new Error('Missing character animation: '+name)
    return {name,action:mixer.clipAction(clip).setEffectiveWeight(Number(name==='Idle')).play()}
  })
  const walk=actions.find(a=>a.name==='Walk')!.action
  let motion:Motion='Idle',heading=0,continuous=false
  body.visible=false
  return {
    body,passers,riders,animations,
    get motion(){return motion},
    resetHeading(yaw:number){
      steps.reset()
      continuous=false
      heading=yaw
      body.rotation.y=Math.PI-yaw
    },
    frame(p:Player,visible:boolean,dt:number,dx:number,dz:number){
      stairs.restore()
      body.visible=visible&&!p.drive
      if(p.drive){
        steps.reset()
        continuous=false
        heading=p.yaw
        body.rotation.y=Math.PI-heading
        return
      }
      // Use displacement after collision resolution so pressing into a wall
      // does not keep the feet moving while the character stands still.
      const speed=dt>0?Math.hypot(dx,dz)/dt:0
      const run=p.passage?.run(p.x,p.z)
      motion=speed>2.65&&!run?'Run':speed>.13?'Walk':'Idle'
      steps.prepare(motion,walk,dx,dz,continuous&&body.visible&&!run&&Math.abs(p.vertical)<.1)
      continuous=body.visible&&!run
      body.position.set(p.x,p.y,p.z)
      // Keep facing the last step when stopping or looking around in place.
      if(motion!=='Idle')heading=Math.atan2(dx,-dz)
      const angle=Math.PI-heading-body.rotation.y
      body.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*16))
      for(const {name,action} of actions){
        const weight=T.MathUtils.damp(action.getEffectiveWeight(),Number(name===motion),14,dt)
        action.setEffectiveWeight(weight)
        // Scale both strides during a blend so the outgoing motion can settle
        // at zero travel without shuffling on the spot.
        if(name!=='Idle')action.setEffectiveTimeScale(Math.min(speed/(run?run.f.tread*2/.9:authoredSpeed[name]),1.55))
      }
      mixer.update(dt)
      if(body.visible){
        if(run)stairs.fit(run,T.MathUtils.smoothstep(speed,.035,.48))
        else steps.apply(dt,dx,dz)
        shade.start()
        if(Math.abs(p.vertical)<.1){
          // The stamps are children of the player. Remove world translation
          // and yaw before applying the current foot transform to bind space.
          body.updateWorldMatrix(true,false)
          local.copy(body.matrixWorld).invert()
          if(!run)shade.body(root)
          for(const {bone,side,inverse} of feet){
            bone.updateWorldMatrix(true,false)
            shade.foot(root,pose.multiplyMatrices(local,bone.matrixWorld).multiply(inverse),side,run,body.rotation.y)
          }
        }
        shade.finish()
      }
    }
  }
}
