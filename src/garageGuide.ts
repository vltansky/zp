import {Vector3,type PerspectiveCamera} from 'three'
import {garageApproach,garageAt,garageDestination,parkedAt,type Garage} from './tuningGarages.ts'
import {tr} from './i18n.ts'
import {along,metres,type Way} from './navigation.ts'
import {telemetry} from './telemetry.ts'
import type {Player} from './motion.ts'
import type {Point} from './types.ts'

export function garageGuide(p:Player,camera:PerspectiveCamera,service:()=>void){
  const pin=document.createElement('div'),point=new Vector3()
  pin.id='garageGuide'
  pin.hidden=true
  document.getElementById('ui')!.append(pin)
  let last:Garage|undefined,y=0
  return (goal?:Point,blocked=false,way?:Way)=>{
    service()
    const destination=garageDestination(goal)
    const g=!blocked&&!p.trip&&!p.ride&&(p.drive||destination||garageAt(p))&&garageApproach(p,goal)
    if(!g||parkedAt(p)){
      if(!pin.hidden)pin.hidden=true
      if(!g)last=undefined
      return destination
    }
    // Until the last turn, indicate the driveway instead of pointing through a building.
    const turn=way?.ahead!==undefined&&way.ahead>4?along(way.guide.path,way.ahead):undefined
    const [x,z]=turn??g.p
    if(last!==g){
      last=g
      y=p.world.ground(...g.p)
      telemetry?.used('garage-guide',g.id)
    }
    let label:string,edge=''
    if(garageAt(p)){
      label=p.drive&&(!p.borrowed||p.borrowed.selected)?tr('СТО · Зупиніться тут'):tr('Зупиніться за кермом свого авто')
      pin.style.left='50%';pin.style.top='46%'
    }else{
      // Use the rendered camera, including a free look. A point behind it
      // has mirrored screen coordinates, so choose its edge before clamping.
      point.set(x,(turn?p.world.ground(x,z):y)+.4,z).applyMatrix4(camera.matrixWorldInverse)
      if(point.z>=0)edge=point.x<0?'left':'right'
      point.applyMatrix4(camera.projectionMatrix)
      if(!edge&&Math.abs(point.x)>.94)edge=point.x<0?'left':'right'
      pin.style.left=edge?(edge==='left'?'0%':'100%'):'clamp(72px,'+(50+point.x*50)+'%,100% - 72px)'
      pin.style.top=(edge?46:Math.max(42,Math.min(72,50-point.y*50)))+'%'
      label=(turn?tr('До СТО'):tr('СТО'))+' · '+metres(way?.guide.metres??Math.hypot(x-p.x,z-p.z))
    }
    if(pin.dataset.edge!==edge)pin.dataset.edge=edge
    if(pin.textContent!==label)pin.textContent=label
    if(pin.hidden)pin.hidden=false
    return destination
  }
}
