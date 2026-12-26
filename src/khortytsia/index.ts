import * as T from 'three'
import {random,type World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {rows} from '../passageRows.ts'
import {church} from '../sich.ts'
import {sichGateSites} from '../sichGatePlan.ts'
import {palisadeGate,timberGate,watchRoof} from '../sichGates.ts'
import {sichStockade} from '../sichStockade.ts'
import {sites as belvederes} from './belvederes.ts'
import {sites as horseTheatre} from './horseTheatre.ts'
import {sites as museumGreen} from './museumGreen.ts'
import type {IslandRegionId} from './plans.ts'
import {sites as sanctuaries} from './sanctuaries.ts'
import type {IslandSite} from './site.ts'

export {khortytsiaTrail} from '../khortytsiaTrail.ts'

const northBelvederes=new Set(['belvedere-cliff','cossack-mamay','old-lighthouse'])
const oakBelvederes=new Set(['hundred-year-oak'])

export function islandRegionSites(id:IslandRegionId):IslandSite[]{
  if(id==='belvederes-north')return belvederes.filter(s=>northBelvederes.has(s.name))
  if(id==='belvederes-oak')return belvederes.filter(s=>oakBelvederes.has(s.name))
  if(id==='belvederes-south')return belvederes.filter(s=>!northBelvederes.has(s.name)&&!oakBelvederes.has(s.name))
  if(id==='horseTheatre')return horseTheatre
  if(id==='museumGreen')return museumGreen
  return sanctuaries
}

export interface SichParts {
  bit:T.BufferGeometry
  rod:T.BufferGeometry
  beam:T.BufferGeometry
  needle:T.BufferGeometry
  wall:T.Material
}

export function sich(w:World,s:Site,{bit,rod,beam,needle,wall}:SichParts){
  const rnd=random(447)
  const oak=()=>[0xb7afa2,0xa89b8f,0xc0b9b0,0x928981,0xb2ac9e][Math.floor(rnd()*5)]
  const timber=church(w,s)
  const towers=w.city.buildings.filter(b=>b.id===532082992||b.id===532082993)
  for(const b of towers)for(const gate of rows.get(b)??[])timberGate(s,gate,b.id===532082993,w.height,timber)
  const palisadeGates=sichGateSites(w.city)
  for(const gate of palisadeGates)palisadeGate(s,gate,w.height)
  // Never rotate UVs on the shared cylinder used by other landmarks.
  const stake=beam.clone(),uv=stake.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)/7,uv.getX(i))
  s.at(0,0,0)
  for(const [x,z] of sichStockade(w.city).posts){
    const y=w.height(x,z),height=3.03+rnd()*.52
    const angle=rnd()*Math.PI*2
    s.put(x,y+height/2-.1,z,.315,height+.25,.315,oak(),stake,timber.log,angle)
    s.put(x,y+height+.12,z,.304,.32+rnd()*.17,.304,0x827669,needle,undefined,angle)
  }
  for(const [x,z,width,angle] of [[-2603.96,-848.17,5.4,.51]]){
    s.at(x,w.height(x,z),z,angle)
    // The path ends at the stone plinth. The dark arched door is shut.
    // Grade rises about 65 cm from the centre to the sill. Carry
    // the opposite footing down the full slope towards the Dnipro.
    s.put(0,.36,0,width+.08,4.68,width+.08,0x635d51,bit,wall)
    for(let i=0;i<13;i++){
      const level=2.82+i*.285
      s.put(0,level,0,width,.288,width,oak(),bit,timber.log)
      for(const side of [-1,1])s.put(i%2?side*2.56:0,level,i%2?0:side*2.56,
        width+.47,.253,.253,0x726354,bit,undefined,i%2?Math.PI/2:0)
    }
    for(let side=0;side<4;side++){
      s.at(x,w.height(x,z),z,angle+side*Math.PI/2)
      for(let j=-2;j<13;j++)for(let k=0;k<11;k++){
        const u=(k-5)*.5+(j%2?.08:-.08)
        if(!side&&Math.abs(u)<.85)continue
        s.put(u,j*.265-.65,2.77,.48,.245,.14+rnd()*.07,[0x746f65,0x918578,0x877e6e,0x686056][Math.floor(rnd()*4)])
      }
      s.put(0,4.5,2.71,.43,.135,.036,0x251e19)
      for(const d of [-1,1])s.bar(d*2.39,7.29,2.44,d*1.66,8.19,2.44,.13,0x635241)
      s.put(0,7.98,2.45,width,.13,.17,0x544535)
    }
    s.at(x,w.height(x,z),z,angle)
    s.put(0,1.39,2.78,1.48,2.17,.14,0x31261e)
    for(let j=-4;j<=4;j++){
      const h=1.93+Math.sqrt(1-(j/5)**2)*.42
      s.put(j*.15,h/2+.34,2.876,.141,h,.068,0x4b3e33)
    }
    s.put(0,2.24,2.935,.82,.295,.052,0x332722)
    s.put(0,6.43,0,width*1.07,.19,width*1.07,0x685846)
    for(const a of [-.45,0,.45])for(const b of [-.45,0,.45])s.put(width*a,7.2,width*b,.22,2.6,.22,0x7c634b)
    watchRoof(s,0,8.23,width+1.49,width+1.49,4.1,timber.tiles)
    s.put(0,12.72,0,.16,2,.16,0x776241,rod)
  }
}
