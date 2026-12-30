import {cafeRail,fiestaParasol,terraceRoof} from './terraceFurniture.ts'
import {cafeFor} from './cafes.ts'
import {avenueAdvertising} from './avenueAdvertising.ts'
import {tavernTable} from './tavernFurniture.ts'
import {tableSurface,herbPot} from './cafeFurniture.ts'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {pair,tableTop,coasterTop,type TablePlan} from './cafeTable.ts'
import {nearStem} from './stemClearance.ts'
import {vergeCrowns} from './vergeCrowns.ts'
import {roadsideSpecies} from './streetSpecies.ts'
import {treeForm} from './treeSurvey.ts'
import {avenueLayout} from './avenueLayout.ts'
import {dumkaVenue} from './dumkaTerraces.ts'
import {drinkFor} from './cafeSeats.ts'
import {menu,poster} from './avenuePosters.ts'
import * as T from 'three'
import {detailFrame,round,dome} from './detailPlay.ts'
import {key,type World,type Cell} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Elevation,Point,Seat} from './types.ts'

const steel=0x27373d,oak=0xb17443,cream=0xffebc2
const up=new T.Vector3(0,1,0),depth=new T.Vector3(0,0,1)

// A bent plywood back cups the shoulders. Share the curved mesh and leave
// the cushion and collision radius identical at every streaming distance.
const backrest=new RoundedBoxGeometry(1,1,1,2,.13)
const vertices=backrest.attributes.position
for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),y=vertices.getY(i)
  vertices.setZ(i,vertices.getZ(i)+.53*y-2.6*x*x)
}
backrest.computeVertexNormals()
const coaster=new T.CylinderGeometry(.5,.5,1,24)
const rounded=new RoundedBoxGeometry(1,1,1,1,.12)

function terrace(batch:Batch,blocks:Blocker[],plan:TablePlan,p:Point,angle:number,height:Elevation,lod:number,seed:number,beer:boolean,wicker:boolean){
  const frame=detailFrame(batch,p,angle,height),{block,shadow,ground}=frame
  const tavern=plan.style==='tavern'
  const wood=tavern?0x794222:seed%2?oak:0x995735
  const c=Math.cos(angle),s=Math.sin(angle)
  const solid=(u:number,v:number,r:number)=>blocks.push([p[0]+c*u-s*v,p[1]+s*u+c*v,r])
  for(const u of plan.supports){
    solid(u,0,tavern?.59:.41)
    if(tavern)continue
    block([u,.39,0],.078,.76,.078,steel,0,round)
    if(lod<2)block([u,.045,0],.41,.093,.41,steel,0,round)
  }
  if(wicker)block([0,tableTop-.032,0],.83,.064,1.04,0xe4cfaa)
  else tableSurface(batch,p,height(...p),angle,plan,wood)
  if(tavern)tavernTable(batch,p,height(...p),angle,frame,lod)
  let chair=0
  for(const {u,v,y,yaw,napkin:[a,b],cup:[cu,cv]} of plan.chairs){
    batch.plank=++chair
    solid(u,v,.32)
    const h=ground(u,v),dx=Math.cos(yaw),dz=Math.sin(yaw)
    const at=(side:number,up:number,back:number):[number,number,number]=>
      [u+dx*side-dz*back,h+up,v+dz*side+dx*back]
    if(!tavern){
      block(at(0,y-.035,0),.45,.07,.44,wicker?0xefe0bb:wood,-yaw,rounded)
      block(at(0,.716,.214),.46,.28,.055,wicker?0x755331:wood,-yaw,backrest)
      if(wicker)for(const side of [-1,1]){
        block(at(.223*side,.642,.034),.04,.057,.4,0x8b6442,-yaw,rounded)
        block(at(.223*side,.55,-.15),.033,.19,.033,0x745334,-yaw,round)
        if(!lod)for(let i=0;i<3;i++)block(at(.223*side,.51+i*.04,.02),.026,.025,.34,0x745334,-yaw)
      }
      if(!lod){
        block(at(0,.398,0),.406,.04,.396,steel,-yaw,rounded)
        for(const side of [-.17,.17]){
          block(at(side,.743,.213),.017,.017,.012,0xd0ae72,0,dome)
          block(at(side,.017,.19),.042,.034,.042,0x18191b,0,round)
          block(at(side,.017,-.17),.042,.034,.042,0x18191b,0,round)
        }
      }
      for(const side of [-.17,.17]){
        block(at(side,.408,.171),.036,.816,.036,steel,0,round)
        block(at(side,.22,-.17),.036,.44,.036,steel,0,round)
      }
    }
    if(!lod){
      // Each player supplies the only drink at their place. Keep a vacant
      // coaster, folded cotton and a fork in the static street batch.
      const place=(x:number,z:number,h:number,w:number,t:number,d:number,col:number)=>
        block([a+dx*x-dz*z,tableTop+h,b+dz*x+dx*z],w,t,d,col,-yaw)
      block([cu,tableTop+.0006,cv],.127,.0012,.127,beer?0x513528:cream,0,coaster)
      block([cu,coasterTop-.0005,cv],.114,.001,.114,beer?0xc49560:0xebe5d9,0,coaster)
      place(0,0,.002,.109,.004,.186,0xe3d8ba)
      for(const z of [.066,.075])place(0,z,.0044,.109,.0008,.004,beer?0x994b32:0x465a67)
      place(0,.019,.006,.014,.004,.133,0xb8baba)
      place(0,-.046,.007,.026,.004,.013,0xd6d6ce)
      for(let i=-1.5;i<=1.5;i++)place(i*.007,-.067,.007,.003,.003,.03,0xd6d6ce)
    }
  }
  if(lod<2){
    shadow(0,0,2.76,plan===pair?1.54:2.45)
    if(!tavern)herbPot(batch,p,height(...p),seed,lod)
  }
}

export function avenueStreet(world:World,cell:Cell,batch:Batch,blocks:Blocker[],lod:number,
  tree:(x:number,z:number,h:number,species:number,clearance:number,width:number)=>void,
  bench?:(x:number,z:number,a:number,seat:Seat)=>void){
  for(const [x,z,h,d,source] of vergeCrowns.get(key(cell.i,cell.j))??[]){
    // The packed city includes surveyed houses absent from the original verge map.
    if(world.wall(x,z,h*.014,undefined,false,undefined,false))continue
    // Trimmed median trees keep a shallow, broad crown over a clear stem.
    const trimmed=source===2
    const seed=Math.round(x*917+z*311)
    const species=trimmed?0:roadsideSpecies(cell.edges,x,z,h,seed)??treeForm('unknown',seed,'street',h,d)
    // The August 2016 panoramas show the leaves starting a little above heads,
    // about a fifth of the way up, not on bare poles.
    tree(x,z,h,species,trimmed?2.05:Math.min(2,h*.23),d)
    if(source===3&&!lod){
      // The 218 frontage has paving right up to the trees. Keep the
      // grate flush so it doesn't introduce a barrier across the walk.
      const {block,ground}=detailFrame(batch,[x,z],.679,world.height)
      for(const side of [-1,1]){
        block([side*.54,ground(side*.54,0)+.028,0],.08,.06,1.16,0x827e76)
        block([0,ground(0,side*.54)+.028,side*.54],1,.06,.08,0x827e76)
        for(let i=-4;i<=4;i++){
          const u=i*.11,v=side*(Math.abs(i)<2?.36:.25)
          block([u,ground(u,v)+.035,v],.065,.045,Math.abs(i)<2?.28:.5,0x383835)
        }
      }
    }
  }
  for(const item of avenueLayout(world).get(key(cell.i,cell.j))??[]){
    const {p,angle,kind,seed,outdoor,venue}=item
    const [x,z]=p
    if(kind==='advert'){
      avenueAdvertising(batch,blocks,item.ad,p,angle,world.ground,lod)
    }else if(kind==='bench'){
      bench?.(x,z,-angle,{backrest:true,seats:4,material:'wood'})
    }else if(kind==='citylight'){
      const {block,shadow}=detailFrame(batch,p,angle,world.ground)
      block([0,.32,0],.23,.66,.15,0x93958d)
      block([0,1.49,0],1.28,1.9,.17,steel)
      for(const u of [-.45,0,.45])blocks.push([x+u*Math.cos(angle),z+u*Math.sin(angle),.22])
      if(lod<2){
        block([0,.052,0],.57,.13,.43,0x979589)
        shadow(0,0,1,.65)
      }
      for(const side of [-1,1]){
        // 114 looks uphill at the SE-facing prints. Retain the reverse.
        const print=side<0&&seed!==222?(seed===170?'sep:rose':'sep:independence'):
          (seed===170)===(side===1)?'red-ad':'yellow-ad'
        poster(batch,print,x-side*.087*Math.sin(angle),world.ground(x,z)+1.49,z+side*.087*Math.cos(angle),
          side>0?angle:angle+Math.PI,1.14,1.76)
      }
    }else if(kind==='ukrtelecom'){
      // The office roof is level above a rising pavement. Fit this print
      // under the parapet at the uphill end, clear of the first-floor fascia.
      const y=world.height(x,z)+8.58
      batch.block(x,y,z,7.17,9.34,.092,steel,-angle)
      poster(batch,kind,x-.066*Math.sin(angle),y,z+.066*Math.cos(angle),angle,7,9.2)
      if(!lod)for(const side of [-1,1])batch.block(x,y+4.68*side,z,7.42,.085,.17,cream,-angle)
    }else if(kind==='board'){
      // Small kerbside props are drawn on the nearest detail level only.
      blocks.push([x,z,.33])
      if(lod)continue
      const c=Math.cos(angle),s=Math.sin(angle),y=world.height(x,z),start=blocks.length-1
      batch.beginProp?.('board',x,y,z)
      for(const side of [-1,1]){
        const u=side*.17,roll=side*.35
        batch.lean(x+c*u,y+.47,z+s*u,.035,.98,.56,0x3a2a20,-angle,roll)
        // Collision-only sweeps run without a DOM and never paint the chalk.
        if(typeof document==='undefined')continue
        const q=new T.Quaternion().setFromAxisAngle(up,-angle).multiply(new T.Quaternion().setFromAxisAngle(depth,roll))
          .multiply(new T.Quaternion().setFromAxisAngle(up,side*Math.PI/2))
        const o=u+side*.02
        menu(batch,x+c*o,y+.5,z+s*o,q,.46,.8)
      }
      batch.endProp?.(blocks,start)
    }else if(kind==='planter'){
      blocks.push([x,z,.5])
      if(lod===2)continue
      const {block,shadow}=detailFrame(batch,p,angle,world.height)
      block([0,.21,0],.92,.42,.42,0x8a8276)
      block([0,.43,0],.84,.03,.34,0x3c2f24)
      if(!lod){
        shadow(0,0,1.3,.8)
        for(let i=-1;i<2;i++)block([i*.27,.52,(i%2)*.04],.36,.3+(i===0?.12:0),.32,i?0x4d6b2c:0x3c5a25,0,dome)
      }
    }else if(kind==='terrace-rail'){
      if(item.rail)cafeRail(batch,blocks,p,angle,world.height,lod,item.rail)
      else blocks.push([x,z,.28])
    }else if(kind==='table'){
      const id=outdoor?cafeFor({node:outdoor})?.id:undefined
      const start=blocks.length
      batch.beginProp?.('table',x,world.height(x,z),z)
      terrace(batch,blocks,item.plan,p,angle,world.height,lod,seed,drinkFor(world,outdoor)==='beer',id==='shelest')
      batch.plank=0
      const fixed=id==='tyrlo'||id==='korova'||id==='ryno'||id==='teplo'||id==='dobra-kava'||id==='vulkan'||id==='loft'||id==='shelest'
      if(!fixed&&outdoor&&outdoor!==dumkaVenue){
        const {block}=detailFrame(batch,p,angle,world.height)
        const tone=seed%2?0x265449:0x965131
        // Hang the name from both sides of the canopy. Collision-only
        // sweeps run without a DOM and never allocate text textures.
        if(!lod&&venue&&typeof document!=='undefined')for(const side of [-1,1]){
          const a=angle+(side<0?Math.PI:0)
          poster(batch,`cafe:${venue}`,x-Math.sin(a)*.89,world.height(x,z)+2.17,z+Math.cos(a)*.89,a,1.43,.31)
        }
        if(id==='fiesta')fiestaParasol(batch,p,angle,world.height)
        else{
          block([0,1.61,0],.046,2.09,.046,steel)
          block([0,2.36,0],2.25,.13,2.25,tone,0,round)
          block([0,2.48,0],1.65,.13,1.65,cream,0,round)
          block([0,2.59,0],1.03,.11,1.03,tone,0,round)
          block([0,2.69,0],.38,.12,.38,cream,0,round)
        }
      }
      batch.plank=undefined
      batch.endProp?.(blocks,start)
      // A shared canopy stays on its posts when one table tips over.
      if(id==='loft'||id==='shelest')terraceRoof(batch,p,angle,world.height,id==='shelest')
    }else if(lod<2){
      const optics=kind==='optics'
      const y=world.height(x,z)+(optics?1.93:1.34)
      poster(batch,kind,x,y,z,angle,optics?4.86:1.2,optics?.98:1.77)
      if(optics)for(const u of [-1.21,0,1.21]){
        batch.block(x+Math.cos(angle)*u-Math.sin(angle)*.02,y,z+Math.sin(angle)*u+Math.cos(angle)*.02,.039,1.04,.03,cream,-angle)
      }
    }
  }
}
