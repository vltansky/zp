import {Face,type Batches} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {cap} from '../../../roofline.ts'
import {domeCross,domeProfile,prism,turned,type Axis} from '../../../turnedForms.ts'
import {markDoor} from '../../../doorways.ts'
import {archedPane,outward,points,type Lod} from './parts/blocks.ts'
import {compass,hipped,slope} from './parts/roofs.ts'
import {polygon,sides} from './parts/rings.ts'

const MINT=0xd3dccb,GREEN=0xb4c09c,CREAM=0xe9e5d8,WHITE=0xf3f1ea,STONE=0xe3dccd,GOLD=0xdca52c
const TIER=0x4b5549,TIN=0x486458,SLATE=0x5f6063,BASE=0x77756f,DARK=0x2f3234

// Tier heights are measured on two photographs, from the square and from the
// river, and agree with the published plan to about two metres.
const cathedral=outward(points([27894.34,12580.15,27901.26,12580.22,27907.49,12579.9,27912.1,12578.87,27917.63,12579.64,27923.44,12585.41,27928.45,12586.02,27934.15,12588.04,27934.5,12591.41,27934.09,12594.82,27928.35,12596.26,27923.17,12596.07,27916.28,12600.09,27911.96,12600.39,27907.92,12599.46,27900.22,12599.29,27894.71,12598.62,27892.59,12594.11,27892.59,12584.83]))
const CENTRE:Point=[27913,12589.7]
// The bell tower is missing from the map. Its place is where the two photographs cross.
const TOWER:Point=[27881.6,12592.8]
interface Tower {at:Point;skirt:number;foot:number;r:number;eave:number;drum:number;neck:number;top:number}
const towers:readonly Tower[]=[
  {at:CENTRE,skirt:10.2,foot:18.6,r:6.3,eave:23.6,drum:4,neck:32,top:47},
  {at:[27924,12591],skirt:6.2,foot:16.8,r:3.9,eave:21,drum:2.4,neck:25.6,top:34},
  {at:[27902.4,12589.6],skirt:9.3,foot:16.8,r:3.9,eave:21,drum:2.4,neck:25.6,top:34}
]
const EAVE=15
const turn=Math.PI/8

/** Plaster tier with white corner strips, framed windows and a cornice. */
function tier(b:Batches,ring:readonly Point[],low:number,eave:number,sill:number,w:number,h:number,lod:Lod,wall=MINT){
  for(const f of sides(b,ring)){
    const {length}=f
    f.panel(length/2,low,length,eave-low,0,wall)
    if(length<1)continue
    const n=Math.max(1,Math.floor(length/5))
    for(let i=0;i<n;i++){
      const x=(i+.5)*length/n
      if(length<w+.8)continue
      if(lod===2){f.panel(x,sill,w,h,.06,0x555e62);continue}
      f.panel(x,sill-.3,w+.7,h+.6,.05,WHITE)
      f.pane(x,sill,w,h,.08,5)
      if(!lod){
        f.box(x,sill+h+.3,w+1,.25,.25,.25,WHITE)
        f.poly([x-w/2-.4,sill+h+.55,.12],[x+w/2+.4,sill+h+.55,.12],[x,sill+h+1.25,.12],[x,sill+h+1.25,.12],WHITE)
      }
    }
    if(lod===2)continue
    f.box(length/2,eave-.55,length+.1,.55,.3,.3,WHITE,true)
    if(!lod)for(const x of [.22,length-.22])f.box(x,low,.4,eave-low-.5,.14,.14,WHITE)
  }
}

/** Gilded pear dome: a broad facetted bowl, a glazed lantern, a bud and a cross. */
function pear(f:Face,axis:Axis,r:number,y:number,top:number,lod:Lod){
  const h=top-y,at=(k:number)=>y+h*k
  prism(f,axis,[[r+.25,y],[r+.3,y+.15],...domeProfile(r+.15,y+.2,h*.25,lod===2?2:5,r*.45)],8,turn,GOLD)
  prism(f,axis,[[r*.42,at(.25)],[r*.42,at(.42)]],8,turn,lod===2?GOLD:0x49597e)
  if(lod<2)for(let i=0;i<8;i++){
    const a=turn+i*Math.PI/4
    f.box(axis[0]+r*.43*Math.cos(a),at(.25),r*.11,h*.17,axis[1]+r*.43*Math.sin(a)+r*.05,r*.11,GOLD,true)
  }
  turned(f,axis,[[r*.56,at(.42)],[r*.5,at(.45)],[r*.24,at(.5)],[r*.24,at(.53)],[r*.42,at(.58)],[r*.36,at(.63)],[r*.16,at(.7)],[.07,at(.79)]],lod===2?6:12,GOLD)
  domeCross(f,axis,at(.77),top,lod===2?6:10,GOLD)
}

function bellTower(b:Batches,y:number,bottom:number,lod:Lod){
  const f=compass(b,TOWER),axis:Axis=[0,0],body=polygon(TOWER,6.6,8,turn)
  tier(b,body,bottom,y+17.5,y+11.5,1.7,3.6,lod,WHITE)
  if(lod<2)for(const s of sides(b,body)){
    s.box(s.length/2,y+8.6,s.length,.4,.25,.25,STONE,true)
    archedPane(s,s.length/2,y+3.4,1.3,3,.06,5,STONE,lod)
  }
  cap(b,body,y+17.5,TIER)
  prism(f,axis,[[7,y+17.4],[6,y+18.4],[5,y+19.1]],8,turn,TIER)
  prism(f,axis,[[5.1,y+19],[4.7,y+19.9],[3.9,y+23],[1.5,y+29]],8,turn,GOLD)
  // Four small windows stand out from the gilded tent.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a),p:Point=[TOWER[0]+3.7*c+.8*s,TOWER[1]+3.7*s-.8*c]
    const d=new Face(p,[p[0]-1.6*s,p[1]+1.6*c],b)
    d.box(.8,y+21.2,1.6,2.2,.5,1.6,WHITE,true)
    if(lod<2)d.panel(.8,y+21.6,.7,1.3,.54,DARK)
  }
  prism(f,axis,[[1.1,y+28.4],[1.1,y+31]],8,turn,WHITE)
  onion(f,axis,1.35,y+31,y+38,lod)
}

/** Small onion on a white neck. */
function onion(f:Face,axis:Axis,r:number,y:number,top:number,lod:Lod,col=GOLD){
  turned(f,axis,[[r*.72,y],[r,y+r*.5],[r*.95,y+r],[r*.6,y+r*1.6],[r*.25,y+r*2.1],[.06,y+r*3]],lod===2?6:12,col)
  domeCross(f,axis,y+r*2.9,top,lod===2?6:8,col)
}

/** Ozerianska church: a long hall under a grey hipped roof, three cupolas at each end. */
function church(b:Batches,ring:Point[],y:number,bottom:number,lod:Lod){
  const eave=y+11.5
  for(const f of sides(b,ring)){
    const {length}=f
    f.panel(length/2,bottom,length,eave-bottom,0,CREAM)
    if(lod<2)f.box(length/2,eave-.8,length+.1,.8,.4,.4,WHITE,true)
    if(length<4)continue
    f.panel(length/2,bottom,length,y+1.1-bottom,.08,BASE)
    const n=Math.max(1,Math.floor(length/5.4))
    for(let i=0;i<n;i++)for(const k of [-.85,.85]){
      const x=(i+.5)*length/n+k
      if(lod===2)f.panel(x,y+3.2,1,5,.06,0x555e62)
      else archedPane(f,x,y+3.2,1,5,.08,[1,3,5][i%3],WHITE,lod)
    }
    if(!lod)for(let i=0;i<=n;i++)f.box(Math.min(length-.4,Math.max(.4,i*length/n)),y+1.1,.7,9.6,.2,.2,WHITE)
  }
  cap(b,ring,eave,SLATE)
  hipped(b,outward([[27895.5,12604.5],[27937,12604.5],[27937,12624.2],[27895.5,12624.2]]),eave,4.8,8,SLATE,SLATE,.4)
  for(const x of [27897.5,27934.5])for(const [z,r,foot] of [[12614.2,1.9,22],[12607.4,1.25,18.5],[12621,1.25,18.5]] as const){
    const p:Point=[x,z],f=compass(b,p)
    for(const s of sides(b,polygon(p,r*1.15,4,Math.PI/4))){
      s.panel(s.length/2,eave,s.length,y+foot-3.2-eave,0,WHITE)
      if(!lod)s.box(s.length/2,y+foot-3.5,s.length+.1,.35,.2,.2,STONE,true)
    }
    prism(f,[0,0],[[r*1.15,y+foot-3.2],[r*.62,y+foot-2.3],[r*.58,y+foot-.3],[r*.8,y+foot]],8,turn,WHITE)
    onion(f,[0,0],r,y+foot,y+foot+r*4.3,lod)
  }
}

interface Wing {eave:number;rows:readonly number[];bay:number;high:number}

/** Pale green street front with white rusticated strips and window frames. */
function wing(b:Batches,ring:Point[],y:number,bottom:number,{eave,rows,bay,high}:Wing,lod:Lod,open:(f:Face,x:number)=>boolean=()=>true){
  for(const f of sides(b,ring)){
    const {length}=f,n=Math.max(1,Math.round((length-1.6)/bay)),step=(length-1.6)/n
    f.panel(length/2,bottom,length,y+eave-bottom,0,GREEN)
    f.panel(length/2,bottom,length,y+.8-bottom,.06,BASE)
    if(lod<2){
      f.box(length/2,y+eave-.5,length+.1,.5,.4,.4,STONE,true)
      for(const at of rows.slice(1))f.box(length/2,y+at-.95,length,.3,.16,.16,STONE)
    }
    if(length>3.5)for(let i=0;i<n;i++)for(const at of rows){
      const x=.8+(i+.5)*step
      if(!open(f,x))continue
      if(lod===2){f.panel(x,y+at,1.1,high,.06,0x59666b);continue}
      f.panel(x,y+at-.2,1.6,high+.45,.07,STONE)
      f.pane(x,y+at,1.1,high,.1,[1,3,5,7][(i+rows.indexOf(at))%4])
      if(!lod)f.panel(x,y+at-.75,1.3,.38,.05,STONE)
    }
    if(lod===2||length<6)continue
    const marks=Math.round(length/12)
    for(let i=0;i<=marks;i++){
      const x=Math.min(length-.5,Math.max(.5,.8+Math.round(i*n/marks)*step))
      if(!open(f,x))continue
      f.box(x,y+.8,.75,eave-1.3,.14,.14,STONE)
      if(!lod)for(let h=1.3;h<eave-.8;h+=.5)f.panel(x,y+h,.75,.05,.16,0xb9b2a2)
    }
  }
  cap(b,ring,y+eave,TIN)
}

/** Porch of the single-storey pavilion: columns, pediment and a dark double door. */
function porch(f:Face,x:number,y:number,eave:number,lod:Lod){
  f.box(x,y-.5,5.2,eave+.9,.5,.5,GREEN,true)
  f.box(x,y+eave-.35,5.9,.4,.95,.95,STONE,true)
  f.poly([x-2.9,y+eave+.05,.8],[x+2.9,y+eave+.05,.8],[x,y+eave+1.35,.8],[x,y+eave+1.35,.8],GREEN)
  for(const s of [-1,1]){
    slope(f,[x+s*3.1,y+eave,1],[x,y+eave+1.5,1],[x,y+eave+1.5,-3],[x+s*3.1,y+eave,-3],TIN)
    if(lod===2)continue
    const q=[[x+s*2.95,y+eave+.02,.86],[x,y+eave+1.45,.86],[x,y+eave+1.15,.86],[x+s*2.3,y+eave+.02,.86]] as [number,number,number][]
    if(s>0)q.reverse()
    f.poly(q[3],q[2],q[1],q[0],WHITE)
    turned(f,[x+s*2.1,.75],[[.3,y-.3],[.3,y+.9],[.24,y+1],[.2,y+eave-.5],[.3,y+eave-.35]],lod?6:10,WHITE)
  }
  f.panel(x,y,2.2,3.7,.53,STONE)
  f.panel(x,y,1.7,3.4,.56,DARK)
  if(!lod){
    f.panel(x,y,.06,3.4,.58,0x16181a)
    markDoor(f,'door',x,y)
  }
}

const east=(f:Face)=>f.v< -.9
const south=outward(points([27993.28,12610,27976.25,12610.56,27974.83,12567.1,27988.67,12566.65,27989.6,12595.1,27992.79,12595]))
const end=outward(points([27989.04,12611.66,27989.85,12631.71,27972.93,12632.39,27972.11,12612.35]))
const north=outward(points([27991.35,12558.18,27978.69,12558.41,27978.24,12534.15,27990.9,12533.93]))
const hall=outward(points([27895.91,12625.17,27895.84,12618.47,27893.48,12618.49,27893.35,12606.75,27894.64,12606.74,27894.61,12603.74,27936.82,12603.28,27936.87,12608.38,27939.75,12608.34,27939.85,12618.13,27937.33,12618.16,27937.4,12624.72]))
const DOOR=6.2

export const place:Place={name:'kharkiv-intercession-monastery',buildings:[
  [181581972,{shell({b,y,bottom,lod}){
    tier(b,cathedral,bottom,y+EAVE,y+8.6,1.2,3,lod)
    if(lod<2)for(const f of sides(b,cathedral)){
      f.box(f.length/2,y+6.2,f.length,.35,.25,.25,WHITE,true)
      if(f.length>2.2)f.pane(f.length/2,y+2.4,.9,2,.06,5)
    }
    cap(b,cathedral,y+EAVE,TIER)
    const f=compass(b,CENTRE),seg=lod===2?8:16
    for(const {at,skirt,foot,r,eave,drum,neck,top} of towers){
      const axis:Axis=[at[0]-CENTRE[0],at[1]-CENTRE[1]],mid=(skirt*.72+r*.28)
      prism(f,axis,[[skirt,y+EAVE],[mid+.5,y+EAVE+(foot-EAVE)*.62],[r,y+foot+.2]],seg,turn,TIER)
      tier(b,polygon(at,r,8,turn),y+foot-.6,y+eave,y+foot+1.1,.8,Math.min(2.6,eave-foot-2),lod)
      const shoulder=neck-eave>6?2.9:1.5
      prism(f,axis,[[r+.35,y+eave],[r*.86,y+eave+shoulder*.55],[drum+.05,y+eave+shoulder]],8,turn,TIER)
      tier(b,polygon(at,drum,8,turn),y+eave+shoulder-.5,y+neck,y+eave+shoulder+.9,.65,(neck-eave-shoulder)*.55,lod)
      pear(f,axis,drum,y+neck,y+top,lod)
    }
    turned(f,[27928.4-CENTRE[0],12591.2-CENTRE[1]],[[5.5,y+EAVE],...domeProfile(5.3,y+EAVE+.1,2.1,lod===2?2:4)],seg,TIER)
    bellTower(b,y,Math.min(bottom,y-2)-2,lod)
    return true
  }}],
  [89527704,{shell({b,y,bottom,lod}){church(b,hall,y,bottom,lod);return true}}],
  [182036071,{shell({b,y,bottom,lod}){
    wing(b,south,y,bottom,{eave:8.3,rows:[1.6,5.1],bay:2.7,high:2.1},lod)
    hipped(b,outward([[27989,12567],[27990.4,12610],[27976.25,12610.56],[27974.83,12567.1]]),y+8.3,3.2,0,TIN,GREEN,.5)
    return true
  }}],
  [182035976,{shell({b,y,bottom,lod}){
    wing(b,end,y,bottom,{eave:8.3,rows:[1.6,5.1],bay:2.7,high:2.1},lod)
    hipped(b,outward([[27989.04,12611.66],[27989.85,12631.71],[27972.93,12632.39],[27972.11,12612.35]]),y+8.3,3.2,5,TIN,TIN,.5)
    return true
  }}],
  [181582413,{shell({b,y,bottom,lod}){
    const eave=5.7
    wing(b,north,y,bottom,{eave,rows:[1.6],bay:2.9,high:2.3},lod,(f,x)=>!east(f)||Math.abs(x-(f.length-DOOR))>3)
    hipped(b,north,y+eave,2.9,6,TIN,TIN,.5)
    for(const f of sides(b,north))if(east(f))porch(f,f.length-DOOR,y,eave,lod)
    return true
  }}]
]}
