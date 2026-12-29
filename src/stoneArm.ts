import * as T from 'three'
import {rightArm,fingers} from './cafeHands.ts'
import {aim} from './stride.ts'
import type {StoneGame} from './skippingStone.ts'

const pos=(bone:T.Object3D)=>bone.getWorldPosition(new T.Vector3())
const smooth=(t:number)=>T.MathUtils.smoothstep(t,0,1)

// Share the walker's skeleton. Restore it before the next animation mix.
export function stoneArm(body:T.Group,arms:T.Group,parent:T.Group){
  const bone=(name:string)=>body.getObjectByName(name+'_r')!
  const upper=bone('upperarm'),elbow=bone('lowerarm'),hand=bone('hand'),middle=bone('middle_01')
  const grip=fingers(body)
  const saved=[upper,elbow,hand,...grip.bones].map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const arm=rightArm(arms),rock=new T.Mesh(new T.DodecahedronGeometry(.049),new T.MeshStandardMaterial({color:0x897969}))
  rock.scale.set(1,.5,.84)
  parent.add(arm,rock)
  let active=false
  return {
    restore(){
      if(!active)return
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      arm.visible=rock.visible=active=false
    },
    pose(game:StoneGame,cam:T.PerspectiveCamera,now:number){
      active=true
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      const holding=game.holding!==undefined,t=holding?0:game.gesture
      const power=holding?game.charge(now):game.power
      const sweep=smooth(t/.2),lower=smooth((t-.2)/.28)
      const dir=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyQuaternion(cam.quaternion)
      arm.visible=!body.visible
      const ahead=dir(-.38-.36*sweep,.12-.55*lower,-1).normalize()
      if(arm.visible){
        const depth=.41-.08*power+.2*sweep
        const reach=Math.min(.13+.08*power,depth*cam.aspect*Math.tan(cam.fov*Math.PI/360)*.72)
        const wrist=cam.position.clone().add(dir(reach-.23*sweep,-.15+.035*power-.45*lower,-depth))
        const joint=wrist.clone().add(dir(.17,-.2,.23))
        elbow.position.copy(upper.worldToLocal(joint.clone()))
        aim(elbow,pos(hand).sub(joint),wrist.clone().sub(joint))
        hand.position.copy(elbow.worldToLocal(wrist))
      }else{
        aim(upper,pos(elbow).sub(pos(upper)),dir(.85-.8*sweep,-.5-lower,.25+power*.48-1.5*sweep))
        aim(elbow,pos(hand).sub(pos(elbow)),dir(.4-1.1*sweep,.08-lower,-1))
      }
      aim(hand,pos(middle).sub(pos(hand)),ahead)
      rock.visible=t<.12
      rock.position.copy(pos(hand)).addScaledVector(ahead,.105).add(dir(0,.01,0))
      rock.quaternion.copy(cam.quaternion)
      if(rock.visible)grip.close(cam.quaternion,rock.position,.04)
      else grip.rest(ahead,dir(-1,0,0))
    }
  }
}
