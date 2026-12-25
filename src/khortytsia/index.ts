import * as T from 'three'
import {random,type World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {rows} from '../passageRows.ts'
import {church} from '../sich.ts'
import {sichGateSites} from '../sichGatePlan.ts'
import {palisadeGate,timberGate} from '../sichGates.ts'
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
  const oak=()=>[0x716e67,0x68655e,0x7b7770,0x615d56,0x6e6a61][Math.floor(rnd()*5)]
  church(w,s)
  const towers=w.city.buildings.filter(b=>b.id===532082992||b.id===532082993)
  for(const b of towers)for(const gate of rows.get(b)??[])timberGate(s,gate,b.id===532082993,w.height)
  const palisadeGates=sichGateSites(w.city)
  for(const gate of palisadeGates)palisadeGate(s,gate,w.height)
  s.at(0,0,0)
  for(const [x,z] of sichStockade(w.city).posts){
    const y=w.height(x,z),height=3.03+rnd()*.52
    s.put(x,y+height/2-.1,z,.315,height+.25,.315,oak(),beam)
    s.put(x,y+height+.15,z,.304,.36+rnd()*.23,.304,oak(),needle)
  }
  const towerRoof=new T.CylinderGeometry(.15,.76,1,4,1,false,Math.PI/4)
  for(const [x,z,width,angle] of [[-2603.96,-848.17,5.4,.51]]){
    s.at(x,w.height(x,z),z,angle)
    for(let i=0;i<24;i++)s.put(0,i*.285-.35,0,width,.278,width,oak(),bit,wall)
    s.put(0,5.2,0,width*1.08,.28,width*1.08,0x69533c)
    for(const a of [-.45,0,.45])for(const b of [-.45,0,.45])s.put(width*a,7.2,width*b,.22,2.6,.22,0x7c634b)
    s.put(0,10.28,0,width+.75,4.1,width+.75,0x5f625e,towerRoof,wall)
    s.put(0,12.72,0,.16,2,.16,0x776241,rod)
  }
}
