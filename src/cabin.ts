import {trolleySeat,windowSeat} from './passenger.ts'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Riders} from './seated.ts'
import type {Pool,Stage} from './busFleet.ts'
import {device} from './deviceProfile.ts'
import {lodPools} from './vehicleLod.ts'

const driverCoat=new T.Color(0x647480)
const local=new T.Matrix4()
const coachRows=[1.85,1,.15,-.7,-1.55,-2.40]
const shuttleRows=[-.40,-1.12,-2.00]
// ZiU-682: pairs by the left wall, single seats between the doors on the
// right. The rows are approximate (docs/trolleybuses.md).
const trolleySeats=[...[3.5,2.6,1.7,.8,-.1,-1,-1.9,-2.8].flatMap(x=>[[x,-.98],[x,-.51]]),...[3.5,2.6,1.7,-1,-1.9,-2.8].map(x=>[x,.98])]

// One seat along each wall, leaving the right-hand vestibules clear.
const tramRows=[4,3.05,2.1,1.15,0,-1.15,-2.1,-3.05,-4,-4.95,-5.9]
export type Saloon='coach'|'shuttle'|'trolleybus'|'tram'
export function cabin(pool:Pool,stage:Stage,riders:Riders){
  const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  // Instance colours only dye the fabric, keeping the baked complexion
  // and hair independent from the clothes without separate draw calls.
  finish.customProgramCacheKey=()=>'cabin-rider'
  finish.onBeforeCompile=s=>{
    s.vertexShader='attribute float fabric;\n'+s.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\nvColor.rgb=mix(color.rgb,vColor.rgb,fabric);')
  }
  const people=(g:T.BufferGeometry,parts:number)=>lodPools(g,g=>pool(g,finish,parts,false))
  const occupants={
    driver:people(riders.driver,1),
    forward:people(riders.forward,22),
    left:people(riders.left,22),
    right:people(riders.right,22)
  }
  const back=new RoundedBoxGeometry(.105,.64,.465,1,.043).rotateZ(.1).translate(-.147,.21,0)
  const lower=new RoundedBoxGeometry(.488,.112,.472,1,.033).translate(.117,-.127,0)
  const mount=new T.BoxGeometry(.26,.379,.285).translate(.03,-.358,0).toNonIndexed()
  const head=new RoundedBoxGeometry(.131,.181,.316,1,.043).translate(-.158,.535,0)
  // Loop handles on the backrests, as in the Cherkasy buses. Trolleybus and
  // van seats share the mesh.
  const loop=new T.TorusGeometry(.105,.013,5,9,Math.PI).scale(1,.62,1).rotateY(Math.PI/2).translate(-.165,.605,0).toNonIndexed()
  const seat=pool(mergeGeometries([back,lower,mount,head,loop]),new T.MeshStandardMaterial({roughness:.87}),23,false)
  for(const g of [back,lower,mount,head,loop])g.dispose()
  const tramCover=new T.Color()
  const pattern=[0x2e4654,0x37504a,0x3f4448,0x5b3038].map(h=>new T.Color(h))
  const trim=[0x3d536a,0x964f39,0x8a8a70,0x37393a,0xc9c0ac,0x4a6956,0x6c3848,0x645649].map(h=>new T.Color(h))
  // Bounds include the backrest, knees, feet and the tallest seated pose.
  // Only the shell casts shadows, so clipped rows need no GPU instances.
  const bounds=new T.Sphere(new T.Vector3(),1.02)
  return (pose:T.Matrix4,kind:Saloon,seed:number,range:number,view:T.Frustum,passenger=false,tier=0,night=0)=>{
    // Cull seat rows beyond the range where passengers are legible.
    if(range>=39)return
    const tram=kind==='tram',coach=kind==='coach',trolley=kind==='trolleybus',row=coach?coachRows:shuttleRows
    const cover=tram?tramCover.setHex(0xa44731).multiplyScalar(1+night*3):pattern[seed%pattern.length]
    const place=(x:number,z:number,i:number,reserved=false)=>{
      // The donated van windscreens rake back over the driver.
      const h=tram?1.39:trolley?1.37:coach?1.24:i?1.095:.978
      bounds.center.set(x+.14,h+.11,z).applyMatrix4(pose)
      if(!view.intersectsSphere(bounds))return
      local.makeTranslation(x,h,z).premultiply(pose)
      stage(seat,local,cover)
      if(reserved)return
      if(!i){
        stage(occupants.driver[tier],local,driverCoat)
        return
      }
      // Passenger choice remains fixed as the bus passes different stops.
      const hash=Math.imul(seed^Math.imul(i,0x9e3779b9),0x85ebca6b)
      const k=(hash^hash>>>16)>>>0
      if(k%7<3)return
      const a=.92+(k%19)*.009
      local.makeScale(a,a,a).setPosition(x,h,z).premultiply(pose)
      const neighbour=(k>>>23)%3
      const model=neighbour===0?occupants.forward:neighbour===1?occupants.left:occupants.right
      stage(model[device.mobile&&tier===1?2:tier],local,trim[((k>>>12)+i*3)%trim.length])
    }
    if(tram){
      place(5.36,-.5,0,!passenger)
      tramRows.forEach((x,i)=>{
        place(x,-.84,i*2+1)
        if(Math.abs(x)>=1&&Math.abs(x)<=4)place(x,.84,i*2+2,passenger&&x===-1.15)
      })
      return
    }
    if(trolley){
      place(4.72,-.62,0)
      trolleySeats.forEach(([x,z],i)=>place(x,z,i+3,passenger&&x===trolleySeat[0]&&z===trolleySeat[2]))
      return
    }
    place(coach?2.508:1.19,coach?-.59:-.49,0)
    for(let i=0;i<row.length;i++){
      place(row[i],coach?-.735:-.584,i*2+1)
      if(!coach||i!==row.length-1)place(row[i],windowSeat(coach)[2],i*2+2,passenger&&i===0)
    }
  }
}
