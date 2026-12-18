import {pediment} from './facades.ts'
import {opening,strip,condenser} from './fittings.ts'
import {mayak,threshold} from './mayakPlan.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

const white=0xfff6e6,stone=0x77777f,shadow=0x46424a,navy=0x23254a,red=0xa62d39
function arch(f:Face,x:number,y:number,door:boolean,near:boolean){
  const spring=y+2.34,bottom=door?y:y+.94
  const arc=(a:number,r:number,d:number):Vertex=>[x+r*Math.cos(a),spring+r*Math.sin(a),d]
  const n=near?24:12
  for(let j=0;j<n;j++){
    const a=Math.PI*j/n,b=Math.PI*(j+1)/n
    f.poly(arc(a,.94,.253),arc(b,.94,.253),arc(0,0,.253),arc(0,0,.253),0x39404b)
    for(const [inside,outside,d,c] of [[.94,1.04,.29,white],[1.04,1.2,.31,0xd1c8bb],[1.2,1.32,.39,white]]){
      f.poly(arc(a,inside,d),arc(a,outside,d),arc(b,outside,d),arc(b,inside,d),c)
    }
  }
  f.box(x,bottom,2.08,spring-bottom,.276,.12,white)
  for(const s of [-1,1]){
    f.box(x+s*1.18,bottom,.28,spring-bottom,.39,.22,white)
    f.pane(x+s*.47,bottom+.1,.84,spring-bottom-.19,.288,door?5:2,0x88919c)
    if(near&&door){
      f.panel(x+s*.47,y+.11,.85,1.99,.298,0x333941)
      f.panel(x+s*.47,y+.16,.76,.52,.302,0x48525a)
      f.box(x+s*.15,y+.88,.045,.43,.39,.1,white)
    }
  }
  if(!door)f.box(x,bottom-.15,2.82,.16,.52,.4,white)
}

function poster(f:Face,x:number,y:number,i:number){
  const event=i%2===0
  f.box(x,y,1.22,2.98,.31,.16,shadow)
  f.panel(x,y+.06,1.13,2.86,.322,event?red:navy)
  if(event){
    f.text('НІЧ',x,y+1.92,.42,.34,white,true)
    f.text('КІНО',x,y+1.48,.4,.34,white,true)
    for(const s of [-1,1])f.panel(x,y+1.86+s*.65,1,.04,.34,white)
    f.text('23.00',x,y+.59,.29,.34,white)
  }else{
    // Original graphic inserts keep film artwork out of the game assets.
    for(let j=0;j<6;j++)strip(f,x-.49,y+.4+j*.21,x+.49,y+1.13+j*.21,.34,.14,j<3?0xd06332:0xf7b955)
    f.text('ПРЕМʼЄРА',x,y+2.49,.23,.345,white,true)
  }
}

function marquee(f:Face,x:number,h:number,near:boolean){
  for(const s of [-1,1])f.box(x+s*3.16,h,.084,1.98,.43,.13,shadow,true)
  f.box(x,h+.03,10.28,.66,.51,.18,0x4d2631,true)
  f.text('ІМ. МАЯКОВСЬКОГО',x,h+.01,.74,.55,0xff8791,true)
  f.box(x,h+.75,10.34,1.26,.47,.19,navy,true)
  f.text('КІНОТЕАТР',x,h+.65,1.55,.53,white,true)
  if(!near)return
  for(const s of [-1,1]){
    const u=x+s*6.25
    f.box(u,h+.16,1.92,1.61,.46,.18,navy,true)
    for(let j=-1;j<=1;j++){
      f.panel(u+j*.59,h+.82,.48,.84,.48,white)
      f.panel(u+j*.59,h+.96,.13,.57,.49,0xc19149)
    }
    f.text('КІНО',u,h+.25,.42,.49,white,true)
  }
}

export function mayakFront(f:Face,y:number,r:number,top:number,lod:number,shops:Frontage[],height:Elevation){
  const {center:x,half,landing,tread,count,rise}=mayak
  const floor=threshold(height),h=floor+5.17,near=lod===0
  for(let i=0;i<=count;i++){
    const d=landing+tread*i,t=floor-i*rise
    f.box(x,t-1.9,2*half,1.9,d,d+.02,0x817973)
    if(near)f.panel(x,t-.043,2*half,.043,d+.006,0xbcb4ae)
  }
  f.box(x,floor-2,22.4,7.17,.18,.22,stone)
  if(near){
    for(let j=0;j<9;j++){
      const b=floor-.69+j*.68
      f.panel(x,b,22.4,.014,.19,0x56545b)
      for(let i=-7;i<8;i++)f.panel(x+1.45*i,b,.012,.68,.19,0x615e65)
    }
  }
  for(const i of [-1,0,1])arch(f,x+i*3.8,floor,true,near)
  for(const s of [-1,1])arch(f,x+s*9.23,floor,false,near)
  for(const [i,u] of [-5.72,-1.9,1.9,5.72].entries())poster(f,x+u,floor+.04,i)
  f.box(x,h-.52,22.5,.34,.34,.39,shadow)
  f.box(x,h-.21,15.32,.21,.58,.63,0xa59c91)
  marquee(f,x,h,near)
  // The central residential loggias and pediment rise above the cinema.
  // Leave the mapped retail doors on the sloping wings at their own grades.
  const pitch=3.62
  for(let i=-1;i<=1;i++){
    const u=x+i*pitch
    for(let j=0;j<4;j++){
      const b=h+.11+j*(top-h)/4
      f.pane(u,b,3.04,(top-h)/4-.22,.084,3+j)
      f.box(u,b,3.24,.53,.25,.29,j%2?0xa79a86:0x91806c)
      if(near)for(const s of [-1,1])f.box(u+s*.51,b,.057,(top-h)/4,.13,.11,white)
    }
  }
  for(const i of [-1.5,-.5,.5,1.5]){
    const u=x+i*pitch
    f.box(u,h,.62,top-h,.39,.42,0xd6b78c)
    f.box(u,top-.73,.93,.49,.59,.63,0xe3c9a0)
  }
  pediment(f,x,top-.26,12.21,2.58,.64,0xc19c75)
  for(const s of [-1,1]){
    const span=(s<0?x:f.length-x)-5.67,m=x+s*(5.67+span/2)
    f.box(m,top-.42,span,.43,.57,.61,0xb49170)
    const n=Math.round(span/3.55)
    for(let i=0;i<n;i++){
      const u=x+s*(5.67+(i+.5)*span/n)
      const grade=height(f.x+f.u*u,f.z+f.v*u)
      for(let j=0;j<5;j++){
        const b=y+j*r+1.18
        if(!j&&(Math.abs(u-x)<12.2||b<grade+.35||shops.some(a=>Math.abs(a.center-u)<a.width/2+1.08)))continue
        if(j===1&&Math.abs(u-x)<12.2)continue
        opening(f,u,b,1.76,1.99,i+17*j,near)
        if(i%3===2&&j>1){
          f.box(u,b-.19,2.64,.19,1.04,1.09,shadow)
          f.box(u,b+.74,2.64,.06,1.05,.08,shadow,true)
          if(near)for(let k=-6;k<=6;k++)f.box(u+k*.207,b,.039,.77,1,.05,shadow,true)
          else f.panel(u,b,2.64,.74,1,0x686058)
        }else if(near&&j>=2&&(i+j*7)%11===0)condenser(f,u-1.27,b)
      }
    }
  }
}
