import {drumBase,storeyHeight} from './towerProfile.ts'
import {northReturn,squareElevation} from './poliakWing.ts'
import {towerSide} from './poliakTower.ts'
import {lantern} from './poliakCrown.ts'
import type {Elevation,Point} from './types.ts'
import type {Frontage} from './storefronts.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import {roundPane} from './fanlight.ts'
import {strip} from './fittings.ts'
import {gallery} from './gallery214.ts'
import type {Tower} from './aprilPlan.ts'

type Lod=0|1|2
const limestone=0xeacfa8,stone=0xc6a482,cream=0xffeac9,iron=0x3e3734
const shadow=0x826759

export function curve(f:Face,x:number,y:number,r:number,d:number,width:number,col:number,start=0,end=Math.PI) {
  for(let i=0;i<12;i++){
    const a=start+i*(end-start)/12,b=start+(i+1)*(end-start)/12
    strip(f,x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),d,width,col)
  }
}

export function balcony(f:Face,x:number,y:number,w:number,glass:boolean,lod:Lod) {
  f.box(x,y-.21,w+.23,.21,1.12,1.18,stone)
  if(glass){
    f.box(x,y,w,2.83,1,1.04,0xb3a998)
    f.pane(x,y+.92,w-.11,1.8,1.025,1)
    f.box(x,y+2.81,w+.24,.13,1.13,1.17,0x725247)
    f.box(x,y+.81,w+.05,.08,1.08,.11,0x635a4f)
    if(lod===0)for(let i=-6;i<=6;i++)f.panel(x+i*w/14,y,.018,.81,1.026,0x8d837e)
  }else{
    for(const v of [.11,.88,1])f.box(x,y+v,w,.044,1.06,.072,iron,true)
    if(lod!==2){
      for(let i=-7;i<=7;i++)f.panel(x+i*w/14,y,.043,1.01,1.04,iron)
      for(const u of [-w/2,w/2]){
        f.box(x+u,y+.98,.059,.059,1.06,1.1,iron,true)
        for(const p of [.21,.44,.67,.89])f.box(x+u,y,.038,1,p,.038,iron,true)
      }
    }
  }
  if(lod!==2)for(const u of [-w*.33,w*.33]){
    f.box(x+u,y-.39,.24,.19,.84,.93,0xb5a18d)
    f.box(x+u,y-.51,.21,.12,.45,.56,0xc5ab92)
  }
}

function pilaster(f:Face,x:number,y:number,h:number,w:number,lod:Lod){
  f.box(x,y,w,h,.364,.391,limestone)
  f.box(x,y,w+.26,.35,.45,.48,stone)
  f.box(x,y+h-.28,w+.23,.23,.46,.515,stone)
  f.box(x,y+h-.117,w+.49,.17,.53,.578,cream)
  if(lod!==0)return
  for(const sign of [-1,1]){
    f.panel(x+sign*(w/2-.06),y+.39,.047,h-.786,.373,0xc8b69d)
    curve(f,x+sign*.29,y+h-.37,.127,.499,.088,cream,0,Math.PI*2)
  }
}

export function twin(t:Tower,b:Batches,elevation:Elevation,lod:Lod){
  const rise=storeyHeight(t),y=elevation(...t.center)
  const [a,c]=t.foot
  for(let i=0;i<4;i++)towerSide(new Face(t.foot[(i+1)%4],t.foot[i],b),y,t,i,rise,lod,elevation)
  lantern(b,t.center,y+drumBase,Math.atan2(a[1]-c[1],a[0]-c[0])+Math.PI/8,lod,t.number==='214')
}


export function arch(f:Face,x:number,y:number,w:number,h:number,idx:number,lod:Lod) {
  const r=w/2
  f.pane(x,y,w,h,.072,idx%12)
  roundPane(f,x,y+h,r,0,.074,idx,lod===2?6:12,0xdddde0)
  curve(f,x,y+h,r+.1,.106,.18,cream)
  if(lod!==2){
    f.box(x,y+h,w,.077,.147,.15,limestone)
    for(const sign of [-1,1]){
      f.box(x+sign*(r+.11),y,.19,h,.161,.22,limestone)
      strip(f,x,y+h,x+sign*r*.75,y+h+r*.665,.105,.046,0xc7b59f)
    }
  }
}

// The arch above the driveway connects to the tower, but the covered
// passage must remain open below. The driveable gap follows the OSM walls.
export function flower(f:Face,x:number,y:number,d:number,r:number,lod:Lod){
  curve(f,x,y,r,d,r*.23,cream,0,2*Math.PI)
  if(lod===2)return
  curve(f,x,y,r*.77,d+.016,r*.17,shadow,0,2*Math.PI)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    strip(f,x,y,x+r*.73*Math.cos(a),y+r*.73*Math.sin(a),d+.042,r*.23,0xd2b290)
  }
  curve(f,x,y,r*.17,d+.049,r*.23,cream,0,2*Math.PI)
}

export function squareWing(id:number,edge:number,f:Face,y:number,top:number,shops:Frontage[],lod:Lod,height:Elevation){
  const north=id===87150230
  if(!north&&id!==91461846)return false
  const long=edge===(north?0:2)
  if(north&&edge===5){northReturn(f,y,top,lod);return true}
  if(!long&&edge!==1)return false
  if(north&&long)gallery(f.batches,y,lod,arch,flower)
  squareElevation(f,y,top,shops,lod,north,long,height,arch)
  return true
}

// The tall spire beyond the bridge is a separate landmark. Its shaft is
// recessed into the corner roof, with three openings per side and four urns.
export function spire(b:Batches,y:number,lod:Lod) {
  const corner=(i:number):Point=>[-252+6.14*Math.cos(-.1-i*Math.PI/2),-697+6.14*Math.sin(-.1-i*Math.PI/2)]
  for(let i=0;i<4;i++){
    const f=new Face(corner(i),corner(i+1),b),m=f.length/2
    f.panel(m,y+18.72,2*m,12.53,0,0xedc69f,b.stucco,2.8,.82)
    f.pane(m+1.79,y+26.07,.7,1.41,.041,2)
    for(const v of [29.14,30.56,37.62,38.5,39.09]){
      const d=v>38?1.2:.518
      f.box(m,y+v,2*(m+d),.41,d,d+.4,v===37.62?stone:cream)
    }
    for(const s of [-1,0,1]){
      f.panel(m+s*2.32,y+31.21,1.99,6.42,0,0x47352f)
      arch(f,m+s*2.32,y+31.85,1.83,3.41,2,lod)
    }
    for(const s of [-1.5,-.5,.5,1.5]){
      pilaster(f,m+s*2.32,y+31.21,6.41,.49,lod)
    }
    if(lod!==2)for(let j=0;j<15;j++)f.box(.59*j,y+38.06,.239,.357,.77,1.09,stone)
    f.box(m,y+39.41,2*m,.26,0,2*m,0x978f81,true)
    f.box(m,y+39.65,4.16,1.18,-m+2.08,3.91,stone,true)
    f.box(0,y+39.47,.65,1.59,.39,.71,cream,true)
    f.box(0,y+41,.38,.64,.22,.49,0xa99576,true)
    const tier=(t:number,side:number):Vertex=>[m+side*2.2*(1-t),y+40.79+t*11.69,-m+2.2*(1-t)]
    for(let j=0;j<10;j++){
      const t=j/10,u=(j+1)/10
      f.poly(tier(t,-1),tier(t,1),tier(u,1),tier(u,-1),j%2?0x70524a:0x513d37)
      if(lod!==2)strip(f,tier(t,-1)[0],tier(t,-1)[1],tier(t,1)[0],tier(t,1)[1],tier(t,1)[2]+.08,.102,iron)
    }
    if(i===0)f.box(m,y+52.39,.137,3.06,-m+.07,.137,0x7a5a39,true)
  }
}
