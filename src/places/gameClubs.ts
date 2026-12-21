import {blockFacade} from './stalevarivBlocks.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {clubBuildings,gameClubs} from '../gameClubs.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

const steel=0x222a35,stone=0x928c85,edge=0xd0cbc2

// A shallow shop surround covers the original ground-floor window bay.
// Heights follow the same pavement sample as the walkable steps.
const facade:NonNullable<BuildingHooks['facade']>=context=>{
  blockFacade(context)
  const {b,building,elevation,lod}=context
  for(const {host,stair,name,color,accent} of gameClubs){
    if(host!==building.id)continue
    const {width,landing,count,center,edge:i,cheek=0}=stair
    const f=new Face(building.p[(i+1)%building.p.length],building.p[i],b),x=f.length*center
    const px=f.x+x*f.u,pz=f.z+x*f.v
    const y=floorAboveStairToe(px,pz,f.u,f.v,elevation,stair)
    const base=Math.min(elevation(px,pz),y-count*riser)-.32
    for(let j=count;j>=0;j--){
      const d=landing+j*tread,top=y-j*riser
      // At the toe the existing ground is the last tread.
      if(j<count){
        f.box(x,base,width,top-base,d,d+.02,stone)
        if(lod<2)f.box(x,top-.045,width,.045,d+.012,.085,edge)
      }
      for(const side of [-1,1]){
        const at=x+side*(width+cheek)/2
        f.box(at,base,cheek,top-base+.23,d,d+.02,0x626574)
        if(lod<2)f.box(at,top+.23,cheek+.02,.05,d+.01,d+.01,edge)
      }
    }
    f.box(x,base,3.54,y+2.48-base,.19,.22,steel)
    f.box(x,y,1.58,2.3,.25,.08,0xcad0d3)
    f.panel(x,y+.03,1.46,2.21,.26,steel)
    for(const side of [-1,1]){
      const at=x+side*1.26
      f.box(at,y,.86,2.32,.24,.065,color)
      f.pane(at,y+.49,.68,1.67,.255,3,0x8098b7)
      f.box(at,y+.41,.75,.08,.32,.08,steel)
      f.box(x+side*1.68,y,.065,2.37,.28,.09,edge)
    }
    f.pane(x,y+.39,1.27,1.72,.274,2,0x71879d)
    f.box(x,y+.32,1.34,.075,.29,.035,0x929dab)
    f.box(x,y+2.34,3.84,.135,1.32,1.37,steel)
    f.box(x,y+2.475,3.78,.84,1.29,.18,color,true)
    f.text(name,x,y+2.63,name.length>3?.57:.61,1.31,0xfffaff,true)
    for(const h of [2.51,3.245])f.lightStrip(x,y+h,3.7,.026,1.31,accent)
    if(lod===2)continue

    // Projecting canopy, lit door strip and a pair of tubular pulls.
    f.lightStrip(x,y+2.365,3.78,.032,1.33,accent)
    f.text('ІГРОТЕКА',x,y+1.52,.18,.29,0xffffff)
    for(const side of [-1,1]){
      f.box(x+side*.31,y+1.03,.34,.052,.30,.045,accent)
      for(const h of [.84,1.28])f.box(x+side*.08,y+h,.04,.04,.39,.12,edge)
      f.box(x+side*.08,y+.79,.038,.58,.413,.046,0xece6d9,true)
      f.box(x+side*1.81,y+2.48,.05,.81,1.30,.22,steel,true)
      // Pixel stars on the long sign, opposing arcade chevrons on the short ones.
      const at=x+side*1.56
      if(name.length>3){
        for(const [w,h] of [[.32,.05],[.16,.16],[.05,.4]])
          f.lightStrip(at,y+2.89-h/2,w,h,1.318,accent)
      }else{
        for(let j=-3;j<=3;j++)for(const offset of [0,.32])
          f.lightStrip(at-side*(.68-offset-Math.abs(j)*.065),y+2.85+j*.066,.16,.068,1.318,accent)
      }
    }
  }
  return false
}

export const place:Place={name:'game-clubs',buildings:clubBuildings.map(id=>[id,{facade}] as const)}
