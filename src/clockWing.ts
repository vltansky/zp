import {shopMark} from './chains.ts'
import {wingRoof} from './sobornyiRoof.ts'
import {type ClockBank,balconyState} from './clockPlan.ts'
import type {Elevation} from './types.ts'
import type {Face} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import {Bond} from './bond.ts'
import {curve,flower,balcony as aprilBalcony} from './april.ts'
import {opening,condenser} from './fittings.ts'
import {pediment,storefront} from './facades.ts'
import {chainFront} from './chainFront.ts'
import {displayGlass} from './shopGlass.ts'
import {retailStyle} from './retail.ts'
import {roundPane} from './fanlight.ts'

type Lod=0|1|2
const limestone=0xd4b690,cap=0xe1c8a6,trim=0x9e7859,plaster=0xdfc19e
const plinth=0x615452,metal=0x403431,bronze=0x81624b

function masonry(f:Face,x:number,y:number,w:number,h:number,d:number,tone:number){
  const wall=f.batches.stucco,first=wall.positions.length/3
  f.panel(x,y,w,h,d,tone,wall,3.65,.89)
  ;(wall.bond??=new Bond()).ashlar(first,w,h)
}

function ledge(f:Face,x:number,y:number,w:number,d:number,lod:Lod){
  f.box(x,y-.18,w,.22,d,d+.06,trim,true)
  f.box(x,y+.039,w+.07,.114,d+.113,d+.18,limestone,true)
  if(lod===2)return
  f.box(x,y+.152,w+.12,.058,d+.132,d+.21,bronze,true)
  f.box(x,y-.31,w,.088,d-.07,d,cap,true)
  if(!lod&&d>.6){
    const n=Math.floor(w/.32)
    for(let i=0;i<n;i++)f.panel(x-w/2+(i+.5)*w/n,y-.25,.12,.084,d-.018,limestone)
  }
}

function capital(f:Face,x:number,y:number,w:number,lod:Lod){
  f.box(x,y-.56,w+.08,.59,.45,.51,trim,true)
  f.box(x,y-.09,w+.33,.174,.58,.634,cap,true)
  if(lod)return
  f.box(x,y-.673,w+.12,.111,.44,.47,bronze)
  f.box(x,y-.597,w+.061,.05,.462,.49,limestone)
  for(const s of [-1,1])curve(f,x+s*.252,y-.242,.115,.486,.083,cap,0,2*Math.PI)
  flower(f,x,y-.324,.497,.178,lod)
}

function pairedFront(f:Face,x:number,span:number,base:number,top:number,lod:Lod){
  ledge(f,x,top-7.38,span*2+.28,.85,lod)
  pediment(f,x,top-.2,2*span+.19,1.22,.31,plaster)
  curve(f,x,top+.34,.173,.36,.337,metal,0,Math.PI*2)
  curve(f,x,top+.34,.24,.392,.119,trim,0,Math.PI*2)
  if(!lod){
    f.box(x,top+.064,.73,.096,.416,.46,limestone)
    f.box(x+.79,top+.21,.56,.98,-1.54,.73,limestone,true)
    f.box(x+.79,top+1.18,.67,.095,-1.49,.84,trim,true)
  }
  for(const s of [-1,0,1]){
    const u=x+s*(span-.238),w=s?.67:.61
    const crown=top-7.79
    f.box(u,base,w,crown-base,.36,.395,limestone)
    if(!lod){
      masonry(f,u,base,w,crown-base,.364,limestone)
      for(const k of [-1,1])f.panel(u+k*(w/2-.038),base,.025,crown-base,.37,trim)
    }
    capital(f,u,crown,w,lod)
    f.box(u,base-.04,w+.19,.175,.46,.5,bronze,true)
    f.box(u,base+.13,w+.07,.084,.42,.47,cap,true)
  }
}

function transom(f:Face,x:number,y:number,w:number,h:number,idx:number,lod:Lod){
  const radius=Math.min(w*.5,h*.87)
  const spring=y+h-radius
  roundPane(f,x,y,radius,spring-y,.101,idx,lod===2?6:12,0x9ca6a1)
  curve(f,x,spring,radius+.047,.148,.103,metal)
  for(const side of [-1,1])f.panel(x+side*(radius+.045),y,.098,spring-y,.147,metal)
  if(lod===2)return
  curve(f,x,spring,radius+.148,.163,.103,limestone)
  f.box(x,y-.037,2*radius+.24,.078,.251,.314,trim)
  if(idx%3!==1)f.box(x,y,.053,h,.14,.052,metal)
  if(!lod){
    f.box(x,spring+radius-.015,.224,.306,.233,.24,cap,true)
    for(const side of [-1,1])f.box(x+side*(radius+.152),y,.08,spring-y,.16,.175,limestone)
  }
}

// On the 2022 frontage the strip spans two windows with a stone pier.
// Keep one shared interior at the surveyed centre and mask it with masonry.
function savings(f:Face,shop:Frontage,y:number,lod:Lod){
  const {chain,index}=retailStyle(shop.source,0)
  if(!chain)return
  const x=shop.center,w=7.11
  f.box(x,y-.85,w,3.94,.197,.21,plinth)
  displayGlass(f,x,y+.41,w-.35,2.22,index)
  f.box(x,y+2.54,w,.54,.372,.196,0x433a36)
  f.box(x,y+3.044,w+.09,.078,.477,.29,metal)
  f.box(x,y+2.509,w,.058,.405,.236,metal)
  chainFront(f,chain,x,y+2.564,3.66,.47,.372,!lod)
  for(const d of [-1,0,1]){
    const u=x+d*(w/2-.189),width=d?.46:.84
    f.box(u,y-.34,width,2.89,.326,.18,plinth)
    if(!lod)for(let k=0;k<6;k++){
      f.box(u,y+.015+.416*k,width+.022,.394,.353,.063,k%2?0x594c47:0x635650)
    }
  }
  for(const d of [-1,1]){
    const u=x+d*w*.26
    f.box(u,y+.351,2.82,.104,.391,.193,bronze)
    if(!lod){
      f.panel(u,y+2.164,2.65,.333,.28,0x393331)
      f.panel(u,y+2.153,2.65,.024,.288,0xf9d226)
      shopMark(f,'oschad',u,y+2.181,2.6,.284,.298)
      f.panel(u-d*.513,y+.684,.76,1.057,.282,0x14424d)
      f.panel(u-d*.513,y+1.669,.76,.066,.287,0x39aebc)
      for(let j=0;j<3;j++)f.panel(u-d*.513,y+1.4-j*.061,.52,.021,.289,0xdcd6c9)
    }
  }
}

function ground(f:Face,x:number,span:number,grade:number,head:number,pair:boolean,shops:Frontage[],seed:number,lod:Lod){
  const store=shops.find(s=>Math.abs(s.center-x)<s.width*.5+span*.5)
  const lintel=grade+3.09
  const left=x-span/2
  f.panel(x,grade-1.3,span,4.38,.047,plinth,f.batches.stucco,2.55,.91)
  f.box(x,lintel-.18,span,.17,.217,.236,metal,true)
  if(!lod){
    for(let j=0;j<7;j++)f.panel(x,lintel-.275-j*.437,span,.027,.061,0x342e2d)
    f.box(x,grade-.16,span,.44,.146,.167,0x4d4141)
    f.box(x,lintel-.222,span,.052,.246,.25,bronze)
  }
  if(head>lintel+1.26){
    const height=Math.min(3.03,head-lintel-.18)
    if(!pair)transom(f,x,lintel,span*.678,height,seed,lod)
    else{
      f.pane(x,lintel,span*.56,height,.089,seed%12,0x9e998f)
      f.box(x,lintel+height,span*.59,.115,.172,.18,trim)
      if(!lod)f.panel(x,lintel,span*.56,height,.097,0x302d29,f.batches.rain,2,.56)
    }
  }
  // Leave the surveyed shop where the map placed it. Fill only a whole
  // unclaimed bay, without assigning any additional businesses.
  if(!store){
    const w=span*.67
    f.pane(x,grade+.55,w,2.22,.13,(seed+5)%12,0xa69a88)
    f.box(x,grade+.477,w+.19,.092,.249,.274,metal)
    if(!lod)for(const s of [-1,1])f.box(x+s*(w/2+.03),grade+.49,.088,2.364,.179,.156,metal)
  }
  if(pair&&!shops.some(s=>Math.abs(s.center-left)<s.width/2+.56)){
    f.box(left+.18,grade-.9,.794,3.85,.285,.32,plinth,true)
    if(!lod)for(let i=0;i<7;i++)f.box(left+.18,grade+.33+i*.418,.813,.023,.294,.079,metal)
  }
}

// The street falls almost eight metres from the tower to the eastern end.
// Hold the upper window rows to the cornices, and take each shop down to
// its local pavement. The short returns stop at the existing clock arcade.
export function clockWing(f:Face,plan:ClockBank,top:number,grade:Elevation,shops:Frontage[],lod:Lod){
  const {count,pairs,turn}=plan
  const span=f.length/count
  const bank=shops.find(s=>'node' in s.source&&s.source.node===13472915785&&retailStyle(s.source,0).chain?.id==='oschad')
  const openings=bank?shops.map(s=>s===bank?{...s,width:7.11}:s):shops
  const street=(x:number)=>grade(f.x+x*f.u,f.z+x*f.v)
  const low=Math.min(street(0),street(f.length))-1.6
  masonry(f,f.length/2,low,f.length,top-low,.029,plaster)
  if(!turn&&f.length>36)wingRoof(f,top,lod,'clock')
  for(const [y,d] of [[top-.22,.335],[top-7.38,.362]])ledge(f,f.length/2,y,f.length,d,lod)
  for(let i=0;i<count;i++){
    const x=(i+.5)*span,y=street(x),idx=314+i*43
    const projecting=pairs.includes(i)||pairs.includes(i-1)
    const head=top-14.59
    if(!turn)ground(f,x,span,y,head,projecting,openings,idx,lod)
    else{
      f.panel(x,y-1.04,span,1.96,.044,plinth,f.batches.stucco)
      opening(f,x,y+1.047,1.47,2.17,idx,!lod)
    }
    const highBase=turn?y+.88:y+3.08
    if(pairs.includes(i))pairedFront(f,x+span/2,span,highBase,top,lod)
    for(let j=0;j<4;j++){
      const level=top-15+j*3.54,seed=idx+j*7
      const state=balconyState(plan,i,j)
      const balcony=state!==undefined?state!=='window':projecting?(j===3||(j===2&&i%3===1)):j===1&&i%5===0
      const sill=level+(balcony?.331:.84)
      if(sill<y+3.27)continue
      opening(f,x,sill,projecting?1.59:1.42,balcony?2.51:1.95,seed,!lod)
      if(balcony){
        const glass=state!==undefined?state==='glass':seed%7<2
        const width=glass&&state?2.48:1.94
        aprilBalcony(f,x,sill-.03,width,glass,lod)
        if(glass&&state&&lod!==2){
          f.panel(x,sill,width,.84,1.031,0xc4c4ba)
          for(const s of [-1.5,-.5,.5,1.5])f.box(x+s*(width-.07)/3,sill+.86,.058,1.88,1.069,.069,0xe4e1d9)
        }
      }
      else if(!lod&&seed%6===0)condenser(f,x-1.176,sill+.39,true)
    }
    if(!turn&&head-y>8.07)opening(f,x,head-1.94,1.51,1.54,idx+1,!lod)
  }
  for(const shop of shops){
    if(shop===bank)savings(f,shop,street(shop.center),lod)
    else storefront(f,shop,street(shop.center),92417267,4,lod===0)
  }
}
