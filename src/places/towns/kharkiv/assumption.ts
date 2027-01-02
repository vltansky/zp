import {Face,type Batches} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {column,rake} from '../../../classicalParts.ts'
import {cap} from '../../../roofline.ts'
import {domeCross,domeProfile,halfDisc,turned,type Profile} from '../../../turnedForms.ts'
import {archedPane,blocksOf,points,strips,type Lod,type Strip} from './parts/blocks.ts'
import {compass,hipped} from './parts/roofs.ts'
import {polygon,sides} from './parts/rings.ts'

const WHITE=0xedebe4,TRIM=0xffffff,ROOF=0x6f7175,DOME=0x7e8c99,GOLD=0xd4af37,OPEN=0x2c3236
// OpenStreetMap building:part volumes (ODbL), moved 1 m east onto the game footprint.
const PODIUM=points([28037.8,12774.3,28039.3,12805.7,28019.9,12806.6,28018.4,12775.1])
const CROSS=[28021.8,12781.1,28022,12783.5,28019.7,12783.6,28020.4,12797,28022.8,12796.9,28022.9,12799.3,28036.1,12798.7,28036,12796.3,28038.2,12796.2,28037.6,12782.8,28035.4,12782.9,28035.3,12780.5]
const GIANT=points([28020.9,12784.7,28021,12787.3,28021.5,12795.8,28021.4,12793.3,28037.1,12795.1,28036.9,12792.6,28036.6,12786.6,28036.5,12784,28025.6,12782.1,28023.1,12782.3,28034.2,12781.7,28031.6,12781.9,28034.9,12797.6,28032.3,12797.7,28026.6,12798,28024,12798.1])
const MIDDLE=points([28023.5,12788.1,28023.7,12792.4,28027.3,12795.4,28031.5,12795.2,28034.6,12791.8,28034.4,12787.5,28030.9,12784.4,28026.6,12784.6])
const PORCH:readonly number[]=[12784.8,12788.5,12793.2,12796.9]
const AXIS:Point=[28029.2,12789.9],TURN=-.048
const CHURCH:readonly Point[]=[[28042.28,12779.54],[28041.93,12774.68],[28071.73,12773.16],[28073.3,12803.62],[28044.07,12805.11],[28043.78,12800.99]]
const drums:readonly [Point,number,number,number,number][]=[
  [[28057.8,12789.4],6.5,34,6,45.2],
  [[28049.9,12797.8],3,25.8,2.6,34.8],[[28066,12797.2],3,25.8,2.6,34.8],[[28049.4,12781],3,25.8,2.6,34.8],[[28065.5,12780.5],3,25.8,2.6,34.8],
]
const body=blocksOf([[0,17.5,PODIUM.flat()],[0,20,CHURCH.flat()],[0,12,[28035.9,12801.4,28043.9,12801,28042.3,12779.5,28034.1,12780]]])
let walls:Strip[]|undefined

function windows(f:Face,y:number,w:number,h:number,bay:number,lod:Lod){
  const n=Math.max(1,Math.floor((f.length-.8)/bay))
  for(let i=0;i<n;i++){
    const x=(i+.5)*f.length/n
    if(lod===2)f.panel(x,y,w,h,.05,0x55616a)
    else archedPane(f,x,y,w,h,.06,[1,3,5][i%3],TRIM,lod)
  }
}

// Plain white masonry between flat pilasters, with a base and a full cornice.
function masonry(f:Face,s:Strip,y:number,bottom:number,lod:Lod){
  const low=s.from?y+s.from:bottom,{length}=f
  f.panel(length/2,low,length,y+s.to-low,0,WHITE)
  if(length<2.5)return
  const tall=s.block.top>15
  if(s.from<3)windows(f,y+2.6,1.6,4.6,4.9,lod)
  if(tall&&s.from<10)windows(f,y+10.2,1.5,3.8,4.9,lod)
  if(lod===2)return
  const n=Math.max(1,Math.floor((length-.8)/4.9))
  if(s.from<3)for(let i=0;i<=n;i++)f.box(Math.min(length-.45,Math.max(.45,i*length/n)),bottom,.9,y+s.to-1.4-bottom,.25,.25,TRIM)
  f.box(length/2,y+s.to-1.4,length+.2,.5,.4,.4,TRIM,true)
  f.box(length/2,y+s.to-.45,length+.6,.45,.75,.75,TRIM,true)
  if(s.from<1)f.box(length/2,bottom,length+.1,y+1.2-bottom,.4,.4,0xbdbab2,true)
}

/** Columns on two levels of detail, set by world position. */
function columns(b:Batches,at:readonly Point[],base:number,top:number,r:number,lod:Lod){
  const f=compass(b,AXIS)
  for(const p of at){
    column(b,p,base+.5,top-.9,r,lod===2?6:lod?9:14,TRIM)
    const x=p[0]-f.x,d=p[1]-f.z
    f.box(x,base,r*2.5,.5,d+r*1.25,r*2.5,TRIM,true)
    f.box(x,top-.9,r*2.7,.9,d+r*1.35,r*2.7,TRIM,true)
  }
}

function opening(f:Face,x:number,y:number,w:number,h:number,lod:Lod){
  f.panel(x,y,w,h-w/2,.05,OPEN)
  halfDisc(f,x,y+h-w/2,w/2,.05,OPEN,lod?6:12)
  if(lod===2)return
  halfDisc(f,x,y+h-w/2,w/2+.3,.12,TRIM,lod?6:12,w/2)
  if(!lod)f.box(x,y,w,1.1,.2,.14,TRIM)
}

function gable(f:Face,y:number,w:number,rise:number,d:number,lod:Lod){
  const x=f.length/2
  f.poly([x-w/2,y,d],[x+w/2,y,d],[x,y+rise,d],[x,y+rise,d],WHITE)
  if(lod===2)return
  rake(f,x-w/2-.2,y,x,y+rise,.45,d+.35,.6,TRIM)
  rake(f,x,y+rise,x+w/2+.2,y,.45,d+.35,.6,TRIM)
}

/** Ring moulding of a round or eight-sided tier. */
const ledge=(f:Face,y:number,r:number,h:number,seg:number)=>turned(f,[0,0],[[r-.9,y],[r,y+h*.3],[r,y+h*.8],[r-.25,y+h],[0,y+h+.02]],seg,TRIM)

function belfry(b:Batches,y:number,lod:Lod){
  const f=compass(b,AXIS),seg=lod===2?12:lod?18:28
  // First open tier: a cross plan with paired columns on every arm.
  const tier=blocksOf([[17.4,34.5,CROSS]])[0]
  for(const [i,p] of tier.ring.entries()){
    const s=new Face(p,tier.ring[(i+1)%12],b)
    s.panel(s.length/2,y+17.4,s.length,17.1,0,WHITE)
    if(s.length<9)continue
    opening(s,s.length/2,y+22.3,3.1,9.4,lod)
    s.box(s.length/2,y+34.5,s.length+.9,.7,.9,.9,TRIM,true)
    s.box(s.length/2,y+33.4,s.length+.3,1.1,.5,.5,WHITE,true)
    gable(s,y+35.2,s.length,3.8,.3,lod)
    hippedArm(s,y+35.2,3.8)
  }
  cap(b,tier.ring,y+35,ROOF)
  columns(b,GIANT,y+21.3,y+33.4,.8,lod)
  turned(f,[0,0],[[7,y+35],[7,y+39.2],[6.6,y+39.5],[0,y+39.6]],seg,WHITE)
  // Second tier: eight sides, one column on each corner.
  const octagon=polygon(AXIS,5.3,8,Math.PI/8+TURN)
  for(const [i,s] of sides(b,octagon).entries()){
    s.panel(s.length/2,y+39.4,s.length,10.1,0,WHITE)
    const square=Math.abs(s.u)>.9||Math.abs(s.v)>.9
    if(square){opening(s,s.length/2,y+40.6,2.1,6.6,lod);gable(s,y+49.6,s.length+1,1.9,.75,lod)}
    else if(lod<2)s.box(s.length/2,y+41.5,1.5,5,.12,.12,i%2?TRIM:WHITE)
  }
  columns(b,MIDDLE,y+39.5,y+48.7,.62,lod)
  ledge(f,y+48.6,6.7,1,seg)
  turned(f,[0,0],[[5.1,y+49.5],[5.1,y+52.6],[5.5,y+52.9],[5.5,y+53.3],[0,y+53.3]],seg,WHITE)
  // Third tier: a rotunda with twelve columns.
  const round=polygon(AXIS,4.2,12,Math.PI/12+TURN)
  for(const [i,s] of sides(b,round).entries()){
    s.panel(s.length/2,y+53.2,s.length,8.8,0,WHITE)
    if(i%3===squareSide(round))opening(s,s.length/2,y+54.2,1.45,6.3,lod)
  }
  columns(b,round.map(([x,z]):Point=>[AXIS[0]+(x-AXIS[0])*1.1,AXIS[1]+(z-AXIS[1])*1.1]),y+53.3,y+61.6,.42,lod)
  ledge(f,y+61.5,5.4,.9,seg)
  turned(f,[0,0],[[4.5,y+62.3],[4.5,y+64.8],[5,y+65],[5,y+65.4],[0,y+65.4]],seg,WHITE)
  if(!lod)for(const s of sides(b,polygon(AXIS,4.56,4,Math.PI/4+TURN)).map(s=>new Face([s.x+s.length/2*s.u,s.z+s.length/2*s.v],[s.x+s.length/2*s.u+s.u,s.z+s.length/2*s.v+s.v],b)))disc(s,y+63.6,.55,1.36)
  const onion:Profile=[[4.3,65.3],[5,66.1],[5.2,67.2],[4.8,68.6],[3.6,70],[2.2,71],[1.55,71.9],[1.45,73.4],[1.9,73.8],[1.6,75],[.95,76.4],[.7,78],[1,78.6],[.7,79.7],[.3,81]]
  turned(f,[0,0],onion.map(([r,h]):Profile[number]=>[r,y+h]),seg,GOLD)
  domeCross(f,[0,0],y+80.8,y+89.5,lod===2?6:12,GOLD)
}

const squareSide=(round:readonly Point[])=>{
  for(let i=0;i<3;i++){const p=round[i],q=round[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(Math.abs(q[0]-p[0])/l>.95||Math.abs(q[1]-p[1])/l>.95)return i}
  return 0
}

function disc(f:Face,y:number,r:number,d:number){
  for(let i=0;i<12;i++){const a=i*Math.PI/6,c=a+Math.PI/6;f.poly([0,y,d],[r*Math.cos(a),y+r*Math.sin(a),d],[r*Math.cos(c),y+r*Math.sin(c),d],[r*Math.cos(c),y+r*Math.sin(c),d],OPEN)}
}

// Roof of one arm of the cross, running back from its gable to the round base.
function hippedArm(f:Face,y:number,rise:number){
  const l=f.length
  f.poly([l+.2,y,.3],[l+.2,y,-6],[l/2,y+rise,-6],[l/2,y+rise,.3],ROOF)
  f.poly([-.2,y,-6],[-.2,y,.3],[l/2,y+rise,.3],[l/2,y+rise,-6],ROOF)
}

function church(b:Batches,y:number,lod:Lod){
  for(const [c,r,eave,rise,top] of drums){
    const f=compass(b,c),n=r>4?12:8,seg=lod===2?10:r>4?28:16
    for(const s of sides(b,polygon(c,r,n,Math.PI/n))){
      s.panel(s.length/2,y+18,s.length,eave-18,0,WHITE)
      const h=r>4?5.6:2.8,w=r>4?1.5:.9
      if(lod===2)s.panel(s.length/2,y+eave-h-1.6,w,h,.05,0x55616a)
      else{
        archedPane(s,s.length/2,y+eave-h-1.6,w,h,.06,3,TRIM,lod)
        s.box(s.length/2,y+eave-.9,s.length+.2,.9,.35,.35,TRIM,true)
      }
    }
    const neck=r*.22
    turned(f,[0,0],[[r+.5,y+eave],...domeProfile(r+.1,y+eave+.1,rise,lod===2?3:7,neck)],seg,DOME)
    const at=y+eave+rise-.3,k=r>4?2.5:1.5,high=y+top-at
    turned(f,[0,0],[[k*.5,at],[k*.5,at+high*.22],[k*.75,at+high*.25],[k,at+high*.33],[k*.85,at+high*.42],[k*.35,at+high*.52],[k*.1,at+high*.62]],lod===2?8:16,GOLD)
    domeCross(f,[0,0],at+high*.6,y+top,8,GOLD)
  }
}

function porch(b:Batches,y:number,bottom:number,lod:Lod){
  const f=new Face([28018.45,12782.6],[28018.95,12799.1],b)
  // Runs north to south, so its outward side faces the street on the west.
  const g=f.u*0-f.v<0?f:new Face([28018.95,12799.1],[28018.45,12782.6],b)
  for(const z of PORCH){
    const x=Math.abs(z-g.z)
    g.box(x,bottom,1.7,y+1.4-bottom,1.25,1.3,0xbdbab2)
    g.box(x,y+1.4,1.3,14.4,1.05,1.05,TRIM)
    if(lod<2)g.box(x,y+15.2,1.7,.6,1.25,1.25,TRIM,true)
  }
  g.box(g.length/2,y+15.8,g.length,1.7,1.3,1.3,WHITE,true)
  gable(g,y+17.5,g.length,3.6,1.1,lod)
  hippedArm(g,y+17.5,3.6)
}

export const place:Place={name:'kharkiv-assumption-cathedral',buildings:[
  [181581985,{shell({b,y,bottom,lod}){
    walls??=strips(body)
    for(const s of walls)masonry(new Face(s.a,s.b,b),s,y,bottom,lod)
    for(const {ring,top} of body)cap(b,ring,y+top,ROOF)
    hipped(b,[[28041.9,12774.7],[28071.7,12773.2],[28073.3,12803.6],[28043.6,12805.1]],y+20,3,8,ROOF)
    porch(b,y,bottom,lod)
    belfry(b,y,lod)
    church(b,y,lod)
    return true
  }}],
]}
