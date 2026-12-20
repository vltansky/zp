import * as T from 'three'
import type {CafeSeat,Drink} from './cafeSeats.ts'

// Seated eye height above the cushion, for an adult of the player's build.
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

function vessel(drink:Drink){
  const group=new T.Group()
  const beer=drink==='beer'
  const r=beer?.043:.04,h=beer?.15:.072
  const glass=new T.Mesh(new T.CylinderGeometry(r,r*(beer?.9:.82),h,20,1,true),
    beer?new T.MeshStandardMaterial({color:0xe4ecea,roughness:.05,metalness:0,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide})
      :new T.MeshStandardMaterial({color:0xf4f0e6,roughness:.35,side:T.DoubleSide}))
  glass.position.y=h/2
  const base=new T.Mesh(new T.CylinderGeometry(r*(beer?.9:.82),r*(beer?.9:.82),beer?.012:.006,20),
    new T.MeshStandardMaterial({color:beer?0xc8d4d0:0xf4f0e6,roughness:.1,transparent:beer,opacity:beer?.55:1}))
  base.position.y=beer?.006:.003
  // A unit-height column scaled by the level, so the liquid never shows
  // through the bottom and the foam rides on its top.
  const liquid=new T.Mesh(new T.CylinderGeometry(r*.94,r*(beer?.86:.78),1,20),
    new T.MeshStandardMaterial({color:beer?0xc98318:0x3b2414,roughness:.25,emissive:beer?0x3a1d00:0,transparent:beer,opacity:beer?.9:1}))
  const foam=new T.Mesh(new T.CylinderGeometry(r*.95,r*.94,beer?.016:.002,20),
    new T.MeshStandardMaterial({color:beer?0xf4ead2:0x9a6a43,roughness:.8}))
  group.add(glass,base,liquid,foam)
  // The mug's or the cup's handle, on the player's right.
  const handle=new T.Mesh(new T.TorusGeometry(beer?.035:.019,beer?.007:.005,6,14,Math.PI),
    new T.MeshStandardMaterial({color:beer?0xdbe5e2:0xf4f0e6,roughness:beer?.05:.35,transparent:beer,opacity:beer?.4:1}))
  handle.rotation.z=-Math.PI/2
  handle.position.set(r,h*.55,0)
  group.add(handle)
  const bottom=beer?.012:.006,full=h*(beer?.8:.82)
  function fill(level:number){
    const l=T.MathUtils.clamp(level,0,1),height=Math.max(1e-3,full*l)
    liquid.visible=l>0
    liquid.scale.y=height
    liquid.position.y=bottom+height/2
    foam.visible=l>.02
    foam.position.y=bottom+height
  }
  fill(1)
  group.traverse(o=>{o.castShadow=false;o.receiveShadow=o instanceof T.Mesh})
  return {group,fill}
}

// A glass at a terrace table, the player's own or a remote player's. It
// stands on the table top, rises to the seated eye in front of the face
// for each sip, and for a toast meets the glass across the table over
// its centre. Counters let other players replay both.
export function cafeDrink(){
  const group=new T.Group()
  group.name='Cafe drink'
  group.visible=false
  const kinds={beer:vessel('beer'),coffee:vessel('coffee')}
  group.add(kinds.beer.group,kinds.coffee.group)
  let seat:CafeSeat|undefined,level=1,t=0,poured=0,start=1,c=0,sips=0,cheers=0
  const rest=new T.Vector3(),mouth=new T.Vector3(),clink=new T.Vector3(),q=new T.Quaternion(),tip=new T.Quaternion()
  const euler=new T.Euler(0,0,0,'YXZ'),side=new T.Vector3()
  return {
    group,
    get seat(){return seat},
    get level(){return level},
    get raise(){return Math.max(lift(t),lift(c,cheerTime))},
    get sips(){return sips},
    get cheers(){return cheers},
    sit(s:CafeSeat){
      seat=s;level=1;t=0;poured=0;c=0
      for(const [k,v] of Object.entries(kinds))v.group.visible=k===s.drink
      kinds[s.drink].fill(1)
      group.visible=true
    },
    stand(){seat=undefined;t=0;c=0;poured=0;group.visible=false},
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
      if(poured>0){
        poured-=dt
        if(poured<=0){poured=0;level=1;kinds[seat.drink].fill(1)}
      }
      if(t>0){
        t+=dt
        if(t>=sipTime)t=0
        level=Math.max(0,start-drained(t||sipTime,draught[seat.drink]))
        kinds[seat.drink].fill(level)
      }
      if(c>0){c+=dt;if(c>=cheerTime)c=0}
      const k=lift(t)
      rest.set(...seat.cup)
      // The mouth point sits a hand's breadth in front of the seated eye,
      // a little below the line of sight, wherever the player looks.
      euler.set(T.MathUtils.clamp(pitch,-.6,.5),-yaw,0)
      q.setFromEuler(euler)
      mouth.set(.02,-.14,-.27).applyQuaternion(q).add(new T.Vector3(seat.x,seat.y+seatedEye,seat.z))
      group.position.lerpVectors(rest,mouth,k)
      // Tip the rim towards the face. An emptier glass tips further.
      side.set(1,0,0).applyQuaternion(q)
      tip.setFromAxisAngle(side,k*(.45+.8*(1-level)))
      group.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),-yaw).premultiply(tip)
      if(c>0){
        // Both chairs of a table face along one line, so two glasses
        // raised to its centre touch rim to rim. A short tap at 0.8 s.
        const r=lift(c,cheerTime),tap=.025*Math.exp(-(((c-.8)/.06)**2))
        const fx=Math.sin(seat.yaw),fz=-Math.cos(seat.yaw),reach=.635+tap
        clink.set(seat.x+fx*reach,seat.cup[1]+.3,seat.z+fz*reach)
        group.position.lerpVectors(rest,clink,r)
        group.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),-seat.yaw)
          .premultiply(tip.setFromAxisAngle(side.set(Math.cos(seat.yaw),0,Math.sin(seat.yaw)),-.25*r))
      }
    }
  }
}
