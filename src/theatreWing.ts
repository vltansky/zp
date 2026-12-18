import type {Elevation} from './types.ts'
import type {Face,Vertex} from './masonry.ts'
import type {TheatreSection} from './aprilPlan.ts'
import type {Frontage} from './storefronts.ts'
import {condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import {balcony,opening,order,ring,railing,type Lod} from './poliakStone.ts'
import {wingRoof} from './sobornyiRoof.ts'

const amber=0xe2b781,oat=0xf6cf98,trim=0xad835b,shadow=0x8a6242
const light=0xf7dbad,metal=0x483b34

function gable(f:Face,x:number,y:number,w:number,rise:number,d:number,lod:Lod){
  const left:Vertex=[x-w/2,y,d],right:Vertex=[x+w/2,y,d],peak:Vertex=[x,y+rise,d]
  f.poly(left,right,peak,peak,oat)
  for(const sign of [-1,1]){
    const a=x+sign*w/2
    strip(f,a,y,x,y+rise,d+.043,.24,0x734836)
    strip(f,a,y-.162,x,y+rise-.162,d+.048,.082,light)
    const b:Vertex=[a,y,d]
    if(sign<0)f.poly(b,peak,[x,y+rise,-2.67],[a,y,-2.67],0x895042)
    else f.poly(peak,b,[a,y,-2.67],[x,y+rise,-2.67],0x895042)
  }
  const cy=y+rise*.358,rad=rise*.12
  for(let i=0;i<12;i++){
    const p=(a:number):Vertex=>[x+rad*Math.sin(a*Math.PI/6),cy+rad*Math.cos(a*Math.PI/6),d+.071]
    f.poly(p(i+1),p(i),[x,cy,d+.071],[x,cy,d+.071],0x554535)
  }
  if(lod<2)ring(f,x,cy,rad+.072,d+.092,.151,trim)
}

function moulding(f:Face,x:number,y:number,w:number,upper:boolean,lod:Lod){
  f.box(x,y-.244,w+.341,.221,.358,.412,shadow,true)
  f.box(x,y-.028,w+.622,.167,.491,.536,light,true)
  f.box(x,y+.131,w+.687,.067,.578,.615,trim,true)
  if(lod===2)return
  f.box(x,y-.352,w+.164,.115,.265,.287,amber)
  if(!lod&&upper){
    const n=Math.floor(w/.412)
    for(let i=0;i<n;i++)f.box((i+.5)*w/n,y-.391,.141,.168,.327,.372,light)
  }
}

// A continuous strip wraps the uphill corner in both the 2012 and 2025
// views. On the return it ends before the first group of projecting bays.
function timber(f:Face,w:number,top:number,street:(x:number)=>number,lod:Lod,turn:boolean){
  const n=turn?3:5,unit=w/n,y=top-15.225
  const m=w*.5
  for(let i=0;i<n;i++){
    const x=(i+.5)*unit,grade=street(x)
    const door=!turn&&i===2,sill=grade+(door?.032:.472)
    f.box(x,grade-1.014,unit,1.501,.201,.236,0x6b5042)
    f.pane(x,sill,unit-.189,y-sill-.593,.235,door?12:11,0x9e968a)
    f.box(x-unit*.493,grade-.477,.172,y-grade,.377,.409,0x674939)
    if(lod===2)continue
    f.box(x,sill-.048,unit,.065,.316,.179,0x775b49)
    f.box(x,y-.911,unit,.081,.309,.151,0x643d30)
    if(!door)f.panel(x,y-2.061,.048,1.511,.241,0x796454)
    if(!door&&lod===0){
      f.panel(x,sill+.086,unit*.422,1.281,.252,0x503e34)
      f.panel(x,sill+.133,unit*.356,1.092,.262,i%2?0x88674b:0x80624f)
    }
  }
  f.box(m,y-.62,w+.167,.749,.514,.562,0x393536,true)
  f.box(m,y+.109,w+.219,.103,.59,.615,0x5b504a,true)
  f.text('Timberland',m-.39,y-.545,.593,.558,0xf2e9d9)
  if(lod===2)return
  const x=m+1.968
  ring(f,x,y-.267,.254,.573,.047,light)
  f.panel(x,y-.483,.045,.401,.585,light)
  for(let s=-1;s<=1;s+=2){
    strip(f,x,y-.344,x+s*.153,y-.202,.587,.036,light)
    strip(f,x,y-.206,x+s*.107,y-.117,.588,.036,light)
  }
}

function stairEnd(f:Face,top:number,lod:Lod){
  const m=f.length/2
  for(const sign of [-1,1])order(f,m+sign*(m-.61),top-10.968,10.55,.597,lod,false,.153)
  for(let i=-1;i<=1;i++)for(let j=0;j<4;j++){
    const x=m+i*f.length*.294,sill=top-14.18+j*3.493
    if(i===0&&j>1){
      f.box(x,sill-.614,3.172,3.412,.726,.794,amber,true)
      opening(f,x,sill,1.672,1.977,j+2,lod,true,.773)
      if(lod<2)for(const s of [-1,1])f.box(x+s*1.391,sill-.604,.209,3.335,.883,.32,light)
    }else opening(f,x,sill,1.416,1.978,3*i+6+j,lod,j===3)
  }
  f.box(m,top-7.651,3.563,.28,.94,1.008,trim,true)
  f.box(m,top-8.063,3.107,.448,.822,.877,oat,true)
  f.box(m,top-.22,3.618,.294,.96,.997,light,true)
  if(!lod)condenser(f,m+1.206,top-11.943,true)
}

function uphillEnd(f:Face,top:number,lod:Lod){
  const m=f.length/2
  gable(f,m,top-.037,f.length+.532,2.73,.391,lod)
  for(const sign of [-1,1]){
    const x=m+sign*(m-.567)
    for(const y of [top-14.979,top-7.393])order(f,x,y,7.011,.69,lod,true,.341)
  }
  for(let i=-1;i<=1;i++){
    const x=m+i*f.length*.265
    for(let j=0;j<4;j++){
      const y=top-14.193+j*3.509
      opening(f,x,y,1.431,1.895,3*i+4+j,lod,j===3)
      if(j===3&&i===0)ring(f,x,y-.828,.266,.171,.163,trim)
      if(lod===0&&j===3&&i!==0)condenser(f,x-.43,y-.73)
    }
  }
}

function pairedColumns(f:Face,x:number,w:number,top:number,lod:Lod){
  for(const dx of [-1,0,1]){
    const u=x+dx*w*.934
    order(f,u,top-14.98,7.041,.574,lod,true,.393)
    f.box(u,top-8.252,.911,.19,.579,.621,oat)
  }
  f.box(x,top-7.916,w*2+.364,.408,.713,.746,trim,true)
  f.box(x,top-7.549,w*2+.452,.211,.827,.891,light,true)
}

function streetWing(f:Face,section:TheatreSection,shops:Frontage[],street:(x:number)=>number,lod:Lod){
  const {top,gables,at}=section
  const west=at===0,w=f.length,n=west?15:29,step=w/n
  wingRoof(f,top,lod,west?'timber':'east')
  const ledge=top-15.225
  if(west)timber(f,step*3,top,street,lod,true)
  for(const x of gables){
    gable(f,x,top-.213,step*1.196,1.624,.681,lod)
    f.box(x,top-.317,step*1.11,.212,.676,.74,oat)
    if(lod<2)for(const s of [-1,1])f.box(x+s*step*.399,top-7.29,.233,7.139,.191,.234,light)
  }
  if(!west){
    const x=step*1.5
    gable(f,x,top-.029,step*3.139,2.267,1.013,lod)
    for(const i of [0,1,2,3])order(f,step*(.13+i*.917),top-7.31,6.803,.64,lod,true,.745)
    f.box(x,top-.495,step*3.143,.471,1.058,1.103,trim,true)
    f.box(x,top-7.762,step*3.08,.364,.942,1.023,trim,true)
  }
  for(let i=0;i<n;i++){
    const x=(i+.5)*step,grade=street(x)
    const bay=gables.some(g=>Math.abs(x-g)<step*.33)
    const portico=!west&&i<3
    const repeat=west?i%5:(i+2)%5
    if(repeat===3&&!portico&&i<n-1)pairedColumns(f,x+step/2,step,top,lod)
    if(!(west&&i<3)&&!shops.some(s=>Math.abs(x-s.center)<s.width*.5+step*.467)){
      f.box(x,grade-.782,step,1.38,.119,.151,0x805e46)
      const sill=grade+.557,openingTop=Math.min(grade+3.176,ledge-.278)
      f.pane(x,sill,step-.61,openingTop-sill,.172,7+i%4,0xa6a8a1)
      f.panel(x,openingTop,step,.485,.186,0x695448)
      if(ledge-openingTop>1.398)opening(f,x,openingTop+.625,1.677,Math.min(1.485,ledge-openingTop-.866),i,lod)
      if(lod<2)f.box(x,openingTop-.433,step-.52,.087,.284,.269,metal)
    }
    for(let j=0;j<4;j++){
      const level=top-14.849+j*3.528
      const balconyDoor=portico?j===3:bay&&j>=2||repeat===3&&j===2||repeat===4&&j===1
      const seed=7*i+j*2
      const sill=level+(balconyDoor?.123:.739)
      opening(f,x,sill,balconyDoor?1.688:1.431,balconyDoor?2.463:1.93,seed,lod,j===3)
      if(balconyDoor){
        if(portico)railing(f,x,level+.141,step-.869,.817,.908,lod)
        else balcony(f,x,level+.127,2.272,j===3?'open':repeat===3?'white':i%2?'panoramic':'brown',lod)
      }else if(!lod&&j===2&&i%5===1)condenser(f,x+1.289,sill-.396)
      if(lod===0&&j===3&&i%5===4)ring(f,x,sill-.529,.185,.149,.111,trim)
    }
  }
}

export function theatre(f:Face,section:TheatreSection,shops:Frontage[],lod:Lod,height:Elevation){
  const {top,at}=section,w=f.length,m=w/2
  const street=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  f.panel(m,top-25,w,17.48,.021,amber,f.batches.stucco,3.615,.829)
  f.panel(m,top-7.531,w,7.545,.022,oat,f.batches.stucco,3.381,.875)
  for(const h of [top-7.561,top-.23])moulding(f,m,h,w,h>top-1,lod)
  if(lod<2){
    for(let y=top-14.93;y<top-7.935;y+=.543)f.panel(m,y,w,.018,.036,0xc2916b)
    if(!lod)for(let i=0;i<w-3;i+=4.57)f.patina(i+1.721,top-8.619,2.77,.804,.039,1)
  }
  if(at===1){uphillEnd(f,top,lod);timber(f,w,top,street,lod,false)}
  else if(at===11)stairEnd(f,top,lod)
  else if(at===0||at===12)streetWing(f,section,shops,street,lod)
  else{
    // The two short walls turn into the recessed cinema arcade.
    for(const sign of [-1,1])for(let j=0;j<4;j++)
      opening(f,m+sign*w*.22,top-14.089+j*3.521,1.448,2.007,j+5,lod)
    f.panel(m,top-24,w,8.873,.083,0x85664b,f.batches.basement)
  }
  if(lod===0){
    const x=at===0?.182:at===12?w-.373:at===1?.31:undefined
    if(x!==undefined)downspout(f,x,top+.101,height,'zinc',true,top-7.561)
    if(w>40)for(const u of [.305,.729])downspout(f,w*u,top+.188,height,'grey',true,top-7.561)
  }
}
