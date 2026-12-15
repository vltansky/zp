import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import source from '../assets/sam-pedestrian.glb'
import type {Player} from './motion.ts'

const motions=['Idle','Walk','Run'] as const
type Motion=typeof motions[number]
const authoredSpeed={Idle:0,Walk:1.7,Run:4.5}

export async function walker(){
  const {scene:body,animations}=await new GLTFLoader().loadAsync(source)
  body.traverse(object=>{
    if(object instanceof T.Mesh)object.castShadow=object.receiveShadow=true
  })
  const mixer=new T.AnimationMixer(body)
  const actions=motions.map(name=>{
    const clip=T.AnimationClip.findByName(animations,name)
    if(!clip)throw new Error('Missing character animation: '+name)
    return {name,action:mixer.clipAction(clip).setEffectiveWeight(Number(name==='Idle')).play()}
  })
  let motion:Motion='Idle',heading=0
  body.visible=false
  return {
    body,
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
