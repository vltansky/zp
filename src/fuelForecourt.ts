import type {FuelCanopy} from './fuelForecourtPlan.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const dark=0x323937
const liveries={
  red:{body:0xedefeb,stripe:0xb62e28,sign:0xe4e5df},
  ukrnafta:{body:0xe1e1de,stripe:0x204582,sign:0xf2c845},
  amber:{body:0xe5e3da,stripe:0xe5a129,sign:0xf0b42a},
  plain:{body:0xb9bfbc,stripe:0x879390,sign:0x399345},
  wog:{body:0xeeeeea,stripe:0x16803f,sign:0xf9d538},
  zog:{body:0xe0e0d9,stripe:0x328b41,sign:0x268148},
  blue:{body:0xd8dad7,stripe:0x264579,sign:0x264579},green:{body:0xe1e3db,stripe:0x639432,sign:0x639432},grey:{body:0xc9cccc,stripe:0xb23a37,sign:0x20376e}}

export function drawFuelForecourt(batch:Batch,roof:FuelCanopy,height:Elevation,lod:number){
  const {p:[x,z],angle,width,depth}=roof
  const {body:cream,stripe:green,sign}=liveries[roof.livery??'green']
  const low=roof.livery==='amber'||roof.livery==='plain'
  const wog=roof.livery==='wog',zog=roof.livery==='zog',red=roof.livery==='red'
  const c=Math.cos(angle),s=Math.sin(angle)
  const px=(u:number,v:number)=>x+c*u-s*v
  const pz=(u:number,v:number)=>z+s*u+c*v
  const clearance=roof.clearance??(wog?4.42:zog?4.22:low?4.16:roof.livery?5:4.55)
  const head=roof.integrated?height(x,z)+clearance:Math.max(height(x,z),height(px(width,0),pz(width,0)),height(px(0,depth),pz(0,depth)),
    height(px(width,depth),pz(width,depth)))+clearance
  const roofBox=(u:number,v:number,y:number,sx:number,sy:number,sz:number,color:number)=>
    batch.block(px(u,v),y,pz(u,v),sx,sy,sz,color,-angle)

  const blue=roof.livery==='ukrnafta'
  if(roof.integrated){
    // The shop draws the irregular fascia and price board.
    if(lod<2)batch.shadow(px(width/2,-depth/2),height(px(width/2,-depth/2),pz(width/2,-depth/2)),
      pz(width/2,-depth/2),width,depth,-angle)
  }else if(blue||low||red){
    roofBox(width/2,depth/2,head+.12,width,.24,depth,cream)
    roofBox(width/2,depth/2,head+.56,width+.05,.65,depth+.05,green)
    if(lod<2)roofBox(width/2,depth/2,head+.91,width+.1,.07,depth+.1,cream)
  }else if(wog||zog){
    roofBox(width/2,depth/2,head+.08,width,.16,depth,cream)
    roofBox(width/2,depth/2,head+.55,width,.8,depth,green)
    roofBox(width/2,depth/2,head+.2,width+.05,.07,depth+.05,wog?sign:cream)
    if(lod<2){
      // Three letters on the street face, dotted stripe on Reliefna.
      const mid=wog?width*.31:width*.42,v=wog?depth+.06:-.06
      if(zog){
        roofBox(mid,-.04,head+.49,2.7,1.12,.08,cream)
        if(!lod)for(let i=.4;i<width;i+=.48)if(Math.abs(i-mid)>1.5)roofBox(i,-.02,head+.58,.14,.14,.05,cream)
      }
      const stroke=(offset:number,path:number[])=>{
        const u=(i:number)=>mid+(wog?1:-1)*(offset+path[i])
        for(let i=2;i<path.length;i+=2)batch.rod(
          px(u(i-2),v),head+path[i-1],pz(u(i-2),v),px(u(i),v),head+path[i+1],pz(u(i),v),.11,sign)
      }
      stroke(-.78,wog?[-.35,.84,-.18,.32,0,.65,.18,.32,.35,.84]:[-.26,.84,.26,.84,-.26,.32,.26,.32])
      stroke(0,[-.26,.32,-.26,.84,.26,.84,.26,.32,-.26,.32])
      stroke(.75,[.26,.84,-.26,.84,-.26,.32,.26,.32,.26,.57,0,.57])
    }
  }else{
    roofBox(width/2,depth/2,head+.24,width,.48,depth,cream)
    for(const v of [.04,depth-.04])roofBox(width/2,v,head+.26,width-.45,.30,.09,green)
    for(const u of [.04,width-.04])roofBox(u,depth/2,head+.26,.09,.30,depth-.45,green)
  }
  if(roof.link?.rise){
    const {length,start,depth:d,rise}=roof.link
    const n=lod===2?4:10
    const arch=(t:number)=>head+.2-1.35*t+rise*4*t*(1-t)
    for(let i=0;i<n;i++){
      const a=arch(i/n),b=arch((i+1)/n),u=-length*(i+.5)/n
      batch.lean(px(u,start+d/2),(a+b)/2,pz(u,start+d/2),Math.hypot(length/n,b-a)+.045,.35,d,cream,-angle,Math.atan2(a-b,length/n))
    }
  }else if(roof.link){
    const {length,start,depth:d}=roof.link
    roofBox(-length/2,start+d/2,head-.61,length,.2,d,cream)
    roofBox(-length/2,start+d/2,head-.26,length,.55,d,red?cream:green)
  }
  if(lod<2&&!roof.integrated)batch.shadow(px(width/2,depth/2),height(px(width/2,depth/2),pz(width/2,depth/2)),
    pz(width/2,depth/2),width*1.06,depth*1.13,-angle)

  for(const {kind,p:[a,b],width:baseWidth,depth:baseDepth} of roof.fixtures){
    const floor=height(a,b)
    const box=(u:number,y:number,sx:number,sy:number,sz:number,color:number)=>
      batch.block(a+u*c,floor+y,b+u*s,sx,sy,sz,color,-angle)
    if(kind==='pylon'&&roof.integrated)continue
    if(kind==='pylon'&&wog){
      box(0,3.05,.61,6.1,1.67,green)
      box(0,5.46,.62,1.25,1.69,cream)
      box(0,5.46,.66,.94,1.03,sign)
      for(const side of [-1,1]){
        box(.31*side,3,.026,3.06,1.35,dark)
        if(!lod)for(let j=0;j<5;j++)box(.33*side,1.83+j*.57,.02,.08,1.37,green)
      }
      continue
    }
    if(kind==='pylon'){
      box(0,2.1,.54,4.20,1.18,cream)
      box(0,3.28,.62,1.78,1.25,sign)
      box(.31,2.22,.04,2.25,1.05,dark)
      if(lod===0)for(const y of [1.5,1.94,2.39,2.83])box(.34,y,.025,.055,.72,cream)
      continue
    }
    box(0,.09,baseWidth,.18,baseDepth,0xb3b4a7)
    box(-.68,(head-floor)/2,low?.72:.45,head-floor,low?.78:.48,roof.integrated?green:cream)
    if(blue){
      box(-.68,head-floor-.75,.84,1.5,.65,green)
      box(-.68,head-floor-1.46,.85,.09,.66,sign)
      box(-.68,.68,.47,1.36,.51,green)
    }
    if(zog||wog||red){
      box(-.68,1.3,.51,2.6,.54,green)
      if(zog)box(-.68,head-floor-.78,.51,1.56,.54,0xc69132)
    }
    box(.4,.88,.91,1.60,.58,wog||zog?green:cream)
    if((wog||zog)&&lod<2){
      box(.4,.79,.93,.07,.62,cream)
      box(.4,1.4,.93,.055,.62,cream)
      box(.4,1.71,.98,.085,.69,dark)
      if(!lod){
        box(-.03,.84,.045,1.16,.65,dark)
        box(.86,.84,.045,1.16,.65,dark)
        box(.4,.28,.88,.06,.65,dark)
      }
    }
    box(.4,1.54,.92,.34,.62,green)
    if(lod===0){
      for(const v of [-.30,.30])batch.block(a+.42*c-v*s,floor+1.12,b+.42*s+v*c,.55,.28,.04,dark,-angle)
      box(.89,.77,.04,.85,.20,dark)
      box(.94,.39,.12,.07,.20,dark)
    }
  }
}
