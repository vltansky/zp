import * as T from 'three'
import type {World} from '../../../../geography.ts'
import {globeLight,glow} from '../../../../lampGlow.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'

// The little arched bridge at the City Garden's pond and the lovers' corner beside it. Written sources
// name both; their exact places, sizes and railings are not recorded, so the pattern is a plain ring row.
const bridge:Point=[27748.4,24845.2],corner:Point=[27757.4,24840.2]
const shade=0xd9d5ca,iron=0x24272a,wood=0x8a5b36
const ring=new T.TorusGeometry(.5,.045,5,16),globe=new T.SphereGeometry(.5,12,8),halo=new T.PlaneGeometry()

const span=14,rise=1.25
const hump=(t:number)=>rise*(1-(2*t/span)**2)
const deck=(()=>{
  const p=new T.Shape(),n=16
  p.moveTo(-span/2,-.6)
  for(let i=0;i<=n;i++){const t=-span/2+i*span/n;p.lineTo(t,hump(t)+.12)}
  p.lineTo(span/2,-.6);p.lineTo(span/2-.9,-.6)
  for(let i=n;i>=0;i--){const t=(-span/2+.9)*(1-2*i/n);p.lineTo(t,hump(t)-.14-.3*(2*t/span)**2)}
  p.closePath()
  return new T.ExtrudeGeometry(p,{depth:1.7,bevelEnabled:false}).translate(0,0,-.85)
})()
function pondBridge(w:World,s:Site){
  // The banks differ in height, so the whole bridge leans with them.
  const [x,z]=bridge,ends=[-1,1].map(k=>w.ground(x+k*(span/2-.3),z)),y=(ends[0]+ends[1])/2,slope=(ends[1]-ends[0])/span
  s.at(x,y,z)
  s.put(0,0,0,1,1,1,shade,deck,undefined,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan(slope)))
  s.shadows=false
  for(const side of [-1,1])for(let i=0;i<=14;i++){
    const t=(i/14-.5)*(span-.4),q=side*.78,h=hump(t)+slope*t+.1
    s.bar(t,h,q,t,h+.95,q,i%7?.04:.09,iron)
    if(i===14)continue
    const t2=((i+1)/14-.5)*(span-.4),h2=hump(t2)+slope*t2+.1
    for(const r of [.14,.95])s.bar(t,h+r,q,t2,h2+r,q,r>.5?.06:.035,iron)
    s.put((t+t2)/2,(h+h2)/2+.55,q,.72,.72,.72,iron,ring)
  }
  s.shadows=true
}

/** The wrought-iron bench with its lamp, put here in 2012. It faces the pond. */
function loversCorner(w:World,s:Site){
  const [x,z]=corner
  s.at(x,w.ground(x,z),z,Math.atan2(bridge[0]-x,bridge[1]+3-z))
  for(const k of [0,1,2])s.put(0,.47,-.17+k*.17,1.7,.045,.13,wood)
  for(const u of [-.85,.85]){
    for(const v of [-.24,.24])s.bar(u,-.1,v,u,v<0?.95:.68,v<0?-.34:v,.05,iron)
    s.bar(u,.68,-.28,u,.68,.28,.05,iron)
  }
  s.bar(-.85,.95,-.34,.85,.95,-.34,.05,iron)
  for(const u of [-.56,0,.56])s.put(u,.72,-.31,.46,.46,.46,iron,ring)
  s.put(1.35,.15,-.2,.26,.5,.26,iron)
  s.bar(1.35,.3,-.2,1.35,2.7,-.2,.08,iron)
  s.put(1.35,2.86,-.2,.34,.34,.34,0xf3efe2,globe,globeLight)
  s.put(1.35,2.86,-.2,2,2,2,0xf3efe2,halo,glow)
}

const scene:Scene={
  name:'mariupolGardenPond',
  points:[[bridge[0]-span/2,bridge[1]],bridge,[bridge[0]+span/2,bridge[1]],corner],
  margin:3,
  solids:[solidBox('scene/garden-bridge',bridge,span,1.7),solidBox('scene/garden-bench',corner,1.8,.7,.77,.64)],
  draw(w,s){
    pondBridge(w,s)
    loversCorner(w,s)
  },
}
export {scene}
