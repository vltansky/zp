import {drumBase} from './towerProfile.ts'
import type {Elevation} from './types.ts'
import type {Tower} from './aprilPlan.ts'
import type {Face} from './masonry.ts'
import {condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import {towerRear} from './polyakYards.ts'
import {towerRoof} from './poliakCrown.ts'
import {type Lod,balcony,cornice,light,opening,order,plaster,rail,ring,stone} from './poliakStone.ts'

const grade=(f:Face,x:number,height:Elevation)=>height(f.x+f.u*x,f.z+f.v*x)

function plinth(f:Face,y:number,x:number,w:number,to:number,lod:Lod){
  if(w<.05)return
  f.panel(x,y-1.63,w,to-y+1.63,.085,0x8e8279,f.batches.basement,2.17,.49)
  if(lod!==0)return
  f.box(x,to-.068,w,.062,.132,.068,0x635953)
  const count=Math.ceil(w/.935)
  for(let i=1;i<count;i++)f.panel(x+w*(i/count-.5),y-.777,.018,to-y+.7,.098,0x564e49)
  f.patina(x,to-.81,w,.756,.102,1)
}

// A dark strip with two round marks runs up to the angled passage. The
// lettering follows the 2015 photo, without copying an image into the atlas.
function mark(f:Face,x:number,y:number,lod:Lod){
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,b=(i+1)*Math.PI/10
    f.poly([x,y,.431],[x+.776*Math.cos(a),y+.776*Math.sin(a),.431],
      [x+.776*Math.cos(b),y+.776*Math.sin(b),.431],[x,y,.431],0x245642)
  }
  ring(f,x,y,.752,.443,.052,0xadab95,Math.PI*2,20)
  if(lod!==0)return
  // The two round signs have a flowering tree above a short name.
  ring(f,x,y,.672,.454,.018,plaster,Math.PI*2,20)
  f.text('МʼЯСНА ВЕСНА',x,y-.386,.124,.464,0xe1c7af)
  f.panel(x,y-.195,.049,.525,.466,0xc9ae8a)
  for(let i=-2;i<=2;i++){
    const dx=.153*i,h=y+.376-.053*i*i
    strip(f,x,y-.091,x+dx,h,.475,.034,0xb89b81)
    for(const v of [-1,1])ring(f,x+dx+v*.054,h+.051*v,.09,.492,.095,0xc98394,Math.PI*2,6)
  }
}

function shop(f:Face,y:number,height:Elevation,lod:Lod){
  const start=.11,end=14.115,m=(start+end)/2,top=y+3.27
  const bays=[[4.378,1.765],[8.022,1.481],[11.784,1.565]]
  let last=start
  for(const [i,[x,w]] of bays.entries()){
    const foot=grade(f,x,height)+.043,sill=i===0?foot:foot+.473
    const next=x-w/2
    plinth(f,y,(last+next)/2,next-last,grade(f,(last+next)/2,height)+.233,lod)
    if(i!==0)plinth(f,y,x,w,sill,lod)
    f.box(x,sill-.04,w+.243,top-sill+.08,.124,.139,0xb9ae9d)
    f.pane(x,sill,w,top-sill,.143,i===0?12:i+1,0xb6b5a7)
    last=x+w/2
    if(lod===2)continue
    f.box(x,top-.513,w+.057,.111,.227,.126,light)
    f.box(x,top-.404,w-.08,.363,.18,.067,0xaea79c)
    if(i===2&&lod===0){
      f.panel(x,sill+.129,w-.168,1.566,.169,0xbd5d74)
      f.panel(x-.231,sill+.798,w-.63,.733,.179,0x578470)
      for(let j=0;j<4;j++)strip(f,x-.674+j*.294,sill+.161,x-.291+j*.294,sill+.627,.181,.158,0xdda4a4)
    }
    for(const sign of [-1,1])f.box(x+sign*(w+.104)/2,sill,.11,top-sill,.248,.137,plaster)
    if(i!==0)f.box(x,sill-.094,w+.319,.113,.289,.212,light)
    else{
      for(let j=0;j<7;j++)f.panel(x,top-.91+j*.056,w-.06,.047,.176,0xb5aea7)
      f.box(x,foot-.101,w+.21,.101,.42,.464,0x7b7166)
      f.box(x+.428,foot+.89,.045,.373,.239,.097,0xb8baba)
    }
  }
  plinth(f,y,(last+end)/2,end-last,grade(f,end-.42,height)+.23,lod)
  f.box(m,top-.086,end-start,.926,.379,.401,0x1f544b)
  f.box(m,top+.829,end-start+.037,.072,.406,.458,0x597763)
  f.text('ТІЛЬКИ СВІЖЕ МʼЯСО',m+.209,top+.139,.509,.424,0xbb3936)
  for(const x of [2.106,11.488])mark(f,x,top+.372,lod)
  if(lod===0){
    f.patina(1.704,y+1.059,2.27,1.21,.038,2)
    f.panel(1.552,y+1.318,1.743,.772,.059,0x858386)
    f.panel(1.375,y+1.047,.472,.73,.064,0x858386)
  }
}

function shuttered(f:Face,y:number,height:Elevation,lod:Lod){
  const start=5.79,end=f.length
  let last=start
  for(const [i,[x,w]] of [[6.87,1.54],[9.23,1.65],[12.886,1.743]].entries()){
    const foot=grade(f,x,height)+.045,sill=i<2?foot+.78:foot
    const next=x-w/2
    plinth(f,y,(last+next)/2,next-last,grade(f,(last+next)/2,height)+.16,lod)
    if(i<2)plinth(f,y,x,w,foot+.102,lod)
    last=x+w/2
    const h=y+2.95-sill
    f.box(x,sill,w+.181,h,.129,.139,0x796f66)
    f.panel(x,sill+.054,w-.056,h-.131,.158,0xb5b4ad)
    if(lod===2)continue
    for(const s of [-1,1])f.box(x+s*(w+.024)/2,sill,.116,h,.209,.131,plaster)
    f.box(x,y+2.819,w+.32,.168,.247,.149,light)
    if(i<2)f.box(x,sill-.145,w+.33,.148,.267,.215,plaster)
    if(lod===0)for(let j=.142;j<h-.094;j+=.079)f.panel(x,sill+j,w-.056,.014,.166,0x898987)
  }
  plinth(f,y,(last+end)/2,end-last,grade(f,end-.33,height)+.17,lod)
  f.box(14.456,y+2.27,.767,.475,.125,.091,0x283661)
  f.text('214',14.456,y+2.342,.283,.138,0xeee9d8)
}

function ground(f:Face,y:number,t:Tower,side:number,lod:Lod,height:Elevation){
  const north=t.number==='214',w=f.length
  if(!side){
    if(north)shuttered(f,y,height,lod)
    else shop(f,y,height,lod)
    return
  }
  if(!north&&side===3)return towerRear(f,y,height,lod)
  if(!north&&side===2)return
  plinth(f,y,w/2,w,y+.127,lod)
  for(const k of [-1,0,1]){
    const x=w*(.5+.249*k),foot=grade(f,x,height)+.053
    const mid=k===0
    const sill=mid?foot:Math.max(foot+.44,y+.31)
    const h=y+2.91-sill
    f.box(x,sill,2.08,h,.124,.139,stone)
    f.pane(x,sill+.016,1.852,h-.082,.153,mid?13:north?4:9)
    if(lod===2)continue
    f.box(x,y+2.891,2.302,.131,.233,.258,plaster)
    for(const s of [-1,1])f.box(x+s*.981,sill,.115,h,.206,.187,light)
    if(!mid)f.box(x,sill-.114,2.291,.107,.276,.252,plaster)
  }
}

function archedHead(f:Face,x:number,y:number,lod:Lod){
  ring(f,x,y,.724,.119,.094,0x8d7c69,Math.PI)
  if(lod===2)return
  ring(f,x,y,.671,.138,.065,light,Math.PI)
  f.panel(x,y-.061,1.673,.094,.147,plaster)
}

// The two houses have different blind bays at their junctions. Keep all
// upper tiers on the tower's structural grid, independent of the shops.
function storeys(f:Face,y:number,t:Tower,side:number,rise:number,lod:Lod){
  const north=t.number==='214',w=f.length,wide=side%2===1
  const m=w*.5
  for(let j=1;j<t.storeys;j++){
    const attached=!side&&j<4
    const x0=attached?(north?10.36:7.696):m
    const spacing=attached?(north?3.087:3.869):w*(wide?.264:.228)
    for(const k of [-1,0,1]){
      const x=x0+k*spacing
      if(north&&!side&&j<5&&x<5.8)continue
      if(!north&&side===2&&j<5&&k<=0)continue
      const seed=(side*19+(k+1)*7+j*3+Number(north))%12
      const balconyDoor=!wide&&!k&&(j===3||j===7)||wide&&k!==0&&(j===3||j===5||j===7)
      const stair=wide&&!k
      const floor=y+rise*j+(j===7?.094:j>=4?.186:.305)
      const width=stair?.934:balconyDoor?1.746:1.438
      const overGallery=north&&!side&&j===5&&k===-1
      const sill=overGallery?y+19.414:balconyDoor?floor+.086:floor+(stair?.564:.744)
      const h=overGallery?rise*6-19.967:balconyDoor?2.293:stair?1.669:1.862
      opening(f,x,sill,width,h,seed,lod,j===7&&!wide&&!k)
      if(!k&&j===4&&(!wide||side===3))archedHead(f,x,sill+h+.09,lod)
      if(!k&&stair&&j===7){
        const lower=y+rise*6+2.26
        f.panel(x,lower,width+.032,sill-lower,.096,0x5b524f)
        f.pane(x,lower,width,sill-lower,.123,0,0xb3b1a3)
      }
      if(balconyDoor){
        const style=!north&&side===3&&k<0&&j===3?'white':!north&&!side&&j===3?'splayed':!north&&side===1&&j===3?'brown':'open'
        balcony(f,x,floor,wide?2.433:2.596,style,lod)
        if(lod!==2&&wide&&j===3&&k===1){
          for(const s of [-1,1])strip(f,x+s*1.29,floor+2.72,x+s*1.29,floor+1.98,1.169,.045,rail)
          f.box(x,floor+2.676,2.72,.089,1.297,1.32,0x8b7360,true)
        }
      }
      if(lod===0&&!north&&!side&&k===-1&&(j===2||j===5))condenser(f,x-.29,sill-.698)
      if(lod===0&&!balconyDoor&&j>1&&j<7&&!stair&&(seed===5||j===2&&!side&&k===0)){
        condenser(f,x+.479,sill-.694)
      }
      if(lod!==2&&j===7&&(!wide?!k:k)){
        f.box(x,floor+2.623,1.484,.456,.135,.151,stone)
        f.panel(x,floor+2.652,1.36,.375,.143,light)
        if(lod===0)for(const s of [-1,0,1])ring(f,x+s*.397,floor+2.835,.106,.151,.049,stone,2*Math.PI,8)
      }
    }
  }
}

export function towerSide(f:Face,y:number,t:Tower,side:number,rise:number,lod:Lod,elevation:Elevation){
  const w=f.length,m=w/2,top=y+t.storeys*rise,north=t.number==='214'
  f.panel(m,y-1.672,w,5.183,.024,north?0xeacf9e:0xa79e92,f.batches.stucco,2.2,.53)
  // On the yard side the 2020 photographs expose unrendered silicate
  // brick. Keep the street plaster on its separate night-light material.
  const rear=!north&&side===3
  f.panel(m,y+3.51,w,top-y-3.509,.025,rear?0xf4e5cf:north?0xe7ceaa:0xdbc6a9,
    rear?f.batches.brick:f.batches.stucco,rear?2.55:3.26,.826)
  f.box(m,y+3.483,w+.067,.117,.095,.145,0xcbbb9f)
  for(const level of [4,6,8]){
    const v=y+level*rise
    cornice(f,v,lod,level===8)
    f.box(m,v-.478,w+.24,.226,.162,.242,plaster)
    if(lod===0)f.patina(m,v-.967,w,.454,.037,level===4?1:0)
  }
  for(const s of [-1,1]){
    const x=m+s*(m-.496)
    if(side!==0||s!==(north?-1:1))f.box(x,y-.933,.948,rise*4+.49,.124,.163,0xd5c5ae)
    for(const level of [4,6]){
      const base=y+level*rise+.278
      const outer=m+s*(m-.775)
      if(level===6||side!==0||s!==(north?-1:1))order(f,outer,base,rise*2-.739,.851,lod,level===6)
      order(f,m+s*m*.328,base,rise*2-.739,.596,lod,level===6)
    }
  }
  ground(f,y,t,side,lod,elevation)
  storeys(f,y,t,side,rise,lod)
  if(lod===0&&!north&&!side)downspout(f,.629,top+.297,elevation,'zinc',true,y+6*rise)
  if(lod===0&&rear){
    condenser(f,3.88,y+17.091)
    condenser(f,6.12,y+18.736)
    strip(f,3.62,y+16.951,6.271,y+18.688,.177,.038,rail)
  }
  if(lod===0&&(side===1||side===3)){
    for(const x of [.212,w-.218])downspout(f,x,top+.299,elevation,'zinc',true,y+6*rise)
  }
  towerRoof(f,top,y+drumBase,t.center,lod)
}
