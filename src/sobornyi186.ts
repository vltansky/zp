import {pliatskyBays,pliatskyNode} from './avenueEvenPlan.ts'
import {pliatskyBay} from './avenueEvenFront.ts'
import type {Mouth} from './courtyardArch.ts'
import {porticoDepth,shafts,steps} from './arcadePlan.ts'
import {arch,curve} from './april.ts'
import {pediment,storefront} from './facades.ts'
import {balcony,condenser,opening,strip} from './fittings.ts'
import type {Face,Vertex} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

type Lod=0|1|2
const chocolate=0x533e39,rose=0xaa8265,stone=0xd3b391,ash=0x695348,bronze=0x705246
function fluting(f:Face,x:number,y:number,h:number,r:number,d:number,lod:Lod){
  const count=lod===0?24:12
  for(let i=0;i<count;i++){
    const p=(j:number,k:number):Vertex=>{
      const a=j*2*Math.PI/count,w=r*(1-.115*k)
      return [x+Math.sin(a)*w,y+k*h,d+Math.cos(a)*w]
    }
    f.poly(p(i,0),p(i+1,0),p(i+1,1),p(i,1),stone)
  }
  if(lod===0){
    for(let j=1;j<h-1;j++){
      const rad=r*(1-j/h*.115)
      for(let i=0;i<12;i++){
        const at=(k:number,v:number):Vertex=>[x+Math.sin(k*Math.PI/12-Math.PI/2)*(rad+.004),y+j+v,
          d+Math.cos(k*Math.PI/12-Math.PI/2)*(rad+.004)]
        f.poly(at(i,0),at(i+1,0),at(i+1,.015),at(i,.015),0x9d7b62)
      }
    }
  }
  for(const k of [0,1]){
    const u=y+k*(h-.36)
    f.box(x,u,r*2+.23,.36,d+r+.11,2*r+.22,rose,true)
    f.box(x,u+.16,r*2+.31,.11,d+r+.15,2*r+.3,stone,true)
    if(!lod)for(let i=-3;i<=3;i++){
      f.box(x+i*r*.275,u+.025,r*.16,.23,d+r+.19,.14,bronze)
      if(k)curve(f,x+i*r*.275,u+.134,.052,d+r+.197,.023,stone,0,Math.PI*2)
    }
  }
}

function portico(f:Face,y:number,top:number,lod:Lod,ground:number){
  const m=f.length*.5
  const landing=ground+steps.rise*steps.count
  for(let i=0;i<steps.count;i++){
    const d=steps.landing+steps.tread*i,base=landing-i*steps.rise
    f.box(m,ground-.65,steps.half*2,base-ground+.65,d,d+.04,0x675952)
    f.box(m,base-.054,steps.half*2+.028,.054,d+.026,d+.05,0xbba897)
  }
  for(const u of shafts){
    fluting(f,m+u,landing+.32,y+10.58-landing,.517,porticoDepth,lod)
    f.box(m+u,landing,1.272,.33,2.1,1.25,ash,true)
    for(const k of [.12,.3])f.box(m+u,landing+k,1.34,.083,2.14,1.33,stone,true)
    fluting(f,m+u,y+11.53,top-y-11.53,.293,.79,lod)
  }
  for(const [dy,h,d,w,c] of [[10.85,.66,2.24,12.49,rose],[11.39,.17,2.42,12.86,stone],
    [10.76,.16,2.31,12.63,ash],[11.87,.12,1.2,12.15,rose]]){
    f.box(m,y+dy,w,h,d,d+.064,c)
  }
  f.box(m,top-.53,13.64,.51,1.49,1.58,ash)
  pediment(f,m,top-.07,13.82,2.67,1.46,stone)
  curve(f,m,top+.97,.54,1.52,.086,bronze,0,Math.PI*2)
  f.box(m,landing,3.26,3.98,.34,.4,chocolate)
  for(const s of [-1,1]){
    f.pane(m+s*.6,landing+.04,1.16,2.97,.37,13)
    f.box(m+s*1.42,landing,.256,3.75,.54,.59,rose)
    for(const u of [3.59,7.1]){
      f.box(m+s*u,landing,1.81,3.64,.149,.19,bronze)
      displayGlass(f,m+s*u,landing+.15,1.64,3.36,u>4?4:2)
      f.box(m+s*u,landing+2.48,1.7,.086,.312,.14,bronze)
      f.box(m+s*u,landing+.15,.05,3.36,.31,.13,bronze)
      opening(f,m+s*u,landing+4.61,1.51,2.03,9,lod===0)
    }
  }
  f.pane(m,landing+3.06,2.53,.61,.37,4)
  f.box(m,landing+3.78,3.79,.225,.78,.84,stone)
  f.box(m,landing+4.01,4.1,.095,.89,.93,ash)
  // September 2015, frame 129. Three signs sit behind the four
  // shafts. Keep both the plinths and the middle entry clear.
  f.box(m-3.59,landing+3.04,2.62,.58,.92,.77,0xe98930,true)
  f.panel(m-3.59,landing+3.13,2.35,.39,.94,0xfff5dd)
  f.text('КНИГОМАНИЯ',m-3.59,landing+3.14,.36,.96,0x204584)
  f.box(m+3.59,landing+3.05,2.22,.64,.68,.53,0xe8ddd0)
  f.text('ВАНДА',m+3.59,landing+3.21,.4,.7,0x92372f)
  f.text('САЛОН-МАГАЗИН',m+3.59,landing+3.06,.15,.7,bronze)
  f.box(m,landing+3.61,3.04,.84,.95,.63,0xf9f3e6)
  f.panel(m,landing+4.16,3.04,.18,.97,0xb72931)
  f.box(m,landing+3.72,.98,.98,1.04,.11,0xb72931,true)
  f.panel(m,landing+3.8,.82,.82,1.06,0x263830)
  // Stepped white emblem to the left of the red numeral.
  f.panel(m-.225,landing+3.97,.126,.47,1.08,0xf9f3e6)
  for(const dy of [0,.17,.35])f.panel(m-.165,landing+3.97+dy,.235,.12,1.08,0xf9f3e6)
  f.panel(m-.326,landing+4.23,.10,.12,1.08,0xf9f3e6)
  f.text('1',m+.19,landing+3.87,.63,1.08,0xc03631)
  f.text('ВЕЛТОН',m-1,landing+3.83,.18,.98,0x265d45)
  f.text('CDMA',m-1,landing+3.64,.18,.98,0x265d45)
  f.text('РОЗНИЦА',m+1,landing+3.83,.18,.98,0x265d45)
  f.text('ОПТ',m+1,landing+3.64,.18,.98,0x265d45)
  for(const s of [-1,1])opening(f,m+3.58*s,y+13,1.27,2.71,3,lod===0)
  arch(f,m,y+13.19,2.84,2.78,2,lod)
}

// The surviving ornament is a narrow return on both faces of the corner.
// Model its frame, repeated scrolls and urns rather than printing a photograph.
function relief(f:Face,x:number,y:number,h:number,lod:Lod){
  f.box(x,y-.1,1.13,h,.247,.26,ash)
  f.panel(x,y,.82,h-.33,.267,bronze)
  for(const s of [-1,1]){
    f.box(x+s*.482,y,.079,h-.27,.325,.14,rose)
    f.box(x+s*.391,y+.14,.029,h-.59,.334,.125,0xbf946a)
  }
  for(const dy of [0,.19,h-.52,h-.31]){
    f.box(x,y+dy,1.26,.135,.43,.48,rose)
    f.box(x,y+dy-.047,1.32,.058,.46,.483,ash)
  }
  if(lod)return
  const span=(h-.85)/3
  for(let j=0;j<3;j++)f.imprint(x,y+.3+span*j,.766,span,.291,771,3,250,1018)
}

function hall(f:Face,x:number,y:number,w:number,i:number,lod:Lod,bakeryGrade?:number){
  const span=w-.51
  f.panel(x,y+.62,w-.18,4.71,.041,ash)
  arch(f,x,y+4.2,span,.75,5+i,lod)
  curve(f,x,y+4.95,span*.5+.188,.255,.112,bronze)
  if(bakeryGrade!==undefined)pliatskyBay(f,x,w,y,bakeryGrade,i-pliatskyBays.first,lod===0)
  else {
    f.box(x,y+.58,span+.035,3.03,.17,.19,0xd6cec0)
    displayGlass(f,x,y+.68,span-.18,2.84,7)
    f.panel(x,y+2.72,span,.059,.281,0xe3dccc)
    if(lod===0)for(const side of [-1,1])f.box(x+side*span*.407,y+.59,.063,3.21,.31,.13,0xd7cfc2)
  }
  if(lod===0){
    for(const side of [-1,1])f.box(x+side*.43,y+4.17,.044,2.171,.137,.11,bronze)
    curve(f,x,y+4.95,span*.5+.073,.243,.098,0x835f4c)
    curve(f,x,y+4.95,span*.5+.274,.218,.037,rose)
    for(let k=0;k<15;k++){
      const a=(k+.5)*Math.PI/15
      strip(f,x+Math.cos(a)*1.59,y+4.95+Math.sin(a)*1.59,
        x+Math.cos(a)*1.8,y+4.95+Math.sin(a)*1.8,.27,.022,0x60453b)
    }
    if(i%3===1&&bakeryGrade===undefined)condenser(f,x-1.41,y+3.953)
  }
  if(i>=34){
    if(!lod){
      const tint=[0x78835c,0xb6b489,0x64908b,0xa0a487][i-34]
      const u=x+(i%2?.49:-.43)
      f.panel(u,y+1.03,1.05,1.36,.286,tint)
      f.panel(u,y+2.17,1.05,.224,.294,0xe0bd48)
      for(let row=0;row<6;row++)f.panel(u-.11,y+1.96-row*.076,.57+row%3*.09,.02,.298,0x596355)
    }
    f.panel(x,y+2.85,span-.19,.542,.29,0x8b9087)
    f.text('УКРПОШТА',x,y+2.938,.335,.308,0x252b29)
  }
  for(const sign of [-1,1]){
    if(sign===1&&[2,3,4,8,9,10,28,29,30,34,35,36].includes(i))continue
    const u=x+sign*w/2
    f.box(u,y+.37,.48,4.53,.321,.38,rose)
    for(const v of [.56,4.63])f.box(u,y+v,.641,.213,.392,.43,bronze)
    if(!lod){
      curve(f,u,y+2.21,.157,.356,.052,stone,0,2*Math.PI)
      for(const s of [-1,1])f.box(u+s*.206,y+.78,.034,3.75,.357,.14,0xcfab84)
    }
  }
}

function portal(f:Face,x:number,y:number,grade:number,post:boolean){
  const sill=Math.max(grade+.045,y-.49)
  f.box(x,grade-.24,2.16,y+3.62-grade,.154,.22,stone)
  if(!post){
    f.box(x,sill,1.6,y+3.01-sill,.213,.26,chocolate)
    f.pane(x,sill+.12,1.45,y+2.85-sill,.229,13)
  }
  for(const s of [-1,1]){
    f.box(x+s*.938,sill,.19,y+3.1-sill,.26,.34,0xe5ca9f)
    f.box(x+s*.984,y+2.82,.312,.31,.35,.37,rose)
  }
  f.box(x,y+3.14,2.45,.17,.42,.46,bronze)
  f.box(x,y+3.31,2.66,.094,.51,.55,stone)
  if(post){
    f.box(x,sill,1.65,y+2.96-sill,.247,.131,0xdacfb6)
    f.pane(x,sill+.12,1.41,1.98,.261,4)
    f.panel(x,sill+.045,1.41,.56,.279,0x969a90)
    f.box(x+.39,sill+.78,.042,.35,.337,.08,0x434343)
    f.box(x-.38,sill+1.2,.32,.23,.287,.05,0xe3ddc8)
    for(const k of [0,1,2])f.panel(x-.38,sill+1.27+k*.038,.215,.012,.291,0x716a5d)
    f.panel(x,sill+2.19,1.38,y+2.84-sill-2.19,.268,0x473832)
    f.text('69035',x,sill+2.36,.352,.282,0xffde97)
    const u=x+2.14
    f.box(u,y+3.44,.129,.191,.376,.41,0x474440)
    strip(f,u,y+3.57,u-.372,y+4.91,.364,.031,0x413c33)
    for(let j=0;j<2;j++)for(let i=0;i<8;i++){
      const at=(k:number,part:number):Vertex=>[u-.357+k*.129+part*.13,y+4.86-part*.347-.16*Math.sin(k*.31),.39+.072*Math.sin(k*1.1)]
      f.poly(at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j),j?0xedc943:0x245ea4)
    }
  }
}

export function arcade(f:Face,edge:number,y:number,top:number,lod:Lod,grade:Elevation,shops:Frontage[],gate?:Mouth){
  if(edge!==0&&edge!==1&&edge!==9)return false
  const w=f.length,front=edge===0,near=lod===0
  const at=(u:number)=>grade(f.x+f.u*u,f.z+f.v*u)
  const count=front?pliatskyBays.total:Math.round(w/3.59),step=w/count
  const base=y-.28
  const spans=gate?.spans??[[w/2,w]]
  for(const [u,span] of spans)f.panel(u,base-2.5,span,3.16,.016,0x876968,f.batches.basement,2.6,.81)
  if(near)for(let x=.59;x<w;x+=1.11){
    if(gate&&Math.abs(x-gate.x)<gate.half+.55)continue
    f.panel(x,base-2,.019,2.56,.027,0x473b3b)
    if(x%4>2.85)f.patina(x,base-.77,1.05,1.3,.033,2)
  }
  for(const [h,t,d,tint] of [[base+.59,.13,.21,ash],[y+10.82,.367,.28,rose],[y+11.15,.128,.38,ash],
    [top-.81,.45,.36,bronze],[top-.42,.143,.52,rose],[top-.28,.25,.65,ash]]){
    if(gate&&h<gate.ceiling){
      for(const [u,span] of spans)f.box(u,h,span,t,d,d+.1,tint)
    }else f.box(w/2,h,w+.06,t,d,d+.1,tint)
  }
  if(near)for(let x=.36;x<w;x+=.64)f.box(x,top-.83,.22,.397,.486,.325,0xa77e60)
  if(front)portico(f,y-.38,top,lod,at(w/2))
  if(edge!==9)relief(f,.53,base+.69,10.42,lod)
  if(edge!==1)relief(f,w-.53,base+.69,10.42,lod)
  for(let i=0;i<count;i++){
    const x=(i+.5)*step,k=Math.min(i,count-1-i)
    const centre=front&&k>=18,arches=front&&(k>=2&&k<=5||k>=8&&k<=11)
    const postal=front&&i===38
    const u=i===0?2.69:i===count-1?w-2.69:x
    // The arcade owns the bakery even when far pages omit indexed tenants.
    if(arches)hall(f,x,base,step,i,lod,i>=pliatskyBays.first&&i<pliatskyBays.end?at(x):undefined)
    if(postal||front&&i===1)portal(f,x,base,at(x),postal)
    for(let j=0;j<5;j++){
      if(gate&&Math.abs(u-gate.x)<gate.half+1.33&&base+1+j*3.68<gate.ceiling+.34)continue
      if(centre&&j!==2||arches&&j<2||j===0&&(postal||front&&i===1))continue
      if(front&&k===17&&j<2)continue
      if(!j&&shops.some(s=>Math.abs(u-s.center)<s.width/2+1.12))continue
      const sill=base+1+j*3.68,wide=k===0?1.36:1.55
      opening(f,u,sill,wide,j?1.86:2.27,83*i+29*j,near)
      if(!lod&&!postal&&j>0&&j<4&&k>0&&k<17&&(i+j*23)%6===1)condenser(f,u+1.28,sill+.21)
      if(lod!==2&&j>0&&k>0&&k<17&&((k===1||k===6||k===12)&&(j===2||j===3)||k===15&&j===3)){
        balcony(f,u,sill-.67,2.46,i+43*j,near,(j===3&&k!==12))
      }
    }
    if(near&&(i===1||i===count-2||i===14)){
      f.box(x+1.39,base+.63,.089,top-base-1,.21,.17,0x696363)
    }
  }
  for(const [i,s] of shops.entries()){
    if(front&&'node' in s.source&&s.source.node===pliatskyNode)continue
    if(front&&s.center>step*28&&s.center<step*32){
      f.box(s.center,base+3.51,s.width,.634,.438,.45,chocolate)
      f.text(s.name,s.center,base+3.566,.497,.463,0xf2d19a,true)
      continue
    }
    const h=at(s.center)
    storefront(f,s,h,186+i,base+4.1-h,near)
  }
  return true
}

// One canopy on the courtyard wing is distinct from the avenue portico.
// Keep the slight doorstep and glazing as a single facade fitting.
export function mayakovskyYardDoor(f:Face,x:number,grade:number,lod:Lod){
  f.box(x,grade-.13,1.86,.23,.55,.57,0x8d8177,true)
  f.box(x,grade+.1,1.53,2.35,.12,.16,0x5c4b46)
  f.pane(x,grade+1.96,1.34,.35,.151,12)
  f.box(x,grade+2.39,2.04,.14,1.16,1.21,0x854a47,true)
  f.box(x,grade+2.53,2.11,.07,1.22,1.25,0xa36257,true)
  if(lod<2)f.box(x+.41,grade+1.07,.045,.22,.18,.043,0xaa9170,true)
}
