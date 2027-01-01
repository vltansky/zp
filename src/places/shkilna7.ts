import {apartmentBalcony} from '../balcony.ts'
import {markDoor} from '../doorways.ts'
import {condenser,opening} from '../fittings.ts'
import {Face,hash} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'
import {reach,shkilna7,shops,stairs,streetEdge} from './scenery/shkilnaPlan.ts'

const skirts=[0xc9c5b8,0x8f9a92,0x6d5043,0xb0aca2,0x79887c,0xd6d2c4],frames=[0xe8e6df,0x6b4a3a,0xe8e6df,0x8a857c]
// Two balconies in three were glazed by 2015, each with its own cladding.
const glazed=(seed:number)=>({enclosed:hash(seed*17+5)>.34,
  skirt:skirts[Math.floor(hash(seed*7+1)*skirts.length)],frame:frames[Math.floor(hash(seed*3+9)*frames.length)]})

// Bare blocks with visible joints, a dark red plinth and brown glazed stair
// strips over the street doors. Sources and estimates: docs/places/shkilna.md.
const wall=0xdccbb6,joint=0x9d9388,plinth=0x6b3d37,frame=0x5a3d33,door=0x4f2620,
  chimney=0x86563f,cornice=0x9c9184,roof=0x6b625b
// The terrain grid humps by two metres along this wall. The plinth absorbs it.
const floors=5,rise=2.98,raised=1.35

// Offsets from a stair towards its pair and away from it.
const inner={windows:[2.75],balcony:5.5},outer={windows:[2.75,8.7],balcony:5.9}

interface Bay {x:number;kind:'window'|'balcony';seed:number}
function bays(){
  const list:Bay[]=[]
  stairs.forEach((s,i)=>{
    const towards=i%2?-1:1
    for(const [side,part] of [[towards,inner],[-towards,outer]] as const){
      for(const w of part.windows)list.push({x:s+side*w,kind:'window',seed:i*7+Math.round(w)+side})
      list.push({x:s+side*part.balcony,kind:'balcony',seed:i*11+side*3})
    }
  })
  return list
}
const plan=bays()

function shell(f:Face,y:number,bottom:number,top:number,lod:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+raised-bottom,0,plinth,b.basement,1.6)
  f.panel(w/2,y+raised,w,top-y-raised,0,wall,b.paint,3.4)
  f.box(w/2,top-.16,w+.7,.22,.42,.6,cornice)
  if(lod===2)return
  for(let k=0;k<floors;k++){
    const floor=y+raised+k*rise
    if(k)f.panel(w/2,floor-.02,w,.04,.012,joint)
    f.panel(w/2,floor+2.42,w,.03,.012,joint)
  }
}

function window(f:Face,x:number,y:number,w:number,seed:number,lod:number){
  if(lod===2)f.pane(x,y,w,1.45,.03,Math.abs(seed)%12)
  else opening(f,x,y,w,1.45,Math.abs(seed),lod===0)
}

// Four brown bars across dark glass on every upper floor, as on the photos.
function strip(f:Face,x:number,floor:number,lod:number){
  const w=1.45,h=2.1,base=floor+.28
  f.panel(x,base-.06,w+.12,h+.12,.02,frame)
  f.panel(x,base,w,h,.045,0x4b5452)
  if(lod===2)return
  for(let i=0;i<=4;i++)f.box(x,base+i*h/4-.035,w+.08,.07,.1,.09,frame)
}

function stairDoor(f:Face,x:number,grade:number,ceiling:number,lod:number){
  markDoor(f,'stair',x,grade)
  f.panel(x,grade-.1,1.72,ceiling-grade+.1,.02,frame)
  f.pane(x,grade+2.2,1.5,Math.max(.3,ceiling-grade-2.32),.04,5,0xc3cbc8)
  f.box(x,grade,1.56,2.12,.07,.08,door)
  if(lod)return
  f.panel(x,grade,.03,2.12,.08,0x2c1512)
  for(const s of [-1,1])for(const [v,h] of [[.18,.62],[.98,.92]])f.panel(x+s*.38,grade+v,.5,h,.08,0x43201b)
  f.box(x+.12,grade+1,.04,.2,.13,.06,0x34302c)
}

function pavilion(f:Face,x:(s:number)=>number,shop:typeof shops[number],floor:number,grade:number,lod:number){
  const width=shop.to-shop.from,at=x((shop.from+shop.to)/2),d=reach.shop,entry=x(shop.steps)
  f.box(at,grade-.5,width,floor-grade+.5,d,d+.02,shop.base)
  f.box(at,floor,width-.1,2.55,d-.12,d-.1,0x4a4038)
  const n=Math.round(width/1.35),pane=(width-.3)/n
  for(let i=0;i<n;i++){
    const u=at+(i-(n-1)/2)*pane
    if(lod===2)f.pane(u,floor+.12,pane-.1,2.25,d-.1,5)
    else displayGlass(f,u,floor+.12,pane-.1,2.25,interiors.indexOf(shop.goods),undefined,false,d-.1)
  }
  f.box(at,floor+2.4,width+.1,.62,d+.06,d+.08,shop.fascia)
  if(shop.name&&lod<2)f.text(shop.name,at,floor+2.48,.46,d+.09,0xf4efe2)
  markDoor(f,'shop',entry,floor,{name:shop.name})
  // Open flight down to the pavement with a rail on both sides.
  const count=Math.max(2,Math.min(7,Math.round((floor-grade)/.17)))
  if(lod<2)for(let i=0;i<count;i++){
    const run=reach.steps*(i+1)/count
    f.box(entry,grade-.3,reach.stepWidth,(floor-grade)*(1-i/count)+.3,d+run,run+.02,0xb9b3a8)
  }
  if(lod===0)for(const s of [-1,1])for(const [out,drop] of [[d+.1,0],[d+reach.steps,floor-grade]])
    f.box(entry+s*reach.stepWidth/2,floor-drop,.045,.95,out,.045,0x9a9d9c,true)
}

function street(f:Face,y:number,top:number,elevation:Elevation,lod:number){
  const w=f.length,forward=f.u>0,x=(s:number)=>forward?s:w-s
  const grade=(u:number)=>elevation(f.x+u*f.u,f.z+u*f.v)
  const covered=(s:number)=>shops.some(p=>s>p.from-.8&&s<p.to+.8)
  for(const {x:s,kind,seed} of plan)for(let k=0;k<floors;k++){
    const floor=y+raised+k*rise,u=x(s)
    if(k===0&&covered(s))continue
    if(kind==='balcony'&&k)apartmentBalcony(f,u,floor,2.9,rise,Math.abs(seed*5+k*13),lod===0,true,glazed(seed*5+k*13))
    else window(f,u,floor+.9,kind==='balcony'?1.95:1.3,seed+k*5,lod)
    if(lod<2&&kind==='window'&&k&&hash(seed*31+k)>.78)condenser(f,u+1.05,floor+.7,lod===0)
  }
  stairs.forEach((s,i)=>{
    const u=x(s)
    for(let k=1;k<floors;k++)strip(f,u,y+raised+k*rise,lod)
    stairDoor(f,u,Math.max(grade(u),y-1.2),y+raised+rise-.1,lod)
    // Slim brick vent stacks stand in pairs over each stair.
    for(const side of [-1,1])f.box(u+side*1.2,top-.1,.66,3+.2*(i%2),-1.9,1.5,chimney)
  })
  for(const shop of shops)pavilion(f,x,shop,y+raised,grade(x(shop.steps)),lod)
}

// The yard has not been seen. It repeats the flat rhythm without doors.
function yard(f:Face,y:number,lod:number){
  for(const {x,kind,seed} of plan)for(let k=0;k<floors;k++){
    const floor=y+raised+k*rise
    if(kind==='balcony'&&k)apartmentBalcony(f,x,floor,2.9,rise,Math.abs(seed*3+k*17)+40,lod===0,true,glazed(seed*3+k*17))
    else window(f,x,floor+.9,1.3,seed+k*3+20,lod)
  }
  for(const x of stairs)for(let k=0;k<floors;k++)window(f,x,y+raised+k*rise+.9,1.3,k*3+Math.round(x),lod)
}

export const place:Place={name:'shkilna',buildings:[[shkilna7,{shell:({b,ring,y,bottom,lod,cap,elevation})=>{
  if(ring.length!==4)return false
  const top=y+raised+floors*rise+.35
  const front=streetEdge(ring)
  ring.forEach((a,i)=>{
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b)
    f.setGrade(elevation(...a),elevation(...end),top)
    shell(f,y,bottom,top,lod)
    if(i===front)street(f,y,top,elevation,lod)
    else if(f.length>100)yard(f,y,lod)
    else for(let k=0;k<floors;k++)window(f,f.length*.36,y+raised+k*rise+.9,1.3,i*9+k,lod)
  })
  cap(b,ring,top,roof)
  return true
}}]]}
