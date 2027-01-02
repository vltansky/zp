import {quarter16Entries} from './quarter16Entries.ts'
import {mayakYardHall} from './quarter16Facades.ts'
import {ryabaId} from './lobanovCourtyardPlan.ts'
import {dobrolubova19} from './quarter08.ts'
import {lyceum79,sobornyi155Wings} from './quarter20.ts'
import {lyceum79Tower} from './lyceum79Facade.ts'
import {damYards05Roofs} from './damYardsPlan.ts'
import {damYards12RoofTints} from './damYards12Plan.ts'
import {damYards27Roofs} from './damYards27Plan.ts'
import {damYards17Roofs} from './damYards17Plan.ts'
import {sonechkoBuilding} from './sonechkoPlan.ts'
import {medvedevaStair} from './metalYardsMedvedeva.ts'
import {riverSteps,tileRed} from './riverSteps.ts'
import {compactDoor,domesticRoof} from './compactDwelling.ts'
import {raisedSection} from './avenueRoof.ts'
import {mayak} from './mayakPlan.ts'
import {krutSections} from './krutTowerPlan.ts'
import {krutTower} from './krutTower.ts'
import {krutRecess} from './heroivKrut.ts'
import {alefFront,schoolRailing} from './alefFront.ts'
import {fitWings,retainedDoors,type WingSection} from './wingGrade.ts'
import {terraces} from './terraces.ts'
import {schools,schoolEntry,isSchool,schoolFinishes} from './schoolSites.ts'
import {prospectBuilding} from './prospect.ts'
import {gymnasiumBuilding} from './gymnasium.ts'
import {institutions} from './institutionPlan.ts'
import {gorobchikBuilding} from './gorobchikPlan.ts'
import {eduFacade} from './edu/index.ts'
import {pintaPavilion} from './pintaPavilion.ts'
import {buildingStyle} from './buildingStyle.ts'
import {rows} from './passageRows.ts'
import {rowLining} from './rowWalls.ts'
import {DistantWindows} from './distantWindows.ts'
import {courtArches} from './courtyardArchPlan.ts'
import {passage} from './courtyardArch.ts'
import {hasRetailWall} from './sobornyiPlan.ts'
import {shevchenka24Tower} from './shevchenka24.ts'
import {hipRoof} from './hipRoof.ts'
import {boulevardRoofs,boulevardTiles,ironRoofs,shevchenka24Id} from './shevchenkoPlan.ts'
import type {PorchLamp} from './porchLights.ts'
import {apartmentWindows} from './roomCodes.ts'
import {Facades} from './wallShade.ts'
import {wallMaps,type WallCache} from './wallMaps.ts'
import type {DoorPlan} from './doorPlan.ts'
import {HOME,delegated,quarterColors} from './profiles.ts'
import {studentHalls,stairs as schoolStairs} from './entrances.ts'
import {avenueTower} from './aprilPlan.ts'
import {towerStone} from './towerLight.ts'
import {spire,twin} from './april.ts'
import {pick} from './fittings.ts'
export {setWindowLight} from './masonry.ts'
import {shopfronts} from './storefronts.ts'
import {landmark} from './facades.ts'
import * as T from 'three'
import {eastPowerhouseId} from './dniproHesPlan.ts'
import type {Building,Elevation} from './types.ts'
import {batches,Face} from './masonry.ts'
import {collectSlabs,settleSlabs} from './doorsteps.ts'
import {metalBox,garageSections,garageTop} from './garageFronts.ts'
import {cap,ridgedRoof,roofline} from './roofline.ts'
import {buildingHooks} from './places/registry.ts'

import {facadeWalls} from './facadeWalls.ts'
const roofs=[0x736763,0x6c6964,0x665c59,0x7b6157,0x726969,0x5c5f5c]
const bitumen=[0x5d5a56,0x66625c,0x55534f,0x6b675f]
export function buildBuildings(buildings:Building[], elevation:Elevation, lod:0|1|2, plans?:DoorPlan,porches?:PorchLamp[],blocked?:(x:number,z:number,r:number)=>boolean,wet?:(x:number,z:number)=>boolean,textureSize?:number,cache?:WallCache):T.Group {
  const group=new T.Group()
  const shade=lod<2?new Facades(lod,textureSize!==undefined?Math.min(1024,textureSize):undefined):undefined
  const b=batches(lod<2?group.userData.bays=[]:undefined,lod===0?group.userData.doors=[]:undefined)
  if(lod===0)collectSlabs(b)
  const fallback=(id:number)=>(group.userData.flatRoofFallbacks??=[]).push(id)
  // Keep an identical vertex layout across distant pages. A separate
  // material for blank walls splits each skyline batch in two.
  if(lod===2){
    b.stucco.windows=new DistantWindows()
    b.brick.windows=new DistantWindows()
  }
  const plates:object[]=group.userData.plates=[]
  for(const source of buildings)for(const building of source.garageEdges?garageSections(source,elevation):[source]){
    // The spanning dam landmark owns the machine hall mesh; the city index keeps its walls.
    if(building.id===eastPowerhouseId)continue
    const {id,p}=building
    if(p.length<3||delegated.has(id))continue
    // Glass is batched across buildings. Reset eligibility before any
    // specialised renderer can submit or skip this footprint.
    b.glass.residential=false
    // Place hooks run at three fixed points: replace before any shared
    // massing, shell once ring/roof are known, facade after the roof caps.
    // A hook returning false falls through to the generic pipeline.
    const hooks=buildingHooks.get(id)
    const base={b,building,elevation,lod,cap,group}
    if(hooks?.replace?.(base))continue
    const schoolBlock=isSchool(building)
    const finish=schoolBlock||id===gorobchikBuilding||id===sonechkoBuilding?schoolFinishes.get(id):undefined
    const tower=avenueTower(building)
    b.glass.residential=!schoolBlock&&lod<2&&apartmentWindows(building,!!tower)
    const sections=krutSections(building,elevation)
    if(sections){krutTower(sections,b,elevation,lod,cap);continue}
    if(tower){
      towerStone(group,b,tower,elevation(...tower.center),lod<2,parts=>twin(tower,parts,elevation,lod))
      if(tower.number==='214')continue
    }
    if(id===163559970)spire(b,elevation(-252,-697),lod)
    const {type,heritage,publicHall,domesticBalconies,market,stall,profile,small,compact,survey,brick,estimated,levels:rowsAtPeak,steel,rise,tiled,tint,flat:parapet,block}=buildingStyle(building)
    // At 189 and 224 the five-storey tag includes the raised section.
    // Subtract it only here, so the skyline still uses the full height.
    const levels=(id===163552835||id===163553688)&&rowsAtPeak===5?4:rowsAtPeak
    const academy=studentHalls.has(id)
    const home=id===HOME
    const medvedeva=medvedevaStair(building)
    const civic=institutions.get(building),front=civic?.front
    let openings=building.entrances?.length?building.entrances:schoolBlock&&schoolStairs.has(id)?undefined:plans?.get(building)?.map(d=>d.p)
    if(id===118587608&&!openings?.length)openings=krutRecess(building)
    const courtRoof=damYards17Roofs.get(id)??damYards27Roofs.get(id)
    const roofTint=hooks?.roofTint??courtRoof??damYards12RoofTints.get(id)??damYards05Roofs.get(id)
    const roof=roofTint??(id===5674899?0x605f5b:pick(roofs,id+61))
    const heights=p.map(([x,z])=>elevation(x,z))
    const y=heights.reduce((a,b)=>a+b,0)/heights.length
    const top=garageTop(building,elevation,y+rise*levels+(small?.14:.66)),bottom=Math.min(...heights)-1.2
    const mat=home?b.paint:brick?b.brick:b.stucco
    const ring=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()
    const shellStage=hooks&&{...base,ring,y,bottom,top,roof,tint}
    if(shellStage&&hooks.shell?.(shellStage))continue
    const drive=hooks?.interiorPassage?.(base)
    const tunnel=drive??courtArches.get(building),grouped=drive?[drive]:rows.get(building)
    // Yatsenko is the surveyed exception with two passage mouths. Pinned
    // footway tunnels keep the terraces; seams avoid both of their mouths.
    // Keep the established slab layout ahead of the multi-wing solver.
    const stepped=type==='apartments'&&levels>=5&&!profile&&!building.roof&&!building.party&&
      !tower&&!shopfronts.get(building)?.size&&!quarterColors.has(id)&&(!survey||id===164033357)&&
      ((p.length===4&&(!tunnel||!!grouped?.every(g=>g.paved)))||id===164033357)&&Math.max(...heights)-Math.min(...heights)>3.7
      ?terraces(ring,elevation,[...(openings??[]),...(grouped?.flatMap(g=>[g.front,g.back])??[])]):undefined
    // Only subdivide ordinary flat-roof housing. A split without
    // door and shop ownership would detach them from their approaches.
    const eligible=!stepped&&type==='apartments'&&levels>=5&&!profile&&!building.roof&&!building.party&&
      !tower&&!tunnel&&!grouped&&!hasRetailWall(id)&&!quarterColors.has(id)&&(!survey||id===117092395||id===117092414)&&
      p.length<=12&&Math.max(...heights)-Math.min(...heights)>3.7
    const retained=eligible&&!openings?.length?retainedDoors(ring,levels):openings
    const wings=eligible?fitWings(ring,elevation,retained??[],shopfronts.get(building)):undefined
    if(wings)openings=retained
    const cinemaYard=id===mayak.id&&p.length===8
    // The 1998 plan separates the two-storey hall from the five-storey
    // housing above the foyer. Use the short ring for the housing roof.
    const shellRing=cinemaYard?ring.filter(node=>node!==p[5]&&node!==p[6]):ring
    if(cinemaYard)mayakYardHall(b,p,y,bottom,elevation,lod,quarter16Entries.get(id)![2])
    const sideWings=sobornyi155Wings(building)
    const riverTiers=riverSteps(building),tiers=sideWings??riverTiers
    const shells:WingSection[]=tiers?.map(t=>({ring:t.ring,level:y}))??wings??stepped??[{ring:shellRing,level:y}]
    // Flat bitumen behind a parapet instead of a hipped residential roof.
    // Public buildings of the typical projects have the same flat roof.
    const flat=(parapet||!!civic&&(!building.roof||building.roof==='flat'))&&!home&&!boulevardRoofs.has(id)
    if(riverTiers){
      for(const {ring,floors,peak,pitch} of riverTiers){
        const eaves=y+rise*floors+.66,start=b.plain.positions.length/3
        if(!pitch){
          cap(b,ring,eaves,0x8e8982)
          const face=new Face(ring[0],ring[1],b)
          face.box(face.length*.56,eaves-.02,4.6,floors===16?2.42:1.38,-3.1,4.3,0xb4aa9a,true)
          continue
        }
        for(const [x,z] of ring)b.plain.vertex(x,eaves,z,tileRed,0,0)
        b.plain.vertex(peak[0],eaves+pitch,peak[1],tileRed,0,0)
        for(let i=0;i<ring.length;i++)b.plain.indices.push(start+i,start+(i+1)%ring.length,start+ring.length)
      }
    }else if(sideWings){
      for(const {ring,floors} of sideWings){
        const eaves=y+rise*floors+.66
        cap(b,ring,eaves,roof)
        if(floors===3&&hipRoof(b,ring,eaves,id,roof,lod,false)==='flat')fallback(id)
      }
    }else for(const shell of shells)cap(b,shell.ring,top+(shell.level-y),flat&&roofTint===undefined?pick(bitumen,id+61):roof)
    if(shellStage&&hooks.facade?.(shellStage))continue
    if(prospectBuilding(b,building,ring,bottom,top,elevation,lod))continue
    if(eduFacade(b,building,ring,bottom,top,elevation,lod))continue
    if(gymnasiumBuilding((a,end)=>new Face(a,end,b),building,ring,bottom,top,elevation,lod))continue
    if(type==='garage'&&metalBox(building)&&ring.length===4&&!building.roof&&id%5!==0){
      const sides=ring.map((a,i)=>new Face(a,ring[(i+1)%4],b))
      const side=sides[0].length>sides[1].length?0:1
      const f=sides[side],end=sides[side+1]
      if(end.length<5&&Math.abs(f.length-sides[side+2].length)<.18&&Math.abs(f.u*end.u+f.v*end.v)<.06)
        ridgedRoof(f,top,end.length,top+.34,0,roof,roof,.065)
    }
    const hipped=id===ryabaId||courtRoof!==undefined?hipRoof(b,ring,top,id,roof,lod,false)
      :boulevardRoofs.has(id)?hipRoof(b,ring,top,id,pick(boulevardTiles,id),lod)
        :!!building.oldTown&&hipRoof(b,ring,top,id,pick(ironRoofs,id),lod)
    const homeRoof=compact&&!flat&&domesticRoof(b,ring,top,id,lod,tint)
    if(hipped==='flat'||homeRoof==='flat')fallback(id)
    if(compact&&!openings?.length&&!shopfronts.has(building)){
      const door=compactDoor(ring,blocked)
      openings=door?[door]:[]
    }
    const raised=heritage&&raisedSection(b,building,top,rise,tint,lod,cap)
    if(!sideWings&&!hipped&&!flat&&!homeRoof&&!raised&&id!==430218954&&(home||building.roof||!small&&levels<5)){
      if(roofline(b,building,ring,top,id===198796571?0x893f37:roof)==='flat')fallback(id)
    }
    if(id===lyceum79)lyceum79Tower(b,p,top,lod)
    if(id===shevchenka24Id)towerStone(group,b,'belvedere',y,lod<2,parts=>shevchenka24Tower(parts,p,y,bottom,lod))
    if(id===alefFront.id){
      const edge=alefFront.edge
      schoolRailing(new Face(p[edge+1],p[edge],b),elevation,lod)
    }
    if(profile)landmark(id,b,p,y,top,lod)
    pintaPavilion(id,(a,end)=>new Face(a,end,b),elevation,lod)
    if(grouped)for(const path of grouped)rowLining(b,path,id,elevation,lod)
    const schoolNumber=schools.get(id)
    if(schoolNumber&&!(front&&civic?.kind==='school')&&!schoolStairs.has(id)&&!openings?.length){
      const door=schoolEntry(ring,blocked)
      if(door)openings=[door]
    }
    facadeWalls({storefront:hooks?.storefront,upperBay:hooks?.upperBay,covered:hooks?.covered,academy,b,block,blocked,wet,bottom,brick,building,cinemaYard,civic,compact,domesticBalconies,
      elevation,estimated,finish,flat,front,group,grouped,heights,heritage,home,id,
      levels,lod,market,mat,medvedeva,openings,p,plans,plates,profile,publicHall,ring,rise,
      roof,schoolBlock,schoolNumber,shade,shells,small,stall,steel,stepped,survey,tiers,tiled,
      tint,top,tower,tunnel,type,wings,y})
  }
  if(porches)porches.push(...b.plain.porches)
  if(group.userData.doors)settleSlabs(b,group.userData.doors)
  const maps=shade&&wallMaps(shade,cache)
  for(const batch of Object.values(b))batch.add(group,lod<2&&batch!==b.rain&&batch!==b.tags&&batch!==b.glass&&batch!==b.flag,maps)
  return group
}
