import type {Point} from '../../types.ts'
import type {Barrier} from '../plan.ts'

// OSM node 2817753526. The guide text gives the order of the figures and the
// ship shape with its bow to the east; it has no measurements. Spacing and
// heights are estimated from the photograph of the three tallest poles.
export const ship={x:-2593.84,z:-29.71,length:15,beam:8.4}
export interface Idol {name:string;p:Point;h:number;d:number;yaw:number;pointed?:true}
const at=(u:number,v:number):Point=>[ship.x+u,ship.z+v]
// A yaw of -90 degrees turns the carved face west, toward the entrance.
const west=-Math.PI/2
export const idols:Idol[]=[
  {name:'Перун',p:at(3.4,0),h:3.3,d:.52,yaw:west},
  {name:'Дажбог',p:at(3,2.3),h:2.75,d:.43,yaw:west},
  {name:'Мокоша',p:at(3,-2.3),h:2.55,d:.44,yaw:west},
  {name:'Білобог',p:at(-.4,3.5),h:2.3,d:.42,yaw:Math.PI},
  {name:'Чорнобог',p:at(-.4,-3.5),h:2.3,d:.42,yaw:0},
  {name:'Ключник',p:at(-7.3,-1.35),h:2.1,d:.4,yaw:west,pointed:true},
  {name:'Чур',p:at(-7.3,1.35),h:2.2,d:.4,yaw:west,pointed:true}
]
export const simargl=at(5.7,0)
/** Strybog: the truncated mast and offering column. */
export const mast={p:at(0,0),h:1.05,d:.6}
/** Khors: the log box of the stern, with a wolf on each side. */
export const stern={p:at(-3.7,0),along:1.5,across:2.2,h:1}
export const helm=at(-5.35,0)
export const benches:[Point,Point][]=[[at(-2.4,5.3),at(.4,5.3)]]
/** Low stones trace the hull. The stern stays open between the guards. */
export const hull=Array.from({length:30},(_,i):Point=>{
  const t=(i+.5)/30,side=i%2?1:-1,u=ship.length*(t-.5)
  const s=Math.max(0,2*u/ship.length)
  return at(u,side*(ship.beam/2)*Math.sqrt(1-s**2.4)*(u<-5?1-.09*(-5-u)**2:1))
})
export function shipWalls(line:Barrier){
  for(const {p,d} of idols)line(p,p,d/2+.03)
  line(mast.p,mast.p,mast.d/2)
  const [x,z]=stern.p
  line([x,z-.5],[x,z+.5],.72)
  line(helm,helm,.24)
  line([simargl[0]-.3,simargl[1]],[simargl[0]+.3,simargl[1]],.22)
  for(const [a,b] of benches)line(a,b,.2)
}
