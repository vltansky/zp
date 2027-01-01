import type {FuelCanopy} from './fuelForecourtPlan.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const dark=0x323937
const liveries={blue:{body:0xd8dad7,stripe:0x264579,sign:0x264579},green:{body:0xe1e3db,stripe:0x639432,sign:0x639432},grey:{body:0xc9cccc,stripe:0xb23a37,sign:0x20376e}}

export function drawFuelForecourt(batch:Batch,roof:FuelCanopy,height:Elevation,lod:number){
  const {p:[x,z],angle,width,depth}=roof
  const {body:cream,stripe:green,sign}=liveries[roof.livery??'green']
  const c=Math.cos(angle),s=Math.sin(angle)
  const px=(u:number,v:number)=>x+c*u-s*v
  const pz=(u:number,v:number)=>z+s*u+c*v
  const head=Math.max(height(x,z),height(px(width,0),pz(width,0)),height(px(0,depth),pz(0,depth)),
    height(px(width,depth),pz(width,depth)))+(roof.livery?5:4.55)
  const roofBox=(u:number,v:number,y:number,sx:number,sy:number,sz:number,color:number)=>
    batch.block(px(u,v),y,pz(u,v),sx,sy,sz,color,-angle)

  roofBox(width/2,depth/2,head+.24,width,.48,depth,cream)
  for(const v of [.04,depth-.04])roofBox(width/2,v,head+.26,width-.45,.30,.09,green)
  for(const u of [.04,width-.04])roofBox(u,depth/2,head+.26,.09,.30,depth-.45,green)
  if(lod<2)batch.shadow(px(width/2,depth/2),height(px(width/2,depth/2),pz(width/2,depth/2)),
    pz(width/2,depth/2),width*1.06,depth*1.13,-angle)

  for(const {kind,p:[a,b],width:baseWidth,depth:baseDepth} of roof.fixtures){
    const floor=height(a,b)
    const box=(u:number,y:number,sx:number,sy:number,sz:number,color:number)=>
      batch.block(a+u*c,floor+y,b+u*s,sx,sy,sz,color,-angle)
    if(kind==='pylon'){
      box(0,2.1,.54,4.20,1.18,cream)
      box(0,3.28,.62,1.78,1.25,sign)
      box(.31,2.22,.04,2.25,1.05,dark)
      if(lod===0)for(const y of [1.5,1.94,2.39,2.83])box(.34,y,.025,.055,.72,cream)
      continue
    }
    box(0,.09,baseWidth,.18,baseDepth,0xb3b4a7)
    box(-.68,(head-floor)/2,.45,head-floor,.48,cream)
    box(.4,.88,.91,1.60,.58,cream)
    box(.4,1.54,.92,.34,.62,green)
    if(lod===0){
      for(const v of [-.30,.30])batch.block(a+.42*c-v*s,floor+1.12,b+.42*s+v*c,.55,.28,.04,dark,-angle)
      box(.89,.77,.04,.85,.20,dark)
      box(.94,.39,.12,.07,.20,dark)
    }
  }
}
