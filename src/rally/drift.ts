import type {Go} from '../cityWire.ts'
import type {Point} from '../types.ts'

// The car park in front of «Райдуга». The relay has no map, so the outline is
// repeated here. qa/rally.spec.ts keeps it equal to area 17636826 of data/city.json.
export const square:Point[]=[[495,1561.72],[560.41,1477.45],[577.44,1491.98],[627.64,1531.03],[633.54,1536.11],[566.94,1618.93],[561.96,1615.23],[509.1,1572.19]]
export const centre:Point=[565,1550]
export const joinTime=120_000,runTime=90_000
// More cars than this get in each other's way in the square.
export const limit=8
// Same test as inside() in geography.ts. Importing that would put the whole city map into the relay.
export function inSquare(x:number,z:number){
  let yes=false
  for(let i=0,j=square.length-1;i<square.length;j=i++){
    const [ax,az]=square[i],[bx,bz]=square[j]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}

// In a held drift the car moves 5 to 12 m/s sideways. Ordinary cornering stays
// below 1.6 and circling at full lock below .5, so neither scores.
const sideways=3,forward=4
type Driver={x:number,z:number,model:number,ghost?:boolean,go?:Go}
export const drivesIn=(p?:Driver)=>!!p&&p.model>=0&&inSquare(p.x,p.z)
export const sliding=(p?:Driver)=>!!p?.go&&!p.ghost&&Math.abs(p.go[1])>sideways&&p.go[0]>forward&&drivesIn(p)

// Ten points for each metre slid sideways, so both speed and angle pay, as in other
// games with a drift score. No car holds more than `most`, only a changed game reports it.
const most=15
export const points=(p:{go?:Go},seconds:number)=>10*Math.min(most,Math.abs(p.go?.[1]??0))*seconds

export type Bay={x:number,z:number,yaw:number}
// Arrivals line up across the square, six metres apart, facing its middle line.
// Two free rows stay between them for driving out. There are more bays than
// members, because other cars may already stand there.
export const bays:Bay[]=(()=>{
  const list:Bay[]=[]
  // The square lies askew: `u` runs along its long side and `v` across it.
  const u:Point=[.78,.625],v:Point=[-.625,.78]
  for(const side of [-1,1])for(const row of [26,16])for(let i=-3;i<=3;i++){
    const x=centre[0]+u[0]*i*6+v[0]*side*row,z=centre[1]+u[1]*i*6+v[1]*side*row
    if(inSquare(x,z))list.push({x,z,yaw:Math.atan2(-v[0]*side,v[1]*side)})
  }
  return list
})()
