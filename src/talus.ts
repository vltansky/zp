import {naumovaBanks} from './khortytsia/naumova.ts'
import {chornaWalls} from './khortytsia/chorna.ts'
import {quarryWalls} from './khortytsia/sovutynaQuarry.ts'
import {gateWalls,inGateBed} from './khortytsia/sichGorge.ts'
import {lazniFoot} from './khortytsia/lazni.ts'
import {lighthouse} from './khortytsia/plans/belvederes.ts'
import {figure} from './riverGranite.ts'
import {inside,type World,type Cell} from './geography.ts'

export type Boulder={x:number;z:number;y:number;r:number;height:number;angle:number;shade:number;formation?:number;slab?:boolean;figure?:boolean;face?:boolean;toe?:boolean;gateBase?:number;quarryBase?:number;chorna?:number;bankDip?:number}

// The geological survey identifies the faces. Loose stones and fractures
// are estimates. Use the same candidates in each LOD and in both workers.
export function talus(w:World,cell:Cell,random:()=>number,emit:(a:Boulder)=>void){
  if(cell.rockShelves)lazniFoot(w,cell,emit)
  gateWalls(w,cell,emit)
  quarryWalls(w,cell,emit)
  chornaWalls(w,cell,emit)
  naumovaBanks(w,cell,emit)
  const mask=cell.stone!
  // Keep the original wet samples for the placement RNG. Consuming even
  // one extra draw on a new shelf would move every later cliff in this tile.
  const pool=(x:number,z:number)=>w.wet(x,z)||cell.rockShelves?.some(p=>inside(x,z,p))
  for(let k=0;k<1024;k++){
    const i=k%32,j=k>>5
    if(mask[j*33+i]<150)continue
    const x=cell.i*128+(i+random())*4,z=cell.j*128+(j+random())*4
    const dx=w.height(x+1,z)-w.height(x-1,z),dz=w.height(x,z+1)-w.height(x,z-1)
    const rise=Math.hypot(dx,dz)/2
    if(w.pierAt(x,z))continue
    if(pool(x,z)){
      // The eastern bench carries joints several metres past the waterline.
      // Use spatial noise, not the talus RNG. Inland blockers must stay put.
      if(x> -2480&&x< -2180&&z> -965&&z<565&&Math.hypot(x-lighthouse.p[0],z-lighthouse.p[1])>7){
        const joint=Math.sin(z*.102+x*.32)+.46*Math.cos(z*.64-x*.4)
        if(joint>.12&&w.height(x,z)===14.5){
          const wear=.5+.5*Math.sin(x*4.61+z*2.17)
          const r=.32+joint*(.33+.41*wear)
          const height=Math.min(.44,.12+joint*.09+.24*(1-wear)**2)
          emit({x,z,y:14.5,r,angle:1.57+1.49*Math.sin(x*1.12+z*.85),height,shade:.41+.28*wear})
        }
      }
      continue
    }
    const ledge=rise>.48,edge=pool(x+4,z)||pool(x-4,z)||pool(x,z+4)||pool(x,z-4)
    if(!ledge&&!edge&&random()>.12)continue
    const r=ledge?.30+random()*.85:edge?.14+random()**2*.74:.11+random()*.34
    const {edge:road,d}=w.street(x,z)
    if((road&&d<road.r.w/2+r+2)||w.near(x,z).walls.length&&w.wall(x,z,r+.75))continue
    const y=w.height(x,z)
    // Keep the original random stream so loose stones do not move between builds.
    const stone:Boulder={x,z,y,r,height:r*(ledge?1.05+random()*.61:.57+random()*.34),
      angle:Math.atan2(dx,dz)+random()*.51-.25,shade:.59+random()*.7}
    if(rise>.83&&r>.52&&y>15.3&&Math.hypot(x-figure[0],z-figure[1])>3.6){
      stone.face=true
      stone.r=r*1.85
      stone.height=Math.min(5.3,stone.r*(1.25+rise*.61))
      stone.shade=.7+stone.shade*.36
    }
    // Consume the original random draws before replacing the faces.
    // Otherwise every stone downstream in this tile changes location.
    if(stone.face&&inGateBed(x,z))continue
    emit(stone)
  }
}
