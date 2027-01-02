import type {Point} from './types.ts'
import type {Player} from './motion.ts'
import {tr} from './i18n.ts'

// Park on the approach, outside the walls of 193089781 and 468858651.
// The Zavodska service road ends before the yard. Its direct chord crosses a shed.
export const garages=[
  {id:'nyzhnodniprovska',name:tr('Нижньодніпровська'),p:[-162,1293] as Point},
  {id:'zavodska',name:tr('Біля Заводської'),p:[1444,-520] as Point},
] as const
export type Garage=typeof garages[number]
type Driver=Pick<Player,'x'|'z'|'speed'|'side'|'drive'|'trip'|'ride'|'borrowed'>
const gap=(p:Pick<Driver,'x'|'z'>,g:Garage)=>(p.x-g.p[0])**2+(p.z-g.p[1])**2
export const nearestGarage=(p:Pick<Driver,'x'|'z'>)=>gap(p,garages[0])<=gap(p,garages[1])?garages[0]:garages[1]
export function garageAt(p:Pick<Driver,'x'|'z'>){
  const g=nearestGarage(p)
  if(gap(p,g)<=12**2)return g
}
export function parkedAt(p:Driver){
  if(!p.drive||p.trip||p.ride||p.borrowed&&!p.borrowed.selected||!(p.speed**2+p.side**2<.25))return
  return garageAt(p)
}

// Keep GPS in driving mode through the yard. A final point identical by
// reference to the goal tells navigation that the last hop is on foot.
export function garagePath(from:Point,to:Point,path:Point[]|undefined){
  const [x,z]=garages[1].p
  if(to[0]!==x||to[1]!==z)return path
  const turn:Point=[1496,-545],gate:Point=[1512.19,-581.74],end:Point=[x,z]
  const near=(p:Point)=>Math.hypot(p[0]-from[0],p[1]-from[1])
  if(near(end)<12)return [from,end]
  if(near(turn)<12)return [from,turn,end]
  const kerb=path?.at(-2)
  if(path&&kerb&&path.at(-1)===to&&Math.hypot(kerb[0]-gate[0],kerb[1]-gate[1])<2)
    return [...path.slice(0,-1),turn,end]
  return path
}

export function garageDestination(goal?:Point){
  if(goal)for(const g of garages)if(g.p[0]===goal[0]&&g.p[1]===goal[1])return g
}

export function garageApproach(p:Pick<Driver,'x'|'z'>,goal?:Point){
  const g=goal?garageDestination(goal):nearestGarage(p)
  if(g&&gap(p,g)<=(goal?250:80)**2)return g
}
