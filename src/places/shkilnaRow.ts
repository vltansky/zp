import {apartmentBalcony} from '../balcony.ts'
import {markDoor} from '../doorways.ts'
import {condenser,opening} from '../fittings.ts'
import {Face,hash} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Building,Elevation} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {blockFronts,brickRow,type Front,groups,lights,longBlock,panelEnds,pharmacy,rowFronts,stacks,station,tower,trade} from './scenery/shkilnaRowPlan.ts'

// Shops, glazed end walls and signs of Шкільна between Українська and
// Запорізька. The generic brick and panel shells stay, only the openings of
// the walls seen from the street are replaced. Sources: docs/places/shkilna.md.
const white=0xe4e3dc,dark=0x3b3d3b,concrete=0xb1aca1

// The wall between two footprint corners, with metres counted from the first.
function wallOf(c:{building:Building;ring:readonly (readonly [number,number])[];b:Face['batches']},from:number,to:number){
  const {p}=c.building,n=c.ring.length
  for(let i=0;i<n;i++){
    const a=c.ring[i],end=c.ring[(i+1)%n],forward=a===p[from]&&end===p[to]
    if(!forward&&!(a===p[to]&&end===p[from]))continue
    const f=new Face(a as [number,number],end as [number,number],c.b),w=f.length
    return {f,w,x:(s:number)=>forward?s:w-s}
  }
}
const gradeOn=(f:Face,elevation:Elevation)=>(u:number)=>elevation(f.x+u*f.u,f.z+u*f.v)

function front(f:Face,x:(s:number)=>number,shop:Front,grade:(u:number)=>number,ceiling:number,lod:number){
  const width=shop.to-shop.from,at=x((shop.from+shop.to)/2),door=shop.door===undefined?undefined:x(shop.door)
  const level=grade(door??at),low=Math.min(grade(x(shop.from)),grade(x(shop.to)),level)
  const top=Math.max(level+2.9,Math.min(level+3.6,ceiling)),head=top-.68
  f.box(at,low-.3,width,top-low+.3,.2,.2,shop.base)
  const n=Math.max(2,Math.round(width/1.75)),pane=(width-.3)/n,index=interiors.indexOf(shop.goods??'general')
  // The bay nearest to the door carries it.
  const entry=door===undefined?-1:Math.max(0,Math.min(n-1,Math.round((door-at)/pane+(n-1)/2)))
  for(let i=0;i<n;i++){
    const u=at+(i-(n-1)/2)*pane,w=pane-.14
    if(i===entry){
      f.panel(u,level,w,head-level-.06,.215,white)
      f.pane(u,level+.06,w-.3,head-level-.2,.235,5,0xd5dad8)
      if(lod===0)f.box(u+w*.2,level+.95,.04,.32,.29,.05,dark)
      markDoor(f,'shop',u,level,{name:shop.text})
      if(lod<2)f.box(u,level-.25,w+.5,.3,1.05,.86,0x9d988d)
      continue
    }
    const sill=level+.55,h=head-sill-.08
    f.panel(u,sill-.05,w+.06,h+.1,.21,white)
    if(shop.film)f.panel(u,sill,w,h,.228,shop.film[i%shop.film.length])
    else if(lod===2||!shop.goods)f.pane(u,sill,w,h,.228,5)
    else displayGlass(f,u,sill,w,h,index,undefined,false,.228)
  }
  f.box(at,head,width,.68,.34,.36,shop.fascia)
  if(shop.text&&lod<2)f.text(shop.text,at,head+.1,.56,.352,shop.ink??0xf5f0e6)
}

// A band of sashes from slab to slab over a concrete skirt.
function loggia(f:Face,from:number,to:number,floor:number,rise:number,seed:number,lod:number,skirt=concrete){
  const w=to-from,at=(from+to)/2,n=Math.round(w/1.3),pane=w/n,sill=floor+1.08,h=rise-1.32
  // Two flats share the band and glazed it at different times.
  const cut=Math.round(n*(.42+.2*hash(seed)))
  f.box(at,floor-.16,w,1.24,.16,.18,hash(seed*5+2)>.86?0x9babb0:skirt)
  f.panel(at,sill-.02,w,h+.1,.1,dark)
  for(let i=0;i<n;i++){
    const other=i>=cut,open=hash(seed*13+(other?7:3))>.9
    f.pane(from+(i+.5)*pane,sill,pane-.07,h,open?.02:.125,(seed+i*3)%12,hash(seed*3+(other?1:0))>.5?0xe8ebe6:0xb9b1a4)
  }
  if(lod<2)f.box(at,floor+rise-.24,w+.06,.1,.2,.22,0x8f8a80)
}

const panelHooks=(fascia?:number):BuildingHooks=>{
  // Four columns of plain windows were read from the corner of 24.
  const columns=[5.3,8.7,12.2,15.8]
  return {
    facade(c){
      const {building,y,top,elevation,lod}=c,rise=(top-y-.66)/9
      const end=wallOf(c,2,1),side=wallOf(c,2,3)
      if(!end||!side||building.p.length!==4)return false
      const from=Math.min(end.x(1.1),end.x(end.w-.35)),to=Math.max(end.x(1.1),end.x(end.w-.35))
      const seed=building.id%977
      for(let k=fascia===undefined?0:1;k<9;k++)loggia(end.f,from,to,y+k*rise+.1,rise,seed+k*17,lod)
      if(fascia!==undefined)front(end.f,end.x,{from:1.1,to:end.w-.5,door:end.w*.62,fascia,base:0x8f9ba0,goods:'market'},gradeOn(end.f,elevation),y+rise+.05,lod)
      for(const s of columns)for(let k=0;k<9;k++){
        const u=side.x(s),v=y+k*rise+rise*.33,id=seed+Math.round(s)*3+k*5
        if(lod===2)side.f.pane(u,v,1.35,1.5,.03,id%12)
        else opening(side.f,u,v,s===8.7?1.2:1.4,1.5,id,lod===0)
        if(lod<2&&k&&hash(id*7)>.8)condenser(side.f,u-1.15,v-.2,lod===0)
      }
      // Ribbed metal along the parapet.
      for(const {f,w} of [end,side]){
        f.box(w/2,top-.62,w+.16,.5,.1,.12,0x857f74)
        if(lod===0)for(let u=.3;u<w;u+=.42)f.panel(u,top-.62,.05,.5,.108,0x6c675e)
      }
      return false
    }
  }
}
// `covered` has no building argument, so each block closes over its own corners.
function withCover(hooks:BuildingHooks,hidden:(p:Building['p'],x:number,z:number,y:number,elevation:Elevation)=>boolean):BuildingHooks{
  let p:Building['p']|undefined
  return {...hooks,
    facade(c){p=c.building.p;return hooks.facade!(c)},
    covered:(x,z,_w,y,_h,elevation)=>!!p&&hidden(p,x,z,y,elevation)}
}
const panels=[...panelEnds].map(([id,fascia])=>[id,withCover(panelHooks(fascia),(p,x,z)=>{
  if(p.length!==4)return false
  const s=station(p,2,3,x,z)
  return station(p,2,1,x,z)!==undefined||s!==undefined&&s<17.6
})] as const)

const rowHooks=withCover({facade(c){
  const wall=wallOf(c,0,3)
  if(!wall||c.building.p.length!==4)return false
  const {f,w,x}=wall,{y,top,elevation,lod}=c,rise=(top-y-.66)/6,grade=gradeOn(f,elevation)
  const window=(s:number,k:number,wide:number)=>{
    const id=Math.round(s*3)+k*11,v=y+k*rise+rise*.31
    if(lod===2)f.pane(x(s),v,wide,1.5,.03,id%12)
    else opening(f,x(s),v,wide,1.5,id,lod===0)
    if(lod<2&&k&&hash(id*5+1)>.74)condenser(f,x(s)+wide/2+.5,v-.25,lod===0)
  }
  const free=(s:number)=>!rowFronts.some(r=>s>r.from-.9&&s<r.to+.9)
  groups.forEach((centre,g)=>{
    for(const [i,d] of stacks.entries())for(let k=0;k<6;k++){
      const s=centre+d,id=g*41+i*13+k*7
      if(k)apartmentBalcony(f,x(s),y+k*rise+.12,3.3,rise,id,lod===0,true,
        {enclosed:hash(id*17+5)>.12,skirt:[0xcfcac0,0x9aa09c,0xb79a80,0xdedbd2,0x9c8069,0xa7b3ad][Math.floor(hash(id*7+1)*6)],
          frame:[0xe8e6df,0xe8e6df,0x7a5038,0x8a857c][Math.floor(hash(id*3+9)*4)]})
      else if(free(s))window(s,0,1.5)
    }
    for(const [i,d] of lights.entries())for(const s of [centre+d,...g?[]:[centre-d]]){
      if(s<1.6||s>w-1.6)continue
      for(let k=0;k<6;k++)if(k||free(s))window(s,k,i%2?1.55:1.15)
    }
  })
  for(const shop of rowFronts)front(f,x,shop,grade,y+rise+.25,lod)
  return false
}},(p,x,z)=>p.length===4&&station(p,0,3,x,z)!==undefined)

// Trees hide most of 9, so its upper floors keep the generic layout.
const longHooks=withCover({facade(c){
  const wall=wallOf(c,0,3)
  if(!wall||c.building.p.length!==4)return false
  const rise=(c.top-c.y-.66)/5
  for(const shop of blockFronts)front(wall.f,wall.x,shop,gradeOn(wall.f,c.elevation),c.y+rise+.2,c.lod)
  return false
}},(p,x,z,y,elevation)=>{
  const s=p.length===4?station(p,0,3,x,z):undefined
  return s!==undefined&&y<elevation(x,z)+2.4&&blockFronts.some(r=>s>r.from-.9&&s<r.to+.9)
})

const towerHooks=withCover({facade(c){
  const wall=wallOf(c,0,3)
  if(!wall||c.building.p.length!==4)return false
  const {f,w,x}=wall,{y,top,bottom,lod}=c,rise=(top-y-.66)/10
  const from=Math.min(x(3.1),x(9.6)),to=Math.max(x(3.1),x(9.6))
  for(let k=2;k<10;k++)loggia(f,from,to,y+k*rise+.1,rise,k*23+5,lod,0xb09c84)
  // Two lower storeys are rendered grey, with a blue shop panel above the walk.
  f.box(w/2,bottom,w+.3,y+2*rise-bottom,.32,.34,0x7b756b)
  f.box(w/2,y+2*rise-.12,w+.5,.16,.42,.44,0x9a9488)
  for(const s of [2.2,6,9.8])f.pane(x(s),y+.95,2.2,1.5,.34,Math.round(s))
  f.box(x(9.4),y+rise+.35,3.6,1.5,.4,.08,0x2f86b5)
  for(const s of [2.4,5.4])f.pane(x(s),y+rise+.7,1.6,1.4,.34,Math.round(s)+4)
  return false
}},(p,x,z)=>p.length===4&&station(p,0,3,x,z)!==undefined)

const pharmacyHooks=withCover({facade(c){
  const wall=wallOf(c,5,6)
  if(!wall)return false
  const {f,w,x}=wall,{top,bottom,elevation,lod}=c,ground=gradeOn(f,elevation)(w/2),green=0x2b9358
  f.panel(w/2,bottom,w,top-bottom,.03,0xe8ebe9)
  f.box(w/2,bottom,w,ground+.38-bottom,.1,.1,0x6a4440)
  f.box(w/2,top-.42,w+.1,.34,.18,.2,0xd3d6d3)
  // A mapped shop keeps its own bay near five metres.
  for(const s of [1.5,8,13.6,16.8,20.6]){
    f.box(x(s),ground+.55,2.5,2.05,.09,.07,green)
    f.panel(x(s),ground+.72,2.2,1.76,.1,0xf1f3f1)
    if(lod===2)f.pane(x(s),ground+.8,1.75,1.6,.115,5)
    else displayGlass(f,x(s),ground+.8,1.75,1.6,interiors.indexOf('pharmacy'),undefined,false,.115)
  }
  f.box(x(10.6),ground,1.7,2.35,.1,.08,white)
  f.pane(x(10.6),ground+.08,1.35,2.15,.115,5)
  markDoor(f,'shop',x(10.6),ground,{name:'АПТЕКА'})
  for(const s of [11,20.4]){
    f.box(x(s),ground+2.6,4.2,.86,.26,.2,0xf2f2ee)
    if(lod<2)f.text('АПТЕКА',x(s),ground+2.72,.7,.275,0xb5222c)
  }
  return false
}},(p,x,z)=>p.length===8&&station(p,5,6,x,z)!==undefined)

// Two-storey trade house in pale yellow tile with a dark ribbon upstairs.
const tile=0xcdc49c,seam=0xb0a784,pier=0x37342f,clover=0x23794a
const tradeHooks:BuildingHooks={shell(c){
  const {ring,b,y,bottom,top:high,lod,elevation,cap,roof,building}=c
  if(ring.length!==8)return false
  ring.forEach((a,i)=>{
    const end=ring[(i+1)%8],f=new Face(a,end,b),w=f.length
    f.setGrade(elevation(...a),elevation(...end),high)
    f.panel(w/2,bottom,w,high-bottom,0,tile)
    if(lod===0&&w>5){
      for(let v=y+.6;v<high-.2;v+=.3)f.panel(w/2,v,w,.014,.008,seam)
      for(let u=.3;u<w;u+=.3)f.panel(u,bottom,.014,high-bottom,.008,seam)
    }
    f.box(w/2,high-.16,w+.14,.2,.1,.2,0xa29a80)
    if(w<10)return
    const n=Math.floor((w-1.4)/3.35),step=(w-1.4)/n
    f.panel(w/2,y+4.62,w-1.2,2.55,.02,pier)
    for(let j=0;j<n;j++){
      const u=.7+(j+.5)*step
      f.pane(u,y+5.18,step-.95,1.95,.05,(i*5+j*3)%12,0xeceee9)
      // Slatted steel under the sashes.
      if(lod===0)for(let q=0;q<12;q++)f.panel(u-step/2+.6+q*(step-1.1)/11,y+4.62,.05,.5,.045,0x57534a)
      if(lod<2&&hash(i*7+j)>.72)condenser(f,u+.9,y+4.5,lod===0)
    }
    if(a!==building.p[3]&&end!==building.p[3]||w<40){
      for(let j=0;j<n;j++)f.pane(.7+(j+.5)*step,y+1.3,1.7,1.7,.04,(i+j)%12)
    }
  })
  cap(b,ring,high,roof)
  const wall=wallOf(c,3,4)
  if(!wall)return true
  const {f,x}=wall,grade=gradeOn(f,elevation),floor=Math.max(y+.35,grade(x(21.3))+.35)
  const sheet=(from:number,to:number,v:number,h:number,d:number,col:number)=>f.box(x((from+to)/2),v,to-from,h,d,.08,col)
  const text=(t:string,s:number,v:number,h:number,d:number,col:number)=>{if(lod<2)f.text(t,x(s),v,h,d,col)}
  // Dark stone base from the doors to the south-eastern corner.
  sheet(25,45.5,bottom,floor+.75-bottom,.12,0x35393a)
  sheet(25,34.1,floor+.75,3.05,.16,0xb8242a);text('ДЛЯ ВАС',29.6,floor+1.45,1.25,.175,0xf4f1ea);text('ЖІНОЧЕ',28,floor+2.95,.7,.175,0xf4f1ea)
  sheet(34.1,41.7,floor+.75,3.05,.16,0xe6e3dd);text('ВЗУТТЯ',37.6,floor+1.3,1.25,.175,0xb8242a);text('ЧОЛОВІЧЕ',37,floor+2.9,.7,.175,0x4a4545)
  sheet(41.8,45.3,floor+.75,2.7,.16,0xa92a30)
  if(lod<2){
    for(const s of [42.7,43.7,44.6])sheet(s-.35,s+.35,floor+1.1,1.9,.175,s===43.7?0xd8c7a8:0x3f5f9a)
  }
  // Paired entrances on a shared flight.
  sheet(17.6,25,floor,3,.1,0x54524b)
  for(const [s,name] of [[18.9,'Клевер'],[23.2,'Взуття']] as const){
    f.box(x(s),floor,1.9,2.55,.18,.1,white)
    f.pane(x(s),floor+.06,1.5,2.35,.195,5,0xcfd6d3)
    markDoor(f,'shop',x(s),floor,{name})
  }
  for(const s of [17.9,20.6,21.5,24.6])sheet(s-.5,s+.5,floor,2.7,.22,0xe2e0d9)
  sheet(17.4,21.3,floor+3,.9,.3,clover);text('КЛЕВЕР',19.3,floor+3.12,.7,.315,0xf1f4ec)
  sheet(21.3,25,floor+3,.8,.3,0xece9e4);text('ВЗУТТЯ',23.2,floor+3.06,.7,.315,0xb8242a)
  for(let k=0;k<3;k++){
    const v=grade(x(21.3))
    f.box(x(21.3),v-.4,8.4,(floor-v)*(3-k)/3+.4,.9+k*.36,.9+k*.36,0x9b968c)
  }
  // Printed clover hoarding, then a canvas awning over the last door.
  sheet(6.9,17.3,floor+.55,3.2,.14,0x2c8a4c);sheet(7.2,17,floor+.75,1.1,.155,0x79b545);text('КЛЕВЕР',12.2,floor+2.1,1.15,.17,0xf2f6ea)
  f.box(x(3.4),floor+2.55,6,.12,1.7,1.7,0xd7dccf)
  f.box(x(3.4),floor+2.25,6,.32,1.72,.05,0x6fa07b)
  for(const s of [1.4,3.2,5.2])f.pane(x(s),floor+.7,1.5,1.6,.05,Math.round(s))
  return true
}}

export const place:Place={name:'shkilna-row',buildings:[...panels,[brickRow,rowHooks],[longBlock,longHooks],
  [tower,towerHooks],[pharmacy,pharmacyHooks],[trade,tradeHooks]]}
