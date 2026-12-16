import {seatedModels} from './seated.ts'
import {naturalStride,walkSpeed} from './stride.ts'
import {contact} from './contact.ts'
import {crowd} from './crowd.ts'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import source from '../assets/sam-pedestrian.glb'
import type {Player} from './motion.ts'

const motions=['Idle','Walk','Run'] as const
type Motion=typeof motions[number]
const authoredSpeed={Idle:0,Walk:walkSpeed,Run:4.5}

export async function walker(){
  const {scene:body,animations:raw}=await new GLTFLoader().loadAsync(source)
  body.traverse(object=>{
    if(object instanceof T.Mesh)object.castShadow=object.receiveShadow=true
  })
  const animations=naturalStride(body,raw)
  const riders=seatedModels(body,animations)
  const passers=crowd(body,animations)
  // After the crowd clones the undyed materials, grade only the player's
  // clothes, preserving the GLB's weave, seams and worn denim.
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return
    const m=o.material as T.MeshStandardMaterial
    const tint=m.name.endsWith('top')?0x435665:m.name.endsWith('bottom')?0x364659:m.name.endsWith('shoes01')?0x4e4039:0
    if(!tint)return
    m.color.setHex(tint)
    m.roughness=.88
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        vec3 cloth=diffuseColor.rgb;
        #include <map_fragment>
        float value=dot(diffuseColor.rgb/cloth,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=cloth*clamp(.16+value*9.,.16,1.8);
      `)
    }
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(.96,1.26).rotateX(-Math.PI/2),contact())
  shadow.material.opacity=.6
  shadow.position.y=.026
  body.add(shadow)
  const mixer=new T.AnimationMixer(body)
  const actions=motions.map(name=>{
    const clip=T.AnimationClip.findByName(animations,name)
    if(!clip)throw new Error('Missing character animation: '+name)
    return {name,action:mixer.clipAction(clip).setEffectiveWeight(Number(name==='Idle')).play()}
  })
  let motion:Motion='Idle',heading=0
  body.visible=false
  return {
    body,passers,riders,
    get motion(){return motion},
    resetHeading(yaw:number){
      heading=yaw
      body.rotation.y=Math.PI-yaw
    },
    frame(p:Player,visible:boolean,dt:number,dx:number,dz:number){
      body.visible=visible&&!p.drive
      if(p.drive){
        heading=p.yaw
        body.rotation.y=Math.PI-heading
        return
      }
      shadow.visible=Math.abs(p.vertical)<.1
      body.position.set(p.x,p.y,p.z)
      // Use displacement after collision resolution so pressing into a wall
      // does not keep the feet moving while the character stands still.
      const speed=dt>0?Math.hypot(dx,dz)/dt:0
      motion=speed>2.65?'Run':speed>.13?'Walk':'Idle'
      // Keep facing the last step when stopping or looking around in place.
      if(motion!=='Idle')heading=Math.atan2(dx,-dz)
      const angle=Math.PI-heading-body.rotation.y
      body.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*16))
      for(const {name,action} of actions){
        const weight=T.MathUtils.damp(action.getEffectiveWeight(),Number(name===motion),14,dt)
        action.setEffectiveWeight(weight)
        // Scale both strides during a blend so the outgoing motion can settle
        // at zero travel without shuffling on the spot.
        if(name!=='Idle')action.setEffectiveTimeScale(Math.min(speed/authoredSpeed[name],1.55))
      }
      mixer.update(dt)
    }
  }
}
