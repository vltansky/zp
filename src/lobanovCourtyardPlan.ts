import type {Area,Building,City,Point} from './types.ts'

export const ryabaId=833771479
export const sportyId=52154557

// The measured street wall is centred on the existing cadastral alignment.
const front:Point=[-824.51,-1381.31]
const bearing=Math.atan2(-23.66,18.30),ux=Math.cos(bearing),uz=Math.sin(bearing)
export const ryabaYaw=-bearing
export const ryabaAt=(u:number,d:number):Point=>[front[0]+ux*u-uz*d,front[1]+uz*u+ux*d]
export const ryabaEntry=ryabaAt(0,0)
export const ryabaFrog=ryabaAt(.7,29.4)
export const poolRing=Array.from({length:6},(_,i)=>{
  const a=i*Math.PI/3
  return ryabaAt(.7+2.45*Math.cos(a),29.4+2.45*Math.sin(a))
})
const ryabaOutline:Point[]=[
  ryabaAt(-13.075,0),ryabaAt(13.075,0),ryabaAt(13.075,14.95),ryabaAt(6.375,14.95),
  ryabaAt(6.375,12.52),ryabaAt(-6.375,12.52),ryabaAt(-6.375,15.70),ryabaAt(-13.075,15.70)
]
// Leave the chamfered service junction free on the shorter fence side.
export const ryabaFence:Point[]=[[-23.8,-12.75],[-.84,-12.75],[.84,-12.75],[31.1,-12.75]]
  .map(([u,d])=>ryabaAt(u,d))

const corner:Point=[-738.62,-1368.38]
const wingAngle=Math.atan2(12.01,15.24),wx=Math.cos(wingAngle),wz=Math.sin(wingAngle)
export const sportyAt=(u:number,d:number):Point=>[corner[0]+wx*u-wz*d,corner[1]+wz*u+wx*d]
export const sportyDoor=sportyAt(1.35,0)
export const sportySign:Point=[-740.17,-1366.52]
export const sportyBed:Point[]=[[.2,4.9],[2.85,4.9],[3.9,7.4],[3.95,12.2],[.4,12.2],[0,8.8]]
  .map(([u,d])=>sportyAt(u,d))

export function lobanovPaving(city:City):Area[]{
  const areas:Area[]=[]
  if(city.buildings.some(b=>b.id===ryabaId)){
    areas.push({type:'pedestrian',use:'footway',surface:'concrete',p:[[-.8,-12.8],[.8,-12.8],[.8,-7.1],[1.35,-6.9],[1.35,-.20],[-1.35,-.20],[-1.35,-6.9],[-.8,-7.1]]
      .map(([u,d])=>ryabaAt(u,d))})
  }
  if(city.buildings.some(b=>b.id===sportyId)){
    areas.push({type:'pedestrian',use:'footway',surface:'asphalt',p:[[.02,.02],[4.3,.02],[6.2,4.85],[6.3,7.3],[4.1,7.3],[3.82,5.05],[2.72,4.75],[.02,4.75]]
      .map(([u,d])=>sportyAt(u,d))})
  }
  return areas
}

export function lobanovKindergarten(building:Building):Building{
  return building.id===ryabaId?{...building,p:ryabaOutline,levels:2,material:'brick',colour:'#aa9676',roof:'hipped'}:building
}

export function lobanovBarriers(city:City,line:(a:Point,b:Point,r:number,bridge?:boolean,fence?:number)=>void){
  if(city.buildings.some(b=>b.id===ryabaId)){
    for(let i=0;i<poolRing.length;i++)line(poolRing[i],poolRing[(i+1)%poolRing.length],.12)
    line(ryabaFrog,ryabaFrog,.42)
    line(ryabaFence[0],ryabaFence[1],.14,false,1.3)
    line(ryabaFence[2],ryabaFence[3],.14,false,1.3)
    for(const p of ryabaFence)line(p,p,.28,false,1.3)
  }
  if(city.buildings.some(b=>b.id===sportyId)){
    for(let i=0;i<sportyBed.length;i++)line(sportyBed[i],sportyBed[(i+1)%sportyBed.length],.055)
  }
}
