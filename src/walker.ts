import {isCossack} from './cossackRite.ts'
import {finish,inSlices,resumeLater} from './startupWork.ts'
import {seatedArms} from './cafeHands.ts'
import type {Elevation} from './types.ts'
import {stairPose} from './stairPose.ts'
import {stairSkip} from './underpass.ts'
import {swimPose} from './swimPose.ts'
import {contact} from './contact.ts'
import {seatPose,seatedModels} from './seated.ts'
import type {cafeDrink} from './cafeDrink.ts'
import {naturalStride,strideSteps} from './stride.ts'
import {blendGait,gaitFor,gaitSpeed,type Gait} from './gaitBlend.ts'
import {footfall} from './footfall.ts'
import {footContact} from './footContact.ts'
import {knit,drape} from './knit.ts'
import {dressPlayer} from './outfit.ts'
import {playerLook} from './playerLook.ts'
import {hairCards} from './hairCards.ts'
import {crowd} from './crowd.ts'
import {winter} from './season.ts'
import {dressForWinter} from './winterCoat.ts'
import {ownName,scansReady,wearScan} from './playerScan.ts'
import {codeOfPerson,ownPerson} from './person.ts'
import {lightBody} from './bounceLight.ts'
import * as T from 'three'
import {loadModel} from './models.ts'
import source from '../assets/sam-pedestrian.glb'
import type {Player} from './motion.ts'

const motions:Gait[]=['Idle','Walk','Run']

export function preloadWalker(){
  return loadModel(source)
}

export async function walker(height:Elevation,background=false,preloaded?:ReturnType<typeof preloadWalker>){
  const cuts=hairCards()
  const {scene:body,animations:raw}=await (preloaded??loadModel(source))
  body.traverse(object=>{
    if(object instanceof T.Mesh)object.castShadow=object.receiveShadow=true
  })
  const stairs=stairPose(body),steps=footfall(body),chair=seatPose(body),water=swimPose(body)
  const animations=background?await inSlices(strideSteps(body,raw)):naturalStride(body,raw)
  const riders=seatedModels(body,animations)
  if(background)await resumeLater()
  const poses=crowd(body,animations,height,cuts)
  const passers=background?await inSlices(poses):finish(poses)
  // After the crowd clones the undyed materials, grade only the player's
  // clothes, preserving the GLB's weave, seams and worn denim.
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return
    const m=o.material as T.MeshStandardMaterial
    const tint=m.name.endsWith('top')?0x354762:m.name.endsWith('bottom')?0x364659:m.name.endsWith('shoes01')?0x4e4039:0
    if(!tint)return
    m.color.setHex(tint)
    m.roughness=.94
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
  if(winter)dressForWinter(body)
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)for(const m of [o.material].flat())lightBody(m)})
  const look=playerLook(body)
  // The costume loads only for somebody who wears it.
  let costume:(()=>void)|undefined,sewing=false
  const dress=()=>{
    if(costume)return costume()
    if(!isCossack()||sewing)return
    sewing=true
    void Promise.all([import('./cossackCostume.ts'),import('./khortytsia/cossackLook.ts')])
      .then(([{cossackCostume},parts])=>{costume=cossackCostume(body,parts)}).catch(()=>{sewing=false})
  }
  // From outside the player is the same scanned person the others see. The
  // costume is sewn for Sam.
  let scan:ReturnType<typeof wearScan>,named=''
  const wear=()=>{
    const name=isCossack()?'':ownName(),code=codeOfPerson(ownPerson())
    if(name===named&&(scan?.code??code)===code||!scansReady())return
    scan?.remove()
    scan=name?wearScan(body,name,code):undefined
    named=name
  }
  const arms=seatedArms(body)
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
  let tilted=false
  let motion:Gait='Idle',heading=0,continuous=false
  body.visible=false
  // Three traverses invisible subtrees in updateMatrixWorld; skip the 79-node
  // character rig while hidden (driving/first-person) unless force-updated.
  body.updateMatrixWorld=function(force?:boolean){
    if(this.visible||force)T.Object3D.prototype.updateMatrixWorld.call(this,force)
  }
  return {
    body,arms,passers,riders,animations,
    get motion(){return motion},
    get heading(){return heading},
    resetHeading(yaw:number){
      steps.reset()
      continuous=false
      heading=yaw
      body.rotation.y=Math.PI-yaw
    },
    frame(p:Player,visible:boolean,dt:number,dx:number,dz:number,drink?:ReturnType<typeof cafeDrink>){
      water.restore()
      stairs.restore()
      chair.restore()
      // Restore upright heading before walking, remounting or posing again.
      if(tilted){body.rotation.set(0,Math.PI-heading,0);tilted=false}
      body.visible=visible&&!p.drive
      if(body.visible){look(dt);wear();dress()}
      arms.visible=!!p.seat&&!visible&&!!drink?.seat
      if(p.seat){
        // The seat controls the hips and heading while the camera can turn
        // independently. Keep the breathing clip beneath the seated pose.
        steps.reset()
        continuous=false
        heading=p.seat.yaw
        body.rotation.y=Math.PI-heading
        body.position.set(p.seat.x,p.y,p.seat.z)
        blendGait(actions,'Idle',dt,()=>1)
        mixer.update(dt)
        chair.apply(dt,drink,arms.visible,!!p.swing)
        if(p.swing?.rig.kind==='swing'){
          p.swing.rig.orient(body)
          tilted=true
        }
        return
      }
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
      const run=p.passage?.run(p.x,p.z),swim=p.swim,skip=run?stairSkip(speed,run.f.tread):1
      motion=gaitFor(run?Math.min(speed,2.65):speed)
      steps.prepare(motion,walk,dx,dz,continuous&&body.visible&&!run&&!swim&&Math.abs(p.vertical)<.1)
      continuous=body.visible&&!run
      body.position.set(p.x,p.y,p.z)
      // Keep facing the last step when stopping or looking around in place.
      // A swimmer faces their own stroke, not the way the current carries them.
      if(swim?.floating){
        if(Math.hypot(p.speed,p.side)>.3)heading=p.yaw+Math.atan2(p.side,p.speed)
      }else if(motion!=='Idle')heading=Math.atan2(dx,-dz)
      const angle=Math.PI-heading-body.rotation.y
      body.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*(swim?.floating?5:16)))
      // Scale the strides with ground speed so the outgoing motion can
      // settle at zero travel without shuffling on the spot.
      blendGait(actions,motion,dt,name=>Math.min(speed/(run?run.f.tread*skip*2/.9:gaitSpeed[name]),1.55))
      mixer.update(dt)
      chair.apply(dt)
      if(body.visible&&swim){
        shade.start();shade.finish()
        water.apply(swim.stroke,p.x,p.y+swim.depth,p.z,p.y,body.rotation.y)
      }else if(body.visible){
        if(run)stairs.fit(run,T.MathUtils.smoothstep(speed,.035,.48),skip)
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
