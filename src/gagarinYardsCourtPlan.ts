import type {Point} from './types.ts'

export const dovzhenkoBasin = {x: 1651.3, z: 980.9, radius: 7.25}
const walkEdge = 9.45

export function dovzhenkoWalk(x: number, z: number) {
  if(Math.abs(x-dovzhenkoBasin.x)>walkEdge||Math.abs(z-dovzhenkoBasin.z)>walkEdge)return false
  const distance = Math.hypot(x-dovzhenkoBasin.x,z-dovzhenkoBasin.z)
  return distance>=dovzhenkoBasin.radius-.14&&distance<=walkEdge
}

export function paintDovzhenkoWalk(g: CanvasRenderingContext2D) {
  const {x,z,radius}=dovzhenkoBasin
  g.beginPath()
  g.arc(x,z,walkEdge,0,Math.PI*2)
  g.arc(x,z,radius-.14,0,Math.PI*2,true)
  const edge=g.createRadialGradient(x,z,radius,x,z,walkEdge)
  edge.addColorStop(0,'#00c217')
  edge.addColorStop(.76,'#00c217')
  edge.addColorStop(1,'#00c21700')
  g.fillStyle=edge
  g.fill('evenodd')
}

const north: Point = [1657.34,927.69]
const south: Point = [1606.91,990.79]
const matches = (a: Point,b: Point) => Math.hypot(a[0]-b[0],a[1]-b[1])<.05

// Match both endpoints of the photographed long wall. The opposite side
// has the existing stair entrances and must retain the normal door plan.
export function dovzhenkoFace(id: number,a: Point,b: Point) {
  return id===60908501&&(matches(a,north)&&matches(b,south)||matches(a,south)&&matches(b,north))
}

const blue={enclosed:true,skirt:0x98aeb5,frame:0xdedacb}
const brown={enclosed:true,skirt:0x966950,frame:0xb29e80}
const white={enclosed:true,skirt:0xbaafa2,frame:0xe1dfd4}
const open={enclosed:false,skirt:0x6f6860,frame:0xaaa093}

// Fractions run from the near end of the photographed elevation. Group
// the closures by storey instead of distributing them onto adjoining walls.
const bays=[
  [.19,[blue,brown,blue,blue]],
  [.44,[brown,brown,brown,open]],
  [.60,[white,white,brown,open]],
  [.79,[brown,blue,white,undefined]],
] as const

export function dovzhenkoBalcony(fraction: number,floor: number) {
  return bays.find(([center])=>Math.abs(fraction-center)<.025)?.[1][floor-1]
}

// Each estimate replaces a nearby crown in the satellite survey instead
// of adding a second trunk. Heights are estimated against the five floors.
export const dovzhenkoTrees = new Map<string,[number,number,number,number]>([
  ['1620.75,983.25',[1619.25,982.75,16,8]],
  ['1634.75,969.75',[1633.75,964.75,17,8]],
  ['1649.25,948.25',[1649.75,945.25,16,7]],
])
