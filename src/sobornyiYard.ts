import type {Band} from './pavement.ts'
import type {Point,Road} from './types.ts'
import type {Cell,World} from './geography.ts'
import type {Strip} from './yardWalk.ts'

export const towerLane=379542220
const bank=4.14
const sections=new WeakMap<Road,ReturnType<typeof crossSection>>()

// Only the straight run opposite the playground is visible in both 2013
// reports. The kerbs share a datum with the parking and entrance surfaces.
function crossSection(road:Road){
  const [x,z]=road.p[1],[u,v]=road.p[2]
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
  const at=(t:number,d:number):Point=>[x+t*dx-d*dz,z+t*dz+d*dx]
  const bands:Band[]=[
    {a:at(1,bank/2),b:at(length,bank/2),width:bank,ink:'#00e100'},
    {a:at(1,bank+4.35),b:at(length+5,bank+4.35),width:8.7,ink:'#0011c3'}
  ]
  return {at,length,bands,yaw:-Math.atan2(dz,dx)}
}

function frontage(road:Road){
  const cached=sections.get(road)
  if(cached)return cached
  const plan=crossSection(road)
  sections.set(road,plan)
  return plan
}

export function towerBands(road:Road){
  return road.id===towerLane?frontage(road).bands:[]
}

export function towerKerbs(w:World,cell:Cell,road:Road):Strip[]{
  const {at,yaw,length}=frontage(road)
  const result:Strip[]=[]
  // Leave the return and the entrance flare open. The stripe phase follows
  // the road, so an omitted stone cannot invert the colours on the next tile.
  for(const d of [-road.w/2-.1,bank]){
    for(let i=3;i<length-4;i++){
      const [x,z]=at(i+.5,d)
      if(w.near(x,z)!==cell||w.wall(x,z,.6))continue
      result.push({yaw,yard:road.id,stones:[[at(i,d),at(i+1,d)]],paint:i%2?0xd9d6c9:0x413f3d})
    }
  }
  return result
}

// The aerial circle east of the rocket and the two ground views identify
// the same dry basin. Its apron and collision use the same estimated centre.
export const fishCourt={x:-302,z:-697,radius:4.25,apron:6.45}
