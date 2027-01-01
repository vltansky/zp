import {vessel} from './cafeGlass.ts'
import * as T from 'three'
import {cafeCake} from './cafeCake.ts'
import type {CafeSeat,Drink} from './cafeSeats.ts'

const up=new T.Vector3(0,1,0)
// Seated eye height above the cushion.
export const seatedEye=.76
// One sip lifts the glass, tips it for the middle of the time and puts it
// back. A half-litre mug lasts about eleven sips, a cup about seven.
export const sipTime=2.2
const draught:Record<Drink,number>={beer:.09,coffee:.145}
const refill=4.5

export type Sip='sip'|'busy'|'empty'

// A toast to the table: up over the table centre, one tap, back down.
export const cheerTime=1.6

// The lift curve: 0 on the table, 1 at the mouth or over the table.
export function lift(t:number,duration=sipTime){
  if(t<=0||t>=duration)return 0
  if(t<.6)return T.MathUtils.smootherstep(t,0,.6)
  if(t>duration-.6)return 1-T.MathUtils.smootherstep(t,duration-.6,duration)
  return 1
}

// The level falls only while the glass is tipped at the mouth.
export function drained(t:number,amount:number){
  return amount*T.MathUtils.clamp((t-.7)/(sipTime-1.5),0,1)
}

// A glass at a terrace table, the player's own or a remote player's. It
// stands on the table top, rises to the seated eye in front of the face
// for each sip, and for a toast meets the glass across the table over
// its centre. Counters let other players replay both.
export function cafeDrink(){
  const group=new T.Group()
  group.name='Cafe drink'
  group.visible=false
  group.updateMatrixWorld=function(force?:boolean){
    if(this.visible||force)T.Object3D.prototype.updateMatrixWorld.call(this,force)
  }
  const kinds={beer:vessel('beer'),coffee:vessel('coffee')}
  group.add(kinds.beer.group,kinds.coffee.group)
  // The plate stays on the table while the cup moves, so it hangs beside the group.
  const cake=cafeCake()
  let seat:CafeSeat|undefined,level=1,t=0,poured=0,start=1,c=0,sips=0,cheers=0
  const eye=new T.Vector3(),rest=new T.Vector3(),mouth=new T.Vector3(),clink=new T.Vector3(),q=new T.Quaternion(),tip=new T.Quaternion()
  const euler=new T.Euler(0,0,0,'YXZ'),side=new T.Vector3()
  return {
    group,cake,
    get seat(){return seat},
    get level(){return level},
    get radius(){return kinds[seat!.drink].r},
    get grip(){return kinds[seat!.drink].grip},
    // In photo mode and for guests the rim rests against the lips. First
    // person keeps the original camera-relative arc for near-plane clearance.
    atFace(lips:T.Vector3){
      if(!seat||!t)return
      const k=lift(t),v=kinds[seat.drink]
      mouth.set(0,v.h,v.r).applyQuaternion(group.quaternion)
      group.position.lerpVectors(rest,mouth.subVectors(lips,mouth),k)
      group.position.y+=.055*4*k*(1-k)
    },
    get toastLift(){return lift(c,cheerTime)},
    get raise(){return Math.max(lift(t),lift(c,cheerTime))},
    get sips(){return sips},
    get cheers(){return cheers},
    sit(s:CafeSeat){
      seat=s;level=1;t=0;poured=0;c=0
      for(const [k,v] of Object.entries(kinds))v.group.visible=k===s.drink
      kinds[s.drink].fill(1,group.quaternion.identity())
      group.visible=true
      cake.serve(s)
    },
    // These meshes belong to one guest. Keep them through stand/sit,
    // then release the instance buffer and shared material on departure.
    dispose(){
      group.removeFromParent();cake.dispose()
      const materials=new Set<T.Material>()
      group.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        if(o instanceof T.InstancedMesh)o.dispose()
        o.geometry.dispose()
        materials.add(o.material)
      })
      for(const m of materials)m.dispose()
    },
    stand(){seat=undefined;t=0;c=0;poured=0;group.visible=false;cake.clear()},
    round(){
      if(!seat)return
      // Pour when the glasses come back down, even if a sip is in progress.
      poured=Math.max(cheerTime,t?sipTime-t+.1:0)
      cake.serve(seat)
    },
    sip():Sip{
      if(!seat)return 'busy'
      if(t>0||c>0||poured>0)return 'busy'
      if(level<=.005){poured=refill;return 'empty'}
      t=1e-6;start=level;sips++
      return 'sip'
    },
    cheer(){
      if(!seat||t>0||c>0)return false
      c=1e-6;cheers++
      return true
    },
    frame(dt:number,yaw:number,pitch:number){
      if(!seat)return
      if(cake.group.parent!==group.parent)group.parent?.add(cake.group)
      kinds[seat.drink].fizz(dt)
      if(poured>0){
        poured-=dt
        if(poured<=0){poured=0;level=1;if(!cake.left)cake.serve(seat)}
      }
      if(t>0){
        t+=dt
        if(t>=sipTime){t=0;cake.bite()}
        level=Math.max(0,start-drained(t||sipTime,draught[seat.drink]))
      }
      if(c>0){c+=dt;if(c>=cheerTime)c=0}
      const k=lift(t)
      rest.set(...seat.cup)

      // The mouth point sits a hand's breadth in front of the seated eye,
      // a little below the line of sight, wherever the player looks.
      euler.set(T.MathUtils.clamp(pitch,-.6,.5),-yaw,0)
      q.setFromEuler(euler)
      mouth.set(.02,-.14,-.27).applyQuaternion(q).add(eye.set(seat.x,seat.y+seatedEye,seat.z))
      group.position.lerpVectors(rest,mouth,k)
      group.position.y+=.055*4*k*(1-k)
      // Tip the rim towards the face. An emptier glass tips further.
      side.set(1,0,0).applyQuaternion(q)
      // The lift leads the wrist. Let the rim arrive first, then roll the
      // mug into the sip and level it again before setting it down.
      const pour=T.MathUtils.smootherstep(t,.5,1.24)*(1-T.MathUtils.smootherstep(t,1.46,1.9))
      tip.setFromAxisAngle(side,k*(.28+.18*pour+.8*(1-level)))
      // The handle stays on the chair’s right while the player looks
      // around. Follow the gaze only as the glass approaches the mouth.
      const delta=Math.atan2(Math.sin(yaw-seat.yaw),Math.cos(yaw-seat.yaw))
      group.quaternion.setFromAxisAngle(up,-seat.yaw-k*delta).premultiply(tip)
      if(c>0){
        // Rotate around the rim so the lips meet first. The base stays
        // outside the contact ring and the handle turns towards the wrist.
        const r=lift(c,cheerTime),gap=.025*(1-Math.exp(-(((c-.8)/.06)**2)))
        const [x,z]=seat.outward,{h,r:width}=kinds[seat.drink],radius=width*seat.ring+gap
        clink.set(seat.table[0]+x*radius,seat.cup[1]+.3,seat.table[1]+z*radius)
        group.position.lerpVectors(rest,clink,r)
        group.position.y+=.085*4*r*(1-r)
        group.quaternion.setFromAxisAngle(up,-seat.yaw).slerp(tip.setFromAxisAngle(up,-Math.atan2(z,x)+Math.PI/4),r)
        const angle=.14*r
        group.quaternion.premultiply(tip.setFromAxisAngle(side.set(-z,0,x),angle))
        group.position.addScaledVector(side.set(x,0,z),h*Math.sin(angle))
        group.position.y+=h*(1-Math.cos(angle))
      }
      kinds[seat.drink].fill(level,group.quaternion)
    }
  }
}
