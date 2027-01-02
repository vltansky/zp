import type {Area,City,Point} from '../../types.ts'

// Plain data only: ground workers read it, and they never load a scene.

// Inside the kerbs of ways 252886665 and 33685616: the carriageways stay as mapped.
export const freedomSetts:Point[]=[[28116,11098],[28131,11094],[28152,11106],[28199,11120],[28303,11141.5],[28407,11165.5],[28394,11231],
  [28359,11224],[28220,11196],[28104,11172],[28109,11141]]
// The monument was taken down in 2014. The site is level paving in this scene.
export const freedomSite:Point[]=[[28063,11100],[28090,11079],[28114,11102],[28109,11141],[28103,11146],[28051,11133]]
// The walk inside OSM footway 396886183, from the theatre to the basins.
export const operaTerrace:Point[]=[[28229.2,11739.5],[28272,11745],[28263.8,11782],[28247,11862],[28193,11851],[28197,11811.3],[28213.4,11814.7]]
// Basins of OSM ways 371180051-371180054, which the map draws itself.
export const operaBasins:Point[][]=[
  [[28240.73,11748.91],[28237.97,11760.51],[28247.21,11762.7],[28249.96,11751.1]],
  [[28230.64,11789.48],[28227.7,11803.52],[28239.98,11806.09],[28242.92,11792.05]],
  [[28200.08,11824.38],[28195.97,11843.21],[28213.39,11847.01],[28217.51,11828.17]],
  [[28224.74,11829.72],[28220.92,11848.26],[28236.13,11851.39],[28239.95,11832.83]]
]

/** Plan metres to world metres: x along (u,v), d to its right-hand side. */
const frame=(x:number,z:number,u:number,v:number)=>(a:number,d:number):Point=>[x+a*u-d*v,z+a*v+d*u]
type Frame=ReturnType<typeof frame>
const box=(at:Frame,x0:number,x1:number,d0:number,d1:number)=>[at(x0,d0),at(x1,d0),at(x1,d1),at(x0,d1)]
const disc=(at:Frame,x:number,d:number,r:number)=>Array.from({length:24},(_,i)=>at(x+r*Math.cos(i*Math.PI/12),d+r*Math.sin(i*Math.PI/12)))

const flag=frame(28422.81,-23544.6,.36704,.9302),mid=42.8,pole=70
/** Near corners of the lawns on the flag square, mirrored about the pole. */
export const flagLawns=[14,40].flatMap(a=>[[a,pole-24],[a,pole+10]]).flatMap(([a,d])=>[[mid-a-16,d],[mid+a,d]]).filter(([x])=>x>-15&&x<83)
const fort=frame(29035.91,-23312.46,.443,.8965)
const garden=frame(27935.9,11024.4,.848,.53)
/** Same plan axes as `spot` in the paving of the town: z runs along (sin,cos) of the yaw. */
const independence=frame(28047.49,12535.34,0,-1),shevchenko=frame(28299.45,11537.3,Math.cos(1.336),-Math.sin(1.336))
const paved=(p:Point[],holes?:Point[][]):Area=>({type:'pedestrian',p,holes})

const squares:Partial<Record<string,Area[]>>={
  kherson:[
    paved(box(flag,-19,99,19,119),flagLawns.map(([x,d])=>box(flag,x,x+16,d,d+14))),
    paved(box(fort,-9,23.5,27.5,88)),paved(box(fort,20,73,49.5,81)),paved(box(fort,2,8.9,1.2,27.5))
  ],
  kharkiv:[
    paved(freedomSetts),paved(freedomSite),paved(operaTerrace,operaBasins),
    paved(box(garden,-90,138,-13.5,13.5)),paved(disc(garden,0,0,28.5)),
    paved(disc(independence,0,0,26.5)),paved(box(independence,-28,26.5,0,48)),
    paved(disc(shevchenko,0,0,20)),paved(box(shevchenko,-19,19,4,30))
  ]
}
/** Squares the map leaves unpaved. Their outlines keep grass, trees and litter
 * off the slabs a scene lays there. */
export function withTownSquares(city:City):City{
  const own=squares[city.town??'']
  return own?{...city,areas:[...city.areas,...own]}:city
}
