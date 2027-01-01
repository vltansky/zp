import {markDoor} from './doorways.ts'
import {disc} from './fittings.ts'
import {ryno} from './ryno.ts'
import {tyrlo} from './tyrlo.ts'
import {prospectCafe} from './prospectCafes.ts'
export {streetBlocks as stalevarivBlocks,balconyBay,balconyFinish} from './stalevarivBlocks.ts'
import {flyFlag} from './flagCloth.ts'
import {twelve,weekend,korova,dining} from './stalevarivWindows.ts'
export {streetDisplay} from './stalevariv.ts'
import {laRose,dentalFront} from './stalevarivPhotos.ts'
import {espressio,tavern} from './stalevarivCafes.ts'
import {clubFront} from './stalevarivClubs.ts'
import {leshchynskyiFront} from './avenueEvenLeshchynskyiFront.ts'
import {bookFront} from './avenueEvenBookFront.ts'
import {bookshop} from './avenueEvenPlan.ts'
import {shopMark} from './chains.ts'
import {chainFront,windowTrim} from './chainFront.ts'
import {cafeAwning,cafeBlade,cafeWindow,cloth,jaysBadge} from './cafeFront.ts'
import {cafeFor} from './cafes.ts'
import {displayGlass} from './shopGlass.ts'
import {fascia,retailStyle} from './retail.ts'
import {fixture} from './porchLights.ts'
import {dressing,doorSigns,litCross,shopGlow,windowSigns} from './shopTrim.ts'
import {collegeBays,collegeWing,station} from './campus.ts'
import {isFlagman,shopDoor,type Frontage} from './storefronts.ts'
import {anglerFront} from './anglerFront.ts'
import {stairs,riser,tread} from './entrances.ts'
import type {Point} from './types.ts'
import {Face, type Batches, type Vertex} from './masonry.ts'

export function steps(f:Face,id:number,floor:number,c:number) {
  const {width:w,landing:d,count:n,center,rise}=stairs.get(id)!
  const x=center*f.length,y=floor+rise
  for(let j=0;j<n;j++){
    const base=y-j*riser-.16,front=d+tread*j,width=w+.14*j
    f.box(x,base,width,.16,front,front+.06,c)
    f.panel(x,base+.105,width,.045,front+.005,0xb4a79e)
  }
  f.box(x,y-n*riser-1.64,w+.14*n,1.64,d+tread*n,d+tread*n+.12,0x74665a)
}
function capital(f:Face,x:number,y:number,w:number,d:number,c:number){
  f.box(x,y,w+.22,.18,d+.12,w+.26,c,true)
  f.box(x,y+.19,w+.43,.13,d+.22,w+.49,c,true)
  f.box(x,y+.32,w+.57,.23,d+.29,w+.62,c,true)
  for(let i=-3;i<=3;i++)f.box(x+i*w*.148,y-.33,.076,.46,d+.071,.12,c)
}
export function pediment(f:Face,x:number,y:number,w:number,h:number,d:number,col:number){
  for(const s of [-1,1]){
    const l:Vertex=[x+s*w/2,y,d],r:Vertex=[x,y+h,d]
    const bl:Vertex=[l[0],y+.25,d+.19],br:Vertex=[x,y+h+.25,d+.19]
    const a:Vertex=[x,y,d]
    if(s<0) {
      f.poly(l,a,r,r,col)
      f.poly(l,r,br,bl,0xe8dec4)
      f.poly(bl,br,[x,y+h+.25,0],[l[0],y+.25,0],0x9a978e)
    }else{
      f.poly(a,l,r,r,col)
      f.poly(r,l,bl,br,0xe8dec4)
      f.poly(br,bl,[l[0],y+.25,0],[x,y+h+.25,0],0x9a978e)
    }
  }
}
function college(f:Face,y:number,top:number) {
  const w=f.length,m=w/2,h=y+stairs.get(5674898)!.rise,c=0xd2bfa3
  f.box(m,h-.194,w+.71,.25,3.19,3.3,0x9d402e)
  steps(f,5674898,y,0x7f7568)

  f.panel(m-1.39,h+1.6,.78,.57,.22,0x223b65)
  f.box(m,top-.72,w+.58,.75,3.31,3.4,0xebd7ba)
  f.box(m,top+.04,w+.92,.15,3.56,3.64,c)
  f.box(m,top+.2,w+1.15,.29,3.68,3.75,0xe6d1b0)
  pediment(f,m,top+.5,w+.86,4.67,3.38,0xe3d4bb)
  for(const [i,x] of collegeBays(w).entries()){
    f.box(x,h,1.72,top-h-1.18,3.14,1.78,c,true)
    f.box(x,h,1.99,.28,3.282,2.01,0xc8b798,true)
    capital(f,x,top-1.25,1.74,3.14,c)
    for(const side of [-1,1]){
      f.panel(x+side*.719,h+.33,.055,top-h-1.97,3.151,0xc1a88e)
      f.box(x+side*.689,top-1.55,.242,.289,3.289,.218,0xccb99d)
    }
    f.panel(x,h+.309,1.705,top-h-1.91,3.145,0xdcceb9,f.batches.stucco,2.96,.86)
    for(let j=0;j<17;j++) f.panel(x,h+.85+j*.6,1.72,.025,3.155,0xa49379)
    if(i<5) {
      const k=x+(w-2.84)/10,w2=i===0||i===4?3.26:3.78
      const a=k-w2*.5,e=k+w2*.5
      const h2=(j:number)=>top+.58+Math.max(.029,3.82-Math.abs(j-m)*.334)
      // The recess is plaster in the shade of the raking cornice: darkest under
      // it, lighter toward the ledge, which catches light from below.
      const {plain}=f.batches,low=(j:number)=>top+.48+(h2(j)-top-.48)*.55
      const shaded=(lower:(j:number)=>number,upper:(j:number)=>number,from:number,to:number)=>{
        f.vertex(plain,[a,lower(a),3.414],0x8a7a6c,0,0,from);f.vertex(plain,[e,lower(e),3.414],0x8a7a6c,0,0,from)
        f.vertex(plain,[e,upper(e),3.414],0x8a7a6c,0,0,to);f.vertex(plain,[a,upper(a),3.414],0x8a7a6c,0,0,to)
        plain.quad()
      }
      shaded(()=>top+.48,low,.62,.3)
      shaded(low,h2,.3,.2)
      f.poly([a,top+.48,3.46],[a,top+.48,3.414],[a,h2(a),3.414],[a,h2(a),3.46],0x938163)
      if(i===1||i===2)f.box(e+.38,top+.48,.78,3.14,3.503,.19,c)
      if(i===2) f.panel(k,top-.48,3.07,.8,3.35,0xe5d4b7)
    }
  }
  for(let j=0;j<67;j++)f.box(.1+j*w/66,top-.09,.167,.237,3.49,.36,0xefe4cb)
  f.box(m-8.13,h,.059,6.97,3.84,.06,0x9a947e,true)
  flyFlag(f,m-8.13,h+6.93,3.81,2,1.28,[0x3272c6,0xf7da43],1,{wall:true})
}
export function landmark(id:number,b:Batches,p:Point[],y:number,top:number,lod:number) {
  if(id===5674898){
    for(const i of [7,9,11])collegeWing(new Face(p[(i+1)%p.length],p[i],b),y,top,i)
    college(new Face(p[10],p[9],b),y,top)
  }
  if(id===156580012){
    steps(new Face(p[22],p[21],b),id,y,0x706f6b)
    for(const i of [17,18,19,20,21,22,23,24,25])station(new Face(p[i+1],p[i],b),y,top,i)
  }
}
export function classical(f:Face,y:number,rise:number,top:number,shops:Frontage[]=[]) {
  const width=f.length
  if (width<9)return
  const bays=Math.floor(width/3.44),space=width/bays
  const c=0xf0dfba
  f.box(width/2,y-.88,width,2.28,.19,.21,0x666264)
  let start=0
  for(const {center,width:w} of [...shops].sort((a,b)=>a.center-b.center)){
    const end=center-w*.5-.12
    if(end>start)f.box((start+end)/2,y+1.32,end-start,.14,.37,.395,0x8b8477)
    start=center+w*.5+.12
  }
  if(start<width)f.box((start+width)/2,y+1.32,width-start,.14,.37,.395,0x8b8477)
  f.box(width/2,y+3*rise+.28,width+.17,.61,.71,.8,0xbea581)
  f.box(width/2,y+3*rise+.89,width+.39,.147,.9,.94,0xf6dfb8)
  for(let i=0;i<=bays;i++){
    const x=.315+i*(width-.63)/bays
    if(i%3===0||i===bays){
      const foot=shops.some(s=>Math.abs(s.center-x)<s.width/2+.45)?3.24:1.48
      f.box(x,y+foot,.66,3*rise-foot-.09,.43,.45,c)
      capital(f,x,y+3*rise-.29,.66,.436,0xdbbb88)
    }
    if(i%4===1&&i<bays){
      const a=(i+.5)*space
      f.box(a,top-rise+.58,2.33,.099,.94,1.03,0x806953)
      f.box(a,top-rise+1.52,2.31,.053,.924,.084,0x40352f,true)
      for(let j=-5;j<=5;j++)f.box(a+j*.22,top-rise+.61,.036,.9,.917,.041,0x43372c,true)
    }
  }
  if(width<21)pediment(f,width/2,top-.08,width,1.96,.46,c)
}

// Approximate the contrasting fascia strips and paper posters in the
// Sobornyi survey. The building's own name or chain is not a tenant.
const panelColors=[
  [0x334553,0x447ca2],[0xac482e,0xe6ac47],[0x376961,0x91ad53],
  [0x354c78,0xd8dfdc],[0x81393c,0xe5c397],[0xe2d9bf,0x557880],
]
function unsignedDisplay(f:Face,x:number,y:number,w:number,lintel:number,h:number,d:number,seed:number,near:boolean){
  const [ground,accent]=panelColors[seed%panelColors.length]
  f.panel(x,y+lintel,w,h,d+.008,ground)
  f.panel(x,y+lintel+.04,w,.09,d+.016,accent)
  if(!near||seed%3===0)return
  // Centre on the last pane, keeping the door and mullions clear.
  const span=(w-1.67)/Math.max(1,Math.round((w-1.67)/1.49))
  const cx=x+w/2-.17-span/2,width=Math.min(.72,span-.18)
  f.panel(cx,y+.87,width,.89,.278,0xf0e5cd)
  f.panel(cx,y+1.13,width-.08,.58,.286,accent)
  f.panel(cx,y+.98,width*.7,.065,.286,ground)
}

// At No. 149 the long yellow band stops before FLEX. The second
// pharmacy has a separate discount panel, further along the same wall.
function pharmacy149(f:Face,x:number,y:number,w:number,h:number,d:number,near:boolean,discount:boolean){
  const cy=y+h/2,split=x-w*.40
  const ink=discount?0xfff9df:0x194cbd
  if(discount){
    f.panel(x+w*.277,y+.03,w*.43,h-.06,d+.008,0xfff9df)
    f.text('ЗНИЖКИ',x+w*.277,y+h*.1,h*.8,d+.036,0x226348,true)
  }else f.lightStrip(x,y+.038,w-.05,.024,d+.012,0xff2519)
  const label=discount?'АПТЕКА':'АПТЕКА НИЗЬКИХ ЦІН'
  const at=x+w*(discount?-.13:.079),size=Math.min(h*.78,w*(discount?.36:.79)/(.56*label.length))
  if(near)f.text(label,at+.017,cy-size/2-.017,size,d+.018,0x443528)
  f.text(label,at,cy-size/2,size,d+.032,ink,true)
  f.panel(split,cy-.17,.44,.34,d+.022,0xfff9df)
  f.lightStrip(split,cy-.055,.31,.11,d+.03,0x198d4c)
  f.lightStrip(split,cy-.15,.11,.3,d+.031,0x198d4c)
}

// Соборний 153, 30 October 2015. Separate lettering over the entrance
// and over the windows. Keep the stripe aligned across the projecting box.
function lowPrices153(f:Face,x:number,y:number,w:number,h:number,d:number,near:boolean){
  const split=x-w*.19,step=d+.32
  f.box(x-w*.345,y,w*.31,h,step,.34,0xebaf19)
  for(const [at,width,depth] of [[x-w*.345,w*.31,step],[x+w*.155,w*.69,d]]){
    f.lightStrip(at,y+.069,width-.035,.018,depth+.012,0xff2519)
  }
  const size=Math.min(.74*h,w*.037)
  for(const [word,offset] of [['АПТЕКА',-.345],['АПТЕКА',-.03],['НИЗЬКИХ',.19],['ЦІН',.405]] as const){
    const center=x+w*offset,z=center<split?step:d
    if(near)f.text(word,center+.018,y+.083,size,z+.024,0x564027)
    f.text(word,center,y+.105,size,z+.042,0x194cbd,true)
  }
  if(!near)return
  const cy=y+h*.52
  f.box(split,cy-.032,.056,.064,step+.36,.4,0x394538)
  f.box(split,cy-.105,.51,.21,step+.44,.12,0xd7ddcc)
  f.box(split,cy-.255,.21,.51,step+.44,.12,0xd7ddcc)
  f.lightStrip(split,cy-.075,.45,.15,step+.447,0x189c49)
  f.lightStrip(split,cy-.225,.15,.45,step+.448,0x189c49)
  const left=x-w/2
  for(const at of [left+.17,left+1.5,split])f.panel(at,y-2.18,.114,2.18,.364,0xeeb52b)
  f.panel(left+.804,y-.29,1.14,.24,.312,0x175ba1)
}

export function storefront(f:Face,front:Frontage,y:number,seed:number,clearance:number,near:boolean,displayLighting=false){
  const {name,width:w,center:x}=front
  if(near){
    const door=shopDoor(front)
    markDoor(f,'shop',door,y,{name:front.unsigned?undefined:name,span:[x-w/2-door,x+w/2-door],
      row:dressing(front,seed,!!retailStyle(front.source,seed).chain).row})
  }
  if('node' in front.source&&front.source.node===bookshop.node)return bookFront(f,x,y,near)
  const cafe=front.unsigned?undefined:cafeFor(front.source)
  const style=retailStyle(front.source,seed)
  const {chain,kind,index}=front.unsigned?{chain:undefined,kind:'general',index:0}:style
  if(front.portal)return twelve(f,front,y,index,near)
  if(cafe?.id==='meet-street'||cafe?.id==='ohara')return prospectCafe(f,front,y,index,near,cafe.id==='ohara')
  if(cafe?.id==='ryno')return ryno(f,front,y,index,near)
  if(cafe?.id==='tyrlo')return tyrlo(f,front,y,near)
  if(cafe?.id==='korova')return korova(f,front,y,index,near,cafe.fascia!)
  if(cafe?.id==='weekend')return weekend(f,front,y,near)
  if(cafe?.id==='asia'||cafe?.id==='boroda')return dining(f,front,y,near,cafe.id==='asia')
  if(cafe?.id==='la-rose')return laRose(f,front,y,index,near)
  if('node' in front.source&&front.source.node===12739670636)return dentalFront(f,front,y,index,near)
  if(cafe?.id==='espressio')return espressio(f,front,y,index,near)
  if(cafe?.id==='divan'||cafe?.id==='slavutych')return tavern(f,front,y,index,near,cafe.id==='slavutych')
  if(cafe?.id==='galaktika'||cafe?.id==='red-room')return clubFront(f,front,y,near,cafe.id==='galaktika',index)
  if(leshchynskyiFront(f,front,y,index,near))return
  if(isFlagman(front.source))return anglerFront(f,front,y,index,near)
  const film=kind==='bank'&&!chain&&w>3.6
  const office=film&&'node' in front.source&&front.source.node===6635909072
  const dress=dressing(front,seed,!!chain)
  if(!front.unsigned)f.batches.plain.porches.push({...fixture(f,x,y+1.6,.28,'box','shop'),
    halfSpan:Math.min(5,w*.43),shopRow:dress.row})
  const finish=cafe?.id==='surprise'?0xbf2824:cafe?.id==='villaggio'?0x593328:cafe?.id==='jays-metalurhiv'?0xeee5db:undefined
  const {tone,metal,base}=office?{tone:0x422c27,metal:0x4d302b,base:0xad8070}:finish?{...style,metal:finish,base:finish}:style
  const wood=kind==='bake'||kind==='cafe'
  const {base:lintel,height:h,projection:d}=fascia(clearance)
  const left=x-w/2,right=x+w/2
  const venue=wood&&!chain?cafe:undefined,colors=cloth(seed,venue?.awning)
  // Sobornyi, 17 August 2016. Keep the photographed word groups on the
  // fascia only. Side lettering size and offsets are estimates.
  function cafeSign(){
    if(!venue?.fascia)return false
    if(venue.id==='villaggio'){
      f.text('Cafe',x+.16,y+lintel+h*.54,h*.43,d+.025,0xffffff,true)
      f.text(name,x,y+lintel+h*.025,h*.53,d+.025,0xffffff,true)
      return true
    }
    if(venue.id==='vulkan'){
      for(const side of [-1,1]){
        const at=x+side*w*.36
        f.text('24',at,y+lintel+h*.4,h*.41,d+.027,0x442412,true)
        f.text('ЧАСА',at,y+lintel+h*.14,h*.21,d+.027,0x442412,true)
      }
    }
    if(venue.id==='jays-metalurhiv'){
      const size=Math.min(h*.69,(w-h-.3)/(.56*name.length))
      f.text(name,x-h*.53,y+lintel+(h-size)/2,size,d+.028,0xffffff,true)
      jaysBadge(f,x+w*.30,y+lintel+h*.5,h*.46,d+.03)
      return true
    }
    if(venue.id==='sushiya'){
      const size=.87*h,base=y+lintel+(h-size)/2
      f.text('Суши',x-.28*size,base,size,d+.02,0xffffff,true)
      f.text('Я',x+1.12*size,base,size,d+.02,0xff5924,true)
      return true
    }
    if(venue.id==='retro'){
      for(const side of [-1,1]){
        const at=x+side*w*.42
        for(const offset of [.29,.68])f.panel(at,y+lintel+offset*h,w*.105,.017,d+.019,0x663821)
      }
    }
    if(venue.mark==='toki'){
      const base=y+lintel,span=(w-h)/2
      for(const edge of [base,base+h-.036])f.panel(x,edge,w,.036,d+.01,0xb62b24)
      shopMark(f,'toki',x,base,h,h,d+.045)
      for(const side of [-1,1]){
        const title=side<0?name:'СУШИ-БАР'
        const size=Math.min(h*(side<0?.7:.43),(span-.12)/(.56*title.length))
        f.text(title,x+side*(span+h)/2,base+(h-size)/2,size,d+.032,0x261e1c,true)
      }
      return true
    }
    if(venue.mark==='coffeeLife'||venue.mark==='chocolate'){
      const bottom=y+lintel
      const chocolate=venue.mark==='chocolate'
      const title=chocolate?'МАЙСТЕРНЯ ШОКОЛАДУ':'COFFEE LIFE'
      const lines=chocolate?['ЛЬВІВСЬКА',title]:[title]
      const size=Math.min((chocolate?.435:.68)*h,(w-h-.34)/(title.length*.56))
      const offset=(title.length*.56*size+.18)/2
      shopMark(f,venue.mark,x-offset,bottom+.017,h,h-.034,d+.045)
      for(const [i,line] of lines.entries()){
        const base=bottom+h/2+size*((lines.length-2)/2-i)
        f.text(line,x+(h+.18)/2,base,size,d+.032,0xffebcf,true)
      }
      if(near)for(const side of [-1,1]){
        const span=w/2-offset-h*.5-.29
        if(span>.15)f.panel(x+side*(w/2-.15-span/2),bottom+h/2,span,.017,d+.012,0xe2b472)
      }
      return true
    }
    if(venue.id==='teplo')return true // The name is on the outer beam.
    const size=Math.min(.83*h,(w-.32)/(.56*name.length))
    const ink=venue.ink??0xfff2d9
    function word(label:string,at:number,height:number){
      const bottom=y+lintel+(h-height)/2
      if(near)f.text(label,at+.012,bottom-.016,height,d+.006,0x32251e)
      f.text(label,at,bottom,height,d+.02,ink,true)
    }
    word(name,x,size)
    return true
  }
  // A room width is packed in 8 bits at decimetre precision. Divide
  // longer shop windows into three rooms, retaining the centre pane.
  function glass(bottom:number,height:number){
    // A recessed display lamp sits behind the mullions. Keep the same
    // lit transom at both detail levels without lighting the closed sign.
    if(displayLighting){
      f.lightStrip(x,bottom+height-.23,w-.34,.105,.276,0xfff3d8)
      for(const dir of [-1,1])f.lightStrip(x+dir*(w/2-.26),bottom,.055,height-.23,.276,0xffe3ad)
    }
    const count=w-.26>25.5?3:1,span=(w-.26)/count
    for(let i=0;i<count;i++)displayGlass(f,x+(i-(count-1)/2)*span,bottom,span,height,index,undefined,film,undefined,dress.hours)
  }
  const panel='fascia' in front.source?front.source.fascia:undefined
  const design=panel?.design,ink=panel?.ink??(wood?0xffde99:0xfff6e5)
  function pharmacySign(){
    if(design==='lowPrices153')lowPrices153(f,x,y+lintel,w,h,d,near)
    else pharmacy149(f,x,y+lintel,w,h,d,near,design==='discount149')
  }
  // Under low balconies only the fitted terrace roofs clear the fascia.
  const boulevardRoof=venue?.id==='loft'||venue?.id==='shelest'||venue?.id==='fiesta'
  const awning=wood&&!chain&&!boulevardRoof&&venue?.id!=='villaggio'&&venue?.id!=='surprise'&&venue?.id!=='vulkan'&&(d<.7||venue?.id==='teplo'||venue?.id==='dobra-kava'||venue?.id==='toki'||venue?.id==='khutorok')
  if(!near){
    // Keep the row visible over a page transition. The canopy silhouette,
    // room, door frame and text fit in two existing geometry batches plus glass.
    f.panel(x,y-.39,w,lintel+.39,.24,base)
    glass(y+.26,lintel-.36)
    f.panel(left+1.5,y+.26,.115,lintel-.26,.32,metal)
    f.panel(x,y+lintel-.37,w-.24,.09,.32,metal)
    f.box(x,y+lintel,w,h,d,.18,venue?.fascia??tone)
    if(front.unsigned)return unsignedDisplay(f,x,y,w,lintel,h,d,seed,false)
    if(design)return pharmacySign()
    if(chain)return chainFront(f,chain,x,y+lintel,w,h,d,false,name)
    shopGlow(f,dress,x,y+lintel,w,h,d,tone)
    if(!cafeSign()){
      const size=Math.min(h*.92,(w-.31)/(name.length*.56))
      f.text(name,x,y+lintel+(h-size)*.5,size,d+.024,ink,true)
    }
    if(awning)cafeAwning(f,name,left,right,y,colors,false,venue?.id,lintel,shopDoor(front))
    return
  }
  const trim=0xb3aea3
  const door=shopDoor(front)
  const transom=lintel-(office?.48:.32)
  const chrome=0xd3d0c6
  f.box(x,y-.86,w,lintel+.89,.231,.27,base)
  f.panel(x,y+.125,w-.14,lintel-.12,.246,0x1c1e1d)
  glass(y+.174,lintel-.204)
  for(const s of [-1,1]){
    f.box(x+s*(w/2-.062),y+.08,.12,lintel-.08,.37,.161,base)
    f.panel(x+s*(w/2-.112),y+.09,.025,lintel-.1,.375,trim)
  }
  // The glass plane spans the entire frontage. Metal profiles split the
  // view into a transom, fixed panes and a separate recessed entrance.
  const jamb=left+1.5
  for(const u of [left+.17,jamb,right-.17])f.box(u,y+.16,.089,lintel-.16,.345,.094,metal)
  const arched=chain?.id==='apelmon'&&'node' in front.source&&front.source.node===4314573490
  if(arched)f.box(door,y+transom,1.34,.068,.342,.08,metal)
  else f.box(x,y+transom,w-.28,.068,.342,.08,metal)
  f.box(x,y+lintel-.08,w-.26,.08,.345,.085,metal)
  const bays=arched?1:Math.max(1,Math.round((w-1.67)/1.49)),span=(w-1.67)/bays
  for(let i=1;i<bays;i++){
    const u=jamb+span*i
    f.box(u,y+.35,.059,lintel-.39,.331,.078,metal)
    f.panel(u+.021,y+.38,.009,lintel-.42,.335,trim)
  }
  const sill=office?.288:kind==='clothes'?.28:kind==='bank'?.61:.422
  const win=(jamb+right-.17)/2
  f.box(win,y-.48,w-1.67,sill+.48,.34,.13,base)
  f.box(win,y+sill-.045,w-1.62,.064,.426,.18,trim)
  f.box(win,y+sill+.018,w-1.65,.06,.349,.091,metal)
  for(let i=0;i<bays;i++)f.panel(jamb+span*(i+.5),y+.04,span-.022,sill-.11,.345,0x575657)
  f.box(door,y-.4,1.59,.58,1.04,1.18,0x827e76)
  f.box(door,y-.55,1.79,.626,1.33,1.41,0x77726b)
  for(const [depth,width,level] of [[1.34,1.8,.072],[1.05,1.61,.179]]){
    f.box(door,y+level-.025,width,.031,depth,.33,trim)
    f.panel(door,y+level-.043,width-.07,.017,depth+.002,0x4b4439)
  }
  if(office){
    for(const [depth,width,level] of [[1.34,1.8,.072],[1.05,1.61,.179]]){
      f.box(door,y+level-.052,width,.059,depth+.01,.285,0xb28468)
      for(let i=1;i<6;i++)f.panel(door+width*(i/6-.5),y+level-.046,.009,.049,depth+.016,0xe4d1b7)
    }
    f.box(jamb+.129,y+1.5,.372,.242,.414,.057,0x263f79)
    f.box(door+.24,y+.18,.062,transom-.18,.358,.052,metal)
  }
  f.panel(door,y+.18,1.31,.116,.349,metal)
  f.panel(door,y+transom-.045,1.29,.05,.35,metal)
  f.box(door+.487,y+.83,.041,.59,.439,.045,chrome,true)
  for(const h of [.83,1.38])f.box(door+.487,y+h,.041,.04,.42,.146,chrome)
  for(const h of [.42,1.63])f.box(door-.566,y+h,.049,.15,.383,.061,chrome)
  // Trading hours are a game estimate (docs/shop-windows.md). A front whose
  // tenant is unknown or photographed keeps the blank notice.
  if(front.unsigned||'fascia' in front.source&&front.source.fascia){
    f.panel(door-.27,y+1.24,.23,.297,.28,0xd7d3bf)
    for(let i=0;i<5;i++)f.panel(door-.27,y+1.298+i*.04,.166,.011,.284,0x74746d)
  }else{
    doorSigns(f,dress,{door,y})
    windowSigns(f,dress,{door,jamb,span,bays,y,sill,transom,name})
  }
  f.box(x,y+lintel-.026,w+.09,.046,d+.023,d+.038,0x48433e)
  f.box(x,y+lintel,w+.062,h,d,.164,venue?.fascia??tone)
  f.box(x,y+lintel+h,w+.144,.057,d+.051,d+.076,0x857f73)
  if(front.unsigned)return unsignedDisplay(f,x,y,w,lintel,h,d,seed,true)
  if(design)return pharmacySign()
  if(chain){
    if(arched){
      // No. 208 only. Stone spandrels above the burgundy window frame.
      const radius=(w-1.67)/2,top=y+lintel-.065
      for(let i=0;i<16;i++){
        const a=Math.PI*i/16,b=Math.PI*(i+1)/16
        const l=win-radius*Math.cos(a),r=win-radius*Math.cos(b)
        const u=top-.65+.63*Math.sin(a),v=top-.65+.63*Math.sin(b)
        f.poly([l,u,.355],[r,v,.355],[r,top,.355],[l,top,.355],0x927662)
        f.poly([l,u-.073,.36],[r,v-.073,.36],[r,v,.36],[l,u,.36],metal)
      }
    }
    windowTrim(f,chain,door,y,lintel,span)
    if(chain.id==='leaf'||chain.id==='anc'){
      for(const [depth,width,level] of [[1.34,1.8,.072],[1.05,1.61,.179]])f.panel(door,y+level,width,.031,depth+.004,0xffd62d)
    }
    return chainFront(f,chain,x,y+lintel,w,h,d,true,name)
  }
  shopGlow(f,dress,x,y+lintel,w,h,d,tone)
  const cross=kind==='pharmacy'
  const font=Math.min(h*.92,(w-(cross?.85:.31))/(name.length*.56))
  const textX=x+(cross?.29:0),textY=y+lintel+(h-font)*.5
  if(!cafeSign()){
    f.text(name,textX+.009,textY-.013,font,d+.006,0x1d1b18)
    f.text(name,textX,textY,font,d+.016,ink,true)
  }
  if(cross){
    const cx=left+.32,cy=y+lintel+h/2
    f.panel(cx,cy-.22,.45,.44,d+.018,0xf4f6ee)
    litCross(f,dress,cx,cy,d+.024)
  }
  if(wood){
    if(venue?.id==='dobra-kava'){
      // 061.ua, April 2016. Panelled double door below a dark half-round hood.
      const brown=0x69381c,gold=0xd9aa5d,base=y+2.02
      f.box(door,y+.095,1.23,1.93,.45,.12,brown,true)
      for(const side of [-1,1]){
        const x=door+side*.305
        for(let j=0;j<5;j++){
          f.panel(x,y+.16+j*.36,.54,.305,.455,0x46271b)
          f.panel(x,y+.19+j*.36,.48,.246,.46,0x86512b)
        }
        f.box(door+side*.083,y+.94,.034,.16,.515,.06,gold,true)
      }
      const arc=(i:number,r:number):[number,number,number]=>[door-r*Math.cos(i*Math.PI/12),base+r*Math.sin(i*Math.PI/12),.55]
      for(let i=0;i<12;i++){
        f.poly(arc(i,0),arc(i+1,.69),arc(i,.69),arc(i,0),0x392929)
        f.poly(arc(i,.69),arc(i+1,.69),arc(i+1,.76),arc(i,.76),brown)
      }
      for(const [radius,color,d] of [[.225,gold,.565],[.202,0x322325,.569],[.104,gold,.573]])
        disc(f,door-.52,base+.13,radius,color,d)
    }
    cafeWindow(f,door,right,y,transom,venue?.id)
    if(awning)cafeAwning(f,name,left,right,y,colors,true,venue?.id,lintel,shopDoor(front))
    if(w>3.6&&venue?.id!=='dobra-kava'&&venue?.id!=='villaggio'&&venue?.id!=='surprise')cafeBlade(f,name,right-.09,y+lintel+h/2-.23,d,colors,venue?.mark==='kinto'?undefined:venue?.mark)
  }
}
