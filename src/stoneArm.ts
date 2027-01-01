import * as T from 'three'
import {rightArm,fingers} from './cafeHands.ts'
import {aim} from './stride.ts'

/** A thing held and thrown or swung: a skipping stone, a snowball, a beater. */
export type Thrown={holding?:string|number;gesture:number;power:number;charge(now:number):number}

const pos=(bone:T.Object3D)=>bone.getWorldPosition(new T.Vector3())
const smooth=(t:number)=>T.MathUtils.smoothstep(t,0,1)

// Share the walker's skeleton. Restore it before the next animation mix.
export function stoneArm(body:T.Group,arms:T.Group,parent:T.Group){
  const bone=(name:string)=>body.getObjectByName(name+'_r')!
  const upper=bone('upperarm'),elbow=bone('lowerarm'),hand=bone('hand'),middle=bone('middle_01')
  const grip=fingers(body)
  const saved=[upper,elbow,hand,...grip.bones].map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const arm=rightArm(arms),stone=new T.Mesh(new T.DodecahedronGeometry(.049),new T.MeshStandardMaterial({color:0x897969}))
  const snow=new T.Mesh(new T.IcosahedronGeometry(.047,2),new T.MeshStandardMaterial({color:0xdce4ec,roughness:.95}))
  let rock:T.Object3D=stone
  stone.scale.set(1,.5,.84);snow.visible=false
  parent.add(arm,stone,snow)
  let active=false
  return {
    restore(){
      if(!active)return
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      arm.visible=rock.visible=active=false
    },
    pose(game:Thrown,cam:T.PerspectiveCamera,now:number,thing?:'snow'|T.Object3D){
      const tool=typeof thing==='object'
      rock=tool?thing:thing?snow:stone
      active=true
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      // Food comes up to the mouth, below the middle of the view.
      const raise=tool?Number(thing.userData.raise??0):0
      const holding=game.holding!==undefined,t=holding?0:game.gesture
      const power=holding?game.charge(now):game.power
      const sweep=smooth(t/.2),lower=smooth((t-.2)/.28)
      const dir=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyQuaternion(cam.quaternion)
      arm.visible=!body.visible
      const ahead=dir(-.38-.36*sweep,.12-.55*lower,-1).normalize()
      if(arm.visible){
        const depth=.41-.08*power+.2*sweep
        const reach=Math.min(.13+.08*power,depth*cam.aspect*Math.tan(cam.fov*Math.PI/360)*.72)
        const wrist=cam.position.clone().add(dir(reach-.23*sweep,-.15+.035*power-.45*lower,-depth)).add(dir(-.15*raise,.02*raise,.1*raise))
        const joint=wrist.clone().add(dir(.17,-.2,.23))
        elbow.position.copy(upper.worldToLocal(joint.clone()))
        aim(elbow,pos(hand).sub(joint),wrist.clone().sub(joint))
        hand.position.copy(elbow.worldToLocal(wrist))
      }else{
        aim(upper,pos(elbow).sub(pos(upper)),dir(.85-.8*sweep,-.5-lower,.25+power*.48-1.5*sweep))
        aim(elbow,pos(hand).sub(pos(elbow)),dir(.4-1.1*sweep,.08-lower,-1))
      }
      aim(hand,pos(middle).sub(pos(hand)),ahead)
      rock.visible=tool||t<.12
      rock.position.copy(pos(hand)).addScaledVector(ahead,.105).add(dir(0,.01,0))
      rock.quaternion.copy(cam.quaternion)
      // A handle leans back before the blow and lies flat at its end.
      if(tool)rock.quaternion.multiply(new T.Quaternion().setFromEuler(thing.userData.tilt as T.Euler??new T.Euler(-.25+.3*(holding?power:0)-.7*sweep*(1-lower),0,.42+.5*sweep)))
      if(rock.visible)grip.close(cam.quaternion,rock.position,.04)
      else grip.rest(ahead,dir(-1,0,0))
    }
  }
}
