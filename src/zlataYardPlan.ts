import type {Area,City,Point} from './types.ts'

export const zlataHouse=60908577
const [ax,az]=[1782.42,1280.5],dx=1816.03-ax,dz=1304.66-az,length=Math.hypot(dx,dz)
const ux=dx/length,uz=dz/length
export const zlataEntrance:Point=[ax+.532*dx,az+.532*dz]
export const zlataYaw=-Math.atan2(uz,ux)
export const zlataAt=(u:number,d:number):Point=>[
  zlataEntrance[0]+ux*u-uz*d,
  zlataEntrance[1]+uz*u+ux*d
]
const ring=(p:Point[])=>p.map(([u,d])=>zlataAt(u,d))

// Keep the same opening between the paired posts seen from the 2017 camera.
// Neither the path width nor the position of the hidden edge is a survey.
export const zlataPath:Area={id:-zlataHouse,type:'pedestrian',use:'footway',surface:'paving_stones',
  p:ring([[-1.5,0],[1.52,0],[1.52,4.6],[2.1,7.1],[4.13,15.9],[4.72,18.4],
    [1.68,18.4],[1.12,16.6],[-.91,8],[-1.75,5.6]])}
export const zlataBeds:Point[][]=[
  ring([[-1.8,4.1],[-4.12,3.7],[-7.4,5.1],[-8.35,8.5],[-6.4,13.4],[-4.05,15.8],[-.23,15.9],[-1.74,8.45]]),
  ring([[1.64,4.4],[4.8,4.25],[7.45,7.45],[7.68,11.1],[6.09,14.9],[4.22,14.95],[2.4,8.28]])
]
export const zlataCanopyPosts:Point[]=ring([[-1.51,.21],[1.51,.21],[1.51,2.66],[-1.51,2.66]])
export const zlataGate:Point[]=ring([[.95,17.2],[4.72,17.2]])
export const zlataFence:Point[]=ring([[5.1,5.9],[7.85,7.35],[8.15,11.5]])
export const zlataBench=zlataAt(-3.65,5.06)
export const zlataBollards:Point[]=ring([[-2.1,7.6],[-1.12,11.8],[3.36,10.85],[4.62,14.3]])

export function ownsZlataYard(city:City){
  return city.areas.some(a=>a.id===zlataPath.id)
}

export function addZlataYard(city:City){
  if(!city.buildings.some(b=>b.id===zlataHouse)||ownsZlataYard(city))return city
  return {...city,areas:[...city.areas,zlataPath]}
}

export function zlataBarriers(line:(a:Point,b:Point,r:number,bridge?:boolean,fence?:number)=>void){
  for(const p of zlataCanopyPosts)line(p,p,.055)
  for(const p of zlataGate)line(p,p,.33)
  for(const p of zlataBollards)line(p,p,.078)
  line(zlataFence[0],zlataFence[1],.07,false,1.3)
  line(zlataFence[1],zlataFence[2],.07,false,1.3)
  line(zlataAt(-4.45,5.06),zlataAt(-2.85,5.06),.26)
}
