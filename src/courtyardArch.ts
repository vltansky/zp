import type {Face,Vertex} from './masonry.ts'
import {archBase,steelCeiling,type CourtArch} from './courtyardArchPlan.ts'
import type {Elevation,Point} from './types.ts'
import {strip,opening} from './fittings.ts'
import {curve} from './april.ts'
import {fixture} from './porchLights.ts'

export interface Mouth {
  x:number;half:number;ceiling:number;front:boolean;grand:boolean
  spans:[number,number][]
}
type Lod=0|1|2
const shadow=0x65534a,ivory=0xf2ddbe,bronze=0x453932

export function mouth(plan:CourtArch|undefined,a:Point,f:Face,grade:Elevation):Mouth|undefined{
  if(!plan||a!==plan.front&&a!==plan.back)return
  const {u,v,length,half,grand}=plan,front=a===plan.front
  const x=(plan.x-a[0])*f.u+(plan.z-a[1])*f.v+(front?0:length*(v*f.u-u*f.v))
  const y=archBase(plan,grade)
  const ceiling=y+(plan.style==='university'?3.2+half:plan.style==='cafe'?6.2:grand&&front?steelCeiling:4.46)
  return {x,half,front,grand,ceiling,spans:[[(x-half)/2,x-half],[(f.length+x+half)/2,f.length-x-half]]}
}

// A horizontal coffer grid is visible from the road and from underneath.
// Bottom faces face the traveller. The roof itself is still owned by the building.
function soffit(f:Face,x:number,y:number,r:number,d:number,length:number,lod:Lod){
  f.box(x,y,r*2+.03,.11,-d,length,0x927563,true)
  if(lod===2)return
  const n=Math.ceil(length/1.36)
  for(let i=0;i<=n;i++)f.box(x,y-.106,r*2,.12,-d-i*(length-.14)/n,.14,0xb99a7d,true)
  for(let i=-2;i<=2;i++)f.box(x+i*r*.4,y-.098,.115,.12,-d,length,0xb89c85,true)
  if(lod===0)for(const t of [.25,.75]){
    const depth=-d-length*t
    f.box(x,y-.19,.67,.092,depth,.35,bronze,true)
    f.lightStrip(x,y-.18,.55,.065,depth+.004,0xffda94)
    f.batches.plain.porches.push(fixture(f,x,y-.22,depth,'hood','passage'))
  }
}

function tallPortal(f:Face,m:Mouth,top:number,lod:Lod){
  const {x,half:r,ceiling:y}=m,base=y-steelCeiling
  f.box(x,y,r*2,top-y,.018,.056,0xa57d63)
  const sill=y+.79
  opening(f,x,sill,1.65,1.92,7,!lod)
  f.box(x,sill-.09,1.9,.12,.32,.35,ivory)
  if(lod<2){
    for(const side of [-1,1]){
      const axis=x+side*1.58
      for(let j=0;j<7;j++){
        const t=j/6
        const u=axis+side*(t-.5)*.63
        curve(f,u,sill+1.57-t*1.12,.17+.12*t,.146+.012*t,.081,0x886046,0,2*Math.PI)
        strip(f,axis-side*.51,sill+1.8,u,sill+.31-t*.16,.14,.065,0xb58d6e)
      }
      curve(f,axis-side*.31,sill+1.7,.24,.18,.079,ivory,0,2*Math.PI)
    }
  }
  f.box(x,y,r*2,.5,.17,.31,0xdbac8a,true)
  f.box(x,y+.46,r*2+.1,.095,.24,.36,ivory)
  if(lod===2)return
  if(!lod){
    for(const side of [-1,1]){
      const u=x+side*(r-.135)
      f.box(u,base+3.69,.32,.7,-1.21,1.02,0xa8a6a0,true)
      for(let j=0;j<8;j++)f.panel(u,base+3.78+j*.064,.24,.032,-1.2,0x493e33)
      f.box(u,base+3.62,.36,.065,-1.13,1.15,bronze,true)
    }
  }
  for(let i=-2;i<=2;i++)curve(f,x+i*.93,y+.239,.154,.185,.052,0xb78567,0,2*Math.PI)
  // Recessed transverse lintel with the blind arch and round medallion at 190.
  const z=-3.04,mid=base+4.76
  f.box(x,mid-.3,r*2,y-mid+.31,z,.34,0x93674d,true)
  f.box(x,mid-.3,r*2,.15,z+.09,.49,0xd0a281,true)
  curve(f,x,mid,r-.16,z+.035,.098,0x855c46)
  curve(f,x,mid,r-.27,z+.047,.05,0xe6b996)
  curve(f,x,mid+1.02,.984,z+.05,.105,0x815e49,0,2*Math.PI)
  curve(f,x,mid+1.02,.881,z+.065,.092,0xe0b38d,0,2*Math.PI)
  f.box(x,mid-.019,r*2-.23,.054,z+.05,.076,0xd9aa83)
}

// The two Lavrov inserts share a recessed brick surround and paired oculi.
// Keep the front relief within the short return beside the shop at 177.
function lavrovPortal(f:Face,m:Mouth,top:number,lod:Lod){
  const {x,half:r,ceiling}=m,base=ceiling-4.46
  const axis=Math.min(x-.64,f.length-x-.64,r+3.85)
  const clay=0xad6044,brick=0x874732
  for(const side of [-1,1]){
    const pier=x+axis*side
    f.box(pier,base-.75,1.15,top-base+.75,.32,.38,clay,true)
    f.box(pier,top-.33,1.22,.33,.48,.51,0xd79a76,true)
    if(lod!==2){
      f.panel(pier,base+.1,.51,top-base-1.47,.33,shadow)
      for(const k of [-1,1])f.box(pier+k*.39,base-.35,.28,top-base-.64,.45,.14,0xcb8963,true)
      for(let y=base+.56;y<top-1.8;y+=1.61){
        f.panel(pier,y,.42,1.36,.34,0x36434b)
        f.box(pier,y-.11,.51,.11,.39,.07,0xd4a67f)
      }
    }
    for(let j=0;j<4;j++){
      f.box(x+side*(r+.085+j*.17),base-.76,.17,4.1,.12+j*.075,.4,j%2?clay:brick,true)
    }
  }
  f.box(x,top-2.15,axis*2-1.12,1.85,.064,.09,brick)
  if(!lod)for(let i=1;i<13;i++)f.panel(x,top-2.15+i*.14,axis*2-1.13,.018,.07,clay)
  for(const side of [-1,1]){
    const cx=x+side*.88
    curve(f,cx,top-1.24,.26,.09,.54,0x272628,0,2*Math.PI)
    curve(f,cx,top-1.24,.54,.17,.14,0xe4ad86,0,2*Math.PI)
    for(let i=0;i<3;i++){
      const sill=ceiling+1.62+i*(top-2.18-ceiling-1.62)/3
      opening(f,cx,sill,1.27,2.26,i+7,!lod)
      f.box(cx,sill-.17,1.56,.18,.48,.53,0xe0ac88,true)
      if(lod===2)continue
      f.box(cx,sill+.8,1.55,.059,.48,.06,bronze)
      for(let k=-5;k<=5;k++)f.box(cx+k*.146,sill,.029,.82,.47,.04,bronze)
    }
  }
}

// Build the vault only from the street side. The opposite facade owns its
// surround, so the inner lining cannot be submitted twice across a tile seam.
export function passage(f:Face,plan:CourtArch,m:Mouth,top:number,lod:Lod,grade:Elevation){
  const {x,half:r,ceiling,front,grand}=m
  const tall=grand&&front,base=ceiling-(tall?steelCeiling:4.46)
  const stone=grand?0xd2a789:0xcbaf94
  const relief=plan.lavrov&&front
  if(relief)lavrovPortal(f,m,top,lod)
  else if(tall)tallPortal(f,m,top,lod)
  else{
    for(const side of [-1,1]){
      const u=x+side*(r+.18)
      f.box(u,base-.8,.35,5.26,.166,.21,stone)
      f.box(u,base-.74,.41,1.32,.204,.24,shadow)
      f.box(u,base+3.23,.51,.17,.248,.32,ivory)
      if(!lod)for(let i=1;i<10;i++)f.panel(u,base+.58+i*.291,.34,.016,.17,shadow)
    }
    f.box(x,ceiling,r*2+.86,.23,.26,.31,stone)
    f.box(x,ceiling+.21,r*2+1.04,.094,.37,.45,ivory)
  }
  if(!grand){
    const n=lod===2?10:24
    const point=(i:number,d:number,extra=0):Vertex=>{
      const t=i*Math.PI/n
      return [x-(r+extra)*Math.cos(t),ceiling-1.12+(1.12+extra)*Math.sin(t),d]
    }
    for(let i=0;i<n;i++){
      const a=point(i,0),b=point(i+1,0)
      f.poly(a,b,[b[0],ceiling,.001],[a[0],ceiling,.001],stone)
      if(relief)for(let j=0;j<4;j++){
        const d=.12+j*.075,h=j*.17
        f.poly(point(i,d,h),point(i+1,d,h),point(i+1,d,h+.17),point(i,d,h+.17),j%2?0xad6044:0x874732)
        f.poly(point(i,d,h),point(i,d-.08,h),point(i+1,d-.08,h),point(i+1,d,h),0x713e33)
      }
      else f.poly(point(i,.162),point(i+1,.162),point(i+1,.162,.25),point(i,.162,.25),i%2?0xc8a987:0xe1c5a1)
      if(front)f.poly(point(i,.16),point(i,-plan.length-.16),point(i+1,-plan.length-.16),point(i+1,.16),0x795e4d)
    }
    if(!relief)f.box(x,ceiling-.15,.36,.47,.249,.31,ivory,true)
  }
  if(!front)return
  const len=plan.length,low=base+4.46
  // Surface tiles omit tunnel=yes ways. Follow the grade across and along
  // the passage so the threshold meets the terrain at either end.
  const slab=(side:number,d:number):Vertex=>[
    x+side,grade(plan.x+side*plan.u+d*plan.v,plan.z+side*plan.v-d*plan.u)+.065,-d
  ]
  const count=Math.ceil(len/1.32)
  for(let i=0;i<count;i++){
    const a=len*i/count,b=len*(i+1)/count
    const start=!lod&&plan.walkOnly?a+.023:a
    f.poly(slab(-r,start),slab(r,start),slab(r,b),slab(-r,b),plan.walkOnly?0x908379:0x5e5853)
    if(!lod&&plan.walkOnly)f.poly(slab(-r,a),slab(r,a),slab(r,a+.023),slab(-r,a+.023),shadow)
  }
  for(const side of [-1,1]){
    const u=x+side*(r+.075)
    f.box(u,base-1,.15,ceiling-base+1,.018,len+.036,grand?0x986f55:0x926f5b,true)
    if(!lod){
      for(let j=0;j<5;j++){
        const d=-len*(j+.5)/5
        f.box(u,base+.04,.197,.12,d,.42,0x79716a,true)
        f.box(u,base+.18,.184,.33,d-.2,.065,0x746a61,true)
      }
      if(grand)for(let j=0;j<17;j++)f.box(u,base+.55*j,.166,.018,-.02,3.01,0x735648,true)
    }
    f.box(u,base-1,.174,2.19,.02,len+.04,0x534b45,true)
    f.box(u,base+1.19,.187,.07,.024,len+.048,0xc1a386,true)
    if(!lod){
      f.box(u,base+3.02,.23,.055,-.09,len-.18,bronze,true)
      for(let i=1;i<len;i+=1.8)f.box(u,base+2.94,.24,.2,-i,.039,0x332c26,true)
    }
  }
  if(grand){
    soffit(f,x,ceiling,r,0,3.1,lod)
    soffit(f,x,low,r,3.04,len-3.04,lod)
  }else if(lod<2){
    for(let i=1;i<=3;i++){
      const d=-len*i/4
      f.box(x,low-.17,.53,.13,d,.29,bronze,true)
      f.lightStrip(x,low-.161,.45,.09,d+.004,0xffd89e)
      f.batches.plain.porches.push(fixture(f,x,low-.2,d,'hood','passage'))
    }
  }
}
