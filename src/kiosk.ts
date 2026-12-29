import {patriotychnaKiosk} from './centre/notesPlan.ts'
import {hospitalCounter} from './hospitalKiosks.ts'
import {device} from './deviceProfile.ts'
import {temple} from './kioskTemple.ts'
import {parkBooth,stalevarivCounters,iceBooth,grassClub,mallCounters,mallTent,serviceBooth,snackAwning,snackCounter} from './sobornyiKiosks.ts'
import * as T from 'three'
import {detailFrame,round} from './detailPlay.ts'
import {frame,kioskSize,type MapDetail} from './mapDetail.ts'
import {kioskAtlas,signColor,type Display,type Sign} from './kioskAtlas.ts'
import {hospitalRow} from './hospitalRow.ts'
import {hospitalDrinks,coffeeBooth,universityShawarma,kioskHash,kioskType,type KioskType} from './kioskTypes.ts'
import {distance,isDrive,nearest} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Cell,World} from './geography.ts'
import type {Elevation} from './types.ts'

const enamel=[0x506e70,0x72493e,0x425b73,0x47614f,0x697775]
const paper=[0xb9b89f,0xb39368,0x9e664e,0x848a74,0xa99b83]
const pane=new T.PlaneGeometry()
// A thin slab pre-tilted so that a unit depth drops .38 m towards the street.
const slant=new T.BoxGeometry(1,.03,1).rotateX(.39)
const cone=new T.CylinderGeometry(.02,.5,1,10)
const hip=new T.CylinderGeometry(0,Math.SQRT1_2,1,4,1).rotateY(Math.PI/4)
// Half a tube along the local X axis for arched polycarbonate canopies.
const arch=new T.CylinderGeometry(.5,.5,1,12,1,true,0,Math.PI).rotateZ(Math.PI/2)
const sheet=new T.MeshStandardMaterial({roughness:.35,metalness:.1,transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false})
const glass=new T.MeshStandardMaterial({metalness:.38,roughness:.24,transparent:true,opacity:.39,depthWrite:false})
const coat=new T.MeshStandardMaterial({roughness:.78,metalness:.1})
// One shared paint map for all street booths. A separate seed keeps surface
// ageing independent of the order in which pages are requested.
function weathering(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const g=canvas.getContext('2d')!
  let seed=17321
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const wash=g.createLinearGradient(0,0,0,256)
  wash.addColorStop(0,'#adaba6');wash.addColorStop(.15,'#fafaf4');wash.addColorStop(.75,'#edede7');wash.addColorStop(1,'#a8a499')
  g.fillStyle=wash;g.fillRect(0,0,256,256)
  for(let i=0;i<11000;i++){
    g.fillStyle=i%2?'#61503c18':'#fffaf52a'
    g.fillRect(next()*256,next()*256,.4+next()*1.2,i%32===0?next()*45:1.5)
  }
  for(let i=0;i<256;i+=16){
    g.fillStyle='#4d433947';g.fillRect(i,0,1,256)
    g.fillStyle='#ffffff78';g.fillRect(i+1,0,1,256)
  }
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,device.anisotropy)
  return t
}

export type Frame=ReturnType<typeof detailFrame>&{
  face:(u:number,h:number,v:number,width:number,ht:number,mat:T.Material,color:number,rot?:number,geo?:T.BufferGeometry)=>void
  shell:(u:number,h:number,v:number,sx:number,sy:number,sz:number,mat:T.Material,color:number,geo:T.BufferGeometry)=>void
}

function frameFor(batch:Batch,r:MapDetail,height:Elevation):Frame{
  const a=r.angle??0,f=detailFrame(batch,r.p[0],a,height),at=frame(r),y=height(...r.p[0])
  const face=(u:number,h:number,v:number,width:number,ht:number,mat:T.Material,color:number,rot=0,geo:T.BufferGeometry=pane)=>{
    const [px,pz]=at(u,v)
    batch.stamp(geo,mat,px,y+h,pz,width,ht,1,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rot-a),color)
  }
  const shell=(u:number,h:number,v:number,sx:number,sy:number,sz:number,mat:T.Material,color:number,geo:T.BufferGeometry)=>{
    const [px,pz]=at(u,v)
    batch.stamp(geo,mat,px,y+h,pz,sx,sy,sz,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-a),color)
  }
  return {...f,face,shell}
}

// The Soviet-era enamelled booth: an ivory sheet-metal box with a coloured
// band, a newspaper rack in the window and a narrow side door.
function legacy(f:Frame,r:MapDetail,lod:number){
  const {block,shadow,rod,face}=f
  const {width:w,depth:d}=kioskSize(r)
  const [x,z]=r.p[0]
  const tint=Math.abs(Math.floor(x*31+z*53))%enamel.length
  // Older booths stayed in their painted steel: ivory, mint or khaki.
  const trim=enamel[tint],ivory=stalevarivCounters.has(r.id)?0xa79e6c:[0xc5c6bd,0x9cc4ad,0xa79e6c,0xc5c6bd][Math.floor(kioskHash(r.id)*4)],steel=0x575c5b,v=d/2
  block([0,1.06,0],w,2.35,d,ivory)
  block([0,.055,0],w+.17,.43,d+.17,steel)
  block([0,2.35,0],w+.18,.32,d+.2,trim)
  block([0,2.546,0],w+.31,.095,d+.32,0x424847)
  block([-.14*w,1.43,v+.017],.53*w,1.08,.064,0x283336)
  const food=stalevarivCounters.get(r.id)
  if(food){
    const atlas=kioskAtlas()
    face(0,2.35,v+.11,w+.14,.3,atlas.material,0xffffff,0,atlas.sign.get(food)!)
    if(lod<2)face(-.14*w,1.43,v+.055,w*.51,.96,atlas.material,0xffffff,0,atlas.display.get(food==='shawarma'?'kitchen':'snacks')!)
  }
  if(lod>1)return
  shadow(0,0,w*1.6,d*1.6)
  coat.map??=weathering()
  face(0,1.23,v+.004,w,1.91,coat,ivory)
  face(0,1.23,-v-.004,w,1.91,coat,ivory,Math.PI)
  for(const s of [-1,1]){
    face(s*(w/2+.004),1.23,0,d,1.91,coat,ivory,s*Math.PI/2)
    for(const side of [-1,1])block([s*(w/2-.022),1.22,side*v],.071,2.02,.069,trim)
  }
  block([.307*w,1.23,v+.035],.281*w,1.91,.05,steel)
  block([.307*w,1.23,v+.067],.25*w,1.83,.028,0xa6b0a9)
  block([-.14*w,.89,v+.145],.56*w,.063,.37,0x797c75)
  block([-.14*w,2.062,v+.18],.61*w,.075,.57,trim)
  if(lod)return
  for(const s of [-1,1]){
    const u=(-.14+s*.23)*w
    rod([u,1.79,v+.052],[u,2.04,v+.43],.027,steel)
  }
  block([.216*w,1.06,v+.115],.12,.035,.07,0x3f4846)
  if(!food)for(let j=0;j<2;j++)for(let i=0;i<9;i++){
    const u=w*(-.356+i*.054),ht=1.416+j*.225
    block([u,ht+.071,v+.056],w*.043,.146,.026,paper[(i+j+tint)%paper.length])
    block([u,ht+.103,v+.074],w*.037,.03,.01,0xd2bc8e)
  }
  block([-.14*w,1.619,v+.084],w*.51,.028,.031,steel)
  block([.307*w,1.68,v+.091],w*.21,.49,.021,0x4b5d5a)
  for(const u of [-.405,-.14,.125])block([u*w,1.43,v+.095],.042,1.085,.069,ivory)
  for(const ht of [.964,1.36,1.93])block([-.14*w,ht,v+.085],.527*w,.039,.068,ivory)
  if(!food)for(let i=0;i<12;i++){
    const h=.122+.055*((i*11+tint)%3),u=w*(-.375+i*.0425)
    block([u,.989+h*.5,v+.061],w*.037,h,.022,paper[(i*3+tint)%paper.length])
    block([u,1.05,v+.076],w*.03,.032,.009,0xddd6c1)
  }
  face(-.14*w,1.44,v+.092,.514*w,.972,glass,0x97b8c1)
  for(let i=0;i<6;i++)block([.302*w,.49+i*.053,v+.089],.174*w,.019,.025,0x818984)
}

// Parameters of the 2000s sandwich-panel and aluminium kiosks. Heights,
// sill levels and fascia depths follow typical catalogue dimensions.
export type BoothLook={
  body:number,frame:number,height:number,sill:number,fascia:number,sign:Sign,
  display:Display[],sides:boolean,hatch:boolean,door:boolean,awning?:number,hip?:number,
  // Faceted front corners, a separate base colour and a galvanised lower panel.
  chamfer?:number,base?:number,lower?:number,canopy?:boolean,sticker?:boolean,
  extra?:'fridge'|'chest'|'buckets'|'table'|'board'|'parasol'
  // Printed panel on the flank to the right of the front.
  poster?:Display
}
// White sandwich panel, and the mint or khaki paint of older steel booths.
const bodies=[0xe8e8e2,0xdfe1dc,0x9cc4ad,0xe9e2cf,0xa79e6c,0xc9d3d6]
const galvanised=0xb1b5b2
const frames=[0xf0f0ec,0xa9aeac,0x4a3a2f,0x2f4f7a]

function look(type:Exclude<KioskType,'legacy'>,h:number,area:number):BoothLook{
  const n=(k:number,list:number)=>Math.floor(((h*7919*k)%1)*list)
  const body=bodies[n(1,bodies.length)],frame=frames[n(2,frames.length)]
  const alt=n(3,2)===1
  switch(type){
  // The city «Пресса» network: yellow boarding, a blue base and a faceted glazed front.
  case 'press':return {body:0xe6bf3a,frame:0xf0f0ec,base:0x1d4f9c,height:2.7,sill:.9,fascia:.45,sign:alt?'presa':'pressa',
    display:['press','tobacco','press'],sides:true,hatch:true,door:false,chamfer:.45,sticker:true}
  case 'tobacco':return n(4,4)===0?
    {body:0xc8201f,frame:0xe9e9e3,height:2.6,sill:.5,fascia:.4,sign:'red',display:['cola','drinks'],sides:false,hatch:true,door:false,extra:'parasol'}:
    {body,frame,height:2.55,sill:.78,fascia:.46,sign:(['tobacco','cigarettes','beer','blue'] as Sign[])[n(4,4)],sticker:true,
      lower:body===bodies[0]||body===bodies[1]?galvanised:undefined,
      display:alt?['tobacco','drinks']:['drinks','snacks'],sides:false,hatch:true,door:false,extra:n(5,3)===0?'fridge':n(5,3)===1?'chest':undefined}
  case 'grocery':return {body,frame,height:area>13?2.8:2.65,sill:.82,fascia:.52,sign:alt?'produkty':'produkty-ua',
    lower:body===bodies[0]||body===bodies[1]?galvanised:undefined,
    display:['snacks','drinks','tobacco'],sides:false,hatch:true,door:area>12,extra:n(6,2)?'fridge':undefined}
  case 'pavilion':{
    const sign=(['produkty','produkty-ua','beer','red','blue','tobacco','meat','sausage'] as Sign[])[n(7,8)]
    const base:BoothLook={body:n(11,4)===0?0x45484a:body,frame:frame===0x4a3a2f?0xa9aeac:frame,height:3,sill:.7,fascia:.6,sign,
      display:['drinks','snacks','tobacco','posters'],sides:false,hatch:false,door:true,awning:alt?.9:undefined,extra:n(8,2)?'fridge':undefined}
    // Local butchers' pavilions: green panels on brown, or cream on burgundy.
    if(sign==='meat')return {...base,body:0x3f9e4a,frame:0x4a2a1b,base:0x4a2a1b,display:['shutter','snacks'],awning:undefined}
    if(sign==='sausage')return {...base,body:0xefe4c6,frame:0x7a1a24,base:0x7a1a24,display:['shutter','snacks'],awning:undefined}
    return base
  }
  case 'shawarma':return {body:alt?0xf3e9cf:0xe8e8e2,frame:0xb8161b,height:2.7,sill:.95,fascia:.5,
    sign:alt?(n(12,2)?'chebureki':'shawarma'):'shawarma-dog',
    display:['menu','kitchen'],sides:false,hatch:true,door:false,awning:alt?undefined:1.25,canopy:alt,extra:alt?'table':'parasol'}
  case 'flowers':return {body:0xe9e9e3,frame:alt?0xf0f0ec:0x2f5d3a,height:2.6,sill:.45,fascia:.4,sign:alt?'kvity':'tsvety',
    display:['flowers'],sides:true,hatch:false,door:true,extra:'buckets'}
  case 'coffee':return alt?
    {body:[0x1d4fa0,0x1d4fa0,0xb3191f,0x4a2b1c][n(9,4)],frame:0x2a2a2a,height:2.6,sill:.22,fascia:.4,sign:'coffee',
      display:['cup'],sides:false,hatch:true,door:false,extra:'board'}:
    {body:0xf4f4f0,frame:0x1f58b5,height:2.4,sill:.85,fascia:.36,sign:'icecream',display:['snacks','drinks'],
      sides:false,hatch:true,door:false,hip:n(10,2)?.45:undefined,extra:'chest'}
  }
}

type Spot=(u:number,v:number,radius:number)=>boolean
function modern(f:Frame,r:MapDetail,type:Exclude<KioskType,'legacy'>,lod:number,free:Spot,place:Spot){
  const {block,shadow,rod,face}=f
  const {width:w,depth:d}=kioskSize(r),v=d/2,h=kioskHash(r.id)
  const L=look(type,h,r.area??8)
  if(r.booth)Object.assign(L,r.booth.look)
  if(r.id===iceBooth)Object.assign(L,{height:2.66,fascia:.55,sign:'ice',body:0xf3f2df,frame:0x234485,display:['snacks','drinks'],extra:undefined,hip:undefined})
  // The July 2016 pin fits under the end of the existing circus roof.
  const mall=mallCounters.has(r.id)
  if(mall)L.height=r.id==='osm/n4287997928'?2.26:2.59
  const H=L.height,top=H-L.fascia,glassTop=top-.1
  const university=r.id===universityShawarma
  // The historical pin identifies the trade. Keep the public approach
  // clear of inferred tables, parasols and freestanding canopy posts.
  if(university){
    L.sign='shawarma'
    L.display=['menu','kitchen','menu']
    L.extra=undefined
    L.canopy=false
    L.awning=undefined
  }
  // These registry entries document a structure only. Keep the fitted
  // gaps and the boarding lane free of assumed outdoor merchandise.
  if(r.pavilion){
    L.extra=undefined
    L.sign='blue'
  }
  // About one booth in eight is shut behind its full-height roller shutters.
  if(!r.booth&&(type==='tobacco'||type==='grocery'||type==='pavilion')&&(h*977)%1<.13){
    Object.assign(L,{body:0xcfd1cc,display:['shutter'],hatch:false,door:false,sill:.3,extra:undefined,awning:undefined})
  }
  // August 2016: ribbed grey sheet, three wide panes full of goods, a grey
  // roof edge without lettering and an A-board on the pavement.
  if(r.id===patriotychnaKiosk)Object.assign(L,{body:0x9fa3a3,frame:0xb9bdbc,lower:galvanised,height:2.9,fascia:.42,sign:'grey',
    display:['drinks','snacks','tobacco'],sill:.78,hatch:true,door:false,extra:'board',sticker:false,awning:undefined,hip:undefined})
  if(hospitalDrinks.has(r.id))Object.assign(L,{sign:'beer',display:['drinks','snacks'],extra:'fridge',hatch:true,sill:.82})
  // Snacks and drinks at 151. The photograph shows red parasols but
  // does not identify a food chain or the 2026 tenant.
  const parasol=r.id===snackCounter||r.id==='sobornyi/151/drinks'
  if(parasol)Object.assign(L,{sign:'red',display:['drinks','snacks'],extra:'parasol',hatch:true,sill:.72})
  const mayak=r.id===snackAwning,brow=r.id===grassClub||mayak
  if(brow||r.id===serviceBooth||mall){
    L.sign=mall?'mall':r.id===grassClub?'grass':mayak?'mayak':'services'
    L.display=mall?['drinks','snacks']:brow?['menu','drinks']:['posters']
    L.hatch=true
    L.extra=undefined
    L.awning=undefined
    L.canopy=false
    L.sticker=false
  }
  const steel=0x6b706e,dark=0x3a4144,c=L.chamfer??0,foot=L.base?.25:.18
  // Shell, plinth, fascia band and the thin overhanging roof. A faceted
  // front is a narrower block ahead of the main box.
  for(const [width,depth,at] of c?[[w,d-c,-c/2],[w-2*c,c,v-c/2]]:[[w,d,0]]){
    block([0,foot/2,at],width+.06,foot,depth+.06,L.base??0x5b5e5a)
    block([0,(foot+top)/2,at],width,top-foot,depth,L.body)
  }
  block([0,top+L.fascia/2,0],w+.08,L.fascia,d+.08,signColor(L.sign))
  block([0,H+.04,0],w+.3,.08,d+.3,0x8d918e)
  if(L.hip)block([0,H+.08+L.hip/2,0],w+.34,L.hip,d+.34,0xa8261f,0,hip)
  const span=w-2*c-.16,glazed=glassTop-L.sill
  block([0,(L.sill+glassTop)/2,v+.006],span,glazed,.02,L.display[0]==='shutter'?0xb9bcb8:0x6a6660)
  if(mayak){
    // The red name is on the upper pitch. The lower canvas projects over
    // the counter, leaving the existing walk between the kiosks unobstructed.
    const width=w+.25,run=v+.14,rise=run*Math.tan(.39),tint=0x394443
    for(const s of [-1,1])
      block([0,H+.09+rise/2,s*run/2],width,run,run/Math.cos(.39),tint,s<0?Math.PI:0,slant)
    block([0,H+.11+rise,0],width,.044,.08,steel)
    block([0,H+.09,run],width,.092,.08,0xbcc3bb)
    block([0,H+.365,run-.12],2.21,.493,.06,tint)
    const atlas=kioskAtlas()
    face(0,H+.365,run-.082,2.21,.493,atlas.material,0xffffff,0,atlas.sign.get('mayak')!)
    block([0,top+.31,v+.48],width,.78,1.09,tint,0,slant)
    block([0,top+.094,v+.98],width,.145,.055,tint)
    block([0,top+.173,v+.98],width,.045,.067,0xbcc3bb)
    if(lod<2)for(let i=0;i<=6;i++){
      const u=width*(i/6-.5)
      rod([u,H+.13,run],[u,H+.13+rise,0],.023,0x9ea8a2)
      if(i%2===0)rod([u,top+.51,v],[u,top+.18,v+.98],.027,steel)
    }
  }else if(brow){
    const reach=1.62
    block([0,top-.05,v+reach/2],w+.18,.1,reach,signColor(L.sign))
    block([0,top-.119,v+reach],w+.18,.11,.044,0xf5eddb)
    if(lod<2)for(const side of [-1,1]){
      const u=side*(w/2-.06)
      rod([u,top+.28,v+.05],[u,top,v+reach-.05],.032,steel)
    }
  }
  if(university){
    // Keep the blue brow below the lettering even from a car. The same
    // projected counter and canopy silhouette survive page transitions.
    block([0,top-.1,v+.45],w+.18,.13,.96,0x18538d)
    block([0,1.02,v+.18],1.14,.075,.4,0xbec5c7)
  }
  if(lod>1){
    if(university||r.id===iceBooth){
      const atlas=kioskAtlas()
      face(0,top+L.fascia/2,v+.045,w+.08,L.fascia-.04,atlas.material,0xffffff,0,atlas.sign.get(L.sign)!)
    }
    return
  }
  shadow(0,0,w*1.5,d*1.5)
  coat.map??=weathering()
  const atlas=kioskAtlas()
  const front=(u:number,y:number,width:number,height:number,geo:T.BufferGeometry,vv=v+.05,rot=0)=>
    face(u,y,vv,width,height,atlas.material,0xffffff,rot,geo)
  // Panelled flanks and back. Glazed press and flower kiosks show stock on the sides.
  const wall=(top-foot)/2+foot,stock=(L.sill+glassTop)/2,flank=d-c,mid=-c/2
  face(0,wall,-v-.004,w,top-foot,coat,L.body,Math.PI)
  for(const s of [-1,1]){
    face(s*(w/2+.004),wall,mid,flank,top-foot,coat,L.body,s*Math.PI/2)
    if(L.sides){
      face(s*(w/2+.03),stock,mid,flank-.2,glazed,atlas.material,0xffffff,s*Math.PI/2,atlas.display.get(L.display[0])!)
      face(s*(w/2+.05),stock,mid,flank-.18,glazed,glass,0x9ec0c8,s*Math.PI/2)
    }else if(s===(h>.5?1:-1)&&L.display[0]!=='shutter')
      face(s*(w/2+.01),1.25,-.05*d,Math.min(1.3,d*.6),.95,atlas.material,0xffffff,s*Math.PI/2,atlas.display.get('posters')!)
    if(r.id!==iceBooth&&!mayak)face(s*(w/2+.045),top+L.fascia/2,0,d+.08,L.fascia-.04,atlas.material,0xffffff,s*Math.PI/2,atlas.sign.get(L.sign)!)
    if(c){
      // Diagonal facets carry the same panel, stock and glass as the front.
      const u=s*(w/2-c/2+.012),vv=v-c/2+.012,turn=s*Math.PI/4,width=c*Math.SQRT2
      face(u,(foot+L.sill)/2,vv,width,L.sill-foot,coat,L.body,turn)
      face(u,stock,vv,width,glazed,atlas.material,0xffffff,turn,atlas.display.get(L.display[0])!)
      face(u+s*.02,stock,vv+.02,width,glazed,glass,0x9ec0c8,turn)
      face(u,(top+glassTop)/2,vv,width,top-glassTop,coat,L.body,turn)
    }
  }
  if(L.poster)face(w/2+.02,1.3,0,d*.55,1.35,atlas.material,0xffffff,Math.PI/2,atlas.display.get(L.poster)!)
  face(0,(foot+L.sill)/2,v+.004,w-2*c,L.sill-foot,coat,L.lower??L.body)
  if(L.sticker&&L.sill>.6)front(-span/2+.3,(foot+L.sill)/2+.04,.34,.34,atlas.display.get('balls')!,v+.012)
  if(!mayak)face(0,top+L.fascia/2,v+.045,w+.08,L.fascia-.04,atlas.material,0xffffff,0,atlas.sign.get(L.sign)!)
  // Front glazing in bays of about a metre, one optionally a glazed door.
  const bays=Math.max(1,Math.round(span/(r.id===patriotychnaKiosk?1.3:1.05))),bay=span/bays
  const doorBay=L.door?bays-1:-1
  for(let i=0;i<bays;i++){
    const u=-span/2+bay*(i+.5)
    if(i===doorBay){
      block([u,(.18+glassTop)/2,v+.012],bay-.06,glassTop-.18,.03,0x3b4140)
      front(u,(.25+glassTop)/2,bay-.2,glassTop-.32,atlas.display.get(type==='flowers'?'flowers':'posters')!,v+.03)
      continue
    }
    const goods=L.display[i%L.display.length]
    face(u,(L.sill+glassTop)/2,v+.05,bay-.04,glazed,goods==='shutter'?atlas.shut:atlas.material,0xffffff,0,atlas.display.get(goods)!)
  }
  face(0,(L.sill+glassTop)/2,v+.075,span,glazed,glass,0x9ec0c8)
  // The small serving hatch with its counter, in the bay nearest the middle.
  const middle=Math.floor((bays-1)/2),hatchBay=middle===doorBay?0:middle
  const hu=-span/2+bay*(hatchBay+.5)
  if(L.hatch&&hatchBay!==doorBay){
    const hy=Math.max(L.sill+.12,1.02)
    block([hu,hy+.24,v+.08],Math.min(.5,bay*.62),.5,.016,L.frame)
    block([hu,hy+.24,v+.088],Math.min(.42,bay*.54),.42,.012,dark)
    block([hu,hy-.02,v+.13],Math.min(.62,bay*.8),.04,.26,steel)
  }
  if(university){
    // A shallow rotisserie case in the right bay uses the existing
    // cylinder and steel batches, without a light or a new material.
    const u=span/2-bay/2
    block([u,1.49,v+.096],bay-.1,.99,.032,0x3e312c)
    for(const side of [-1,1])block([u+side*.32,1.5,v+.13],.07,.81,.04,0xe85a20)
    block([u,1.49,v+.235],.036,.99,.036,steel)
    block([u,1.04,v+.235],.59,.045,.36,steel)
    const slices=lod?3:7
    for(let i=0;i<slices;i++){
      const width=.26+.21*i/slices
      block([u,1.12+.74*(i+.5)/slices,v+.235],width,.74/slices+.01,.23,i%2?0x93461e:0xc97a31,0,round)
    }
  }
  // Fridges, chests, tables and parasols get their own blockers and stay
  // out of walls, roads and the neighbouring booth.
  const extra=L.extra,shadeU=parasol?(r.id===snackCounter?.84:-.84):-w/2-1.3,shadeV=v+(parasol?1.26:1.1)
  if(extra==='fridge'&&place(w/2+.5,v-.3,.4)){
    const u=w/2+.5,red=h>.5?0xc8201f:0x163f99
    block([u,1,v-.3],.62,1.85,.62,red)
    front(u,1.05,.48,1.35,atlas.display.get('drinks')!,v+.015)
    face(u,1.05,v+.02,.5,1.37,glass,0xcfe3ea)
  }else if(extra==='chest'&&place(-(w/2+.62),v-.25,.5)){
    const u=-(w/2+.62)
    block([u,.42,v-.25],.95,.84,.62,0xf4f4f0)
    block([u,.86,v-.25],.9,.05,.58,0x9fc8e0)
    block([u,.55,v+.065],.95,.26,.01,0x1f58b5)
  }else if(extra==='buckets'&&[-1,0,1].every(k=>place(k*(w/2-.4),v+.45,.3))){
    for(let k=0;k<5;k++){
      const u=-w/2+.35+k*(w-.7)/4,step=k%2?.0:.22
      block([u,step/2,v+.45],.36,step+.01,.42,0x8c8f8a)
      block([u,step+.18,v+.45],.26,.36,.26,0x3a4f6d,0,round)
      block([u,step+.52,v+.45],.42,.36,.42,[0xd0142c,0xf6f2ea,0xf7c51e,0xe86aa4,0xff7b2e][(k+Math.floor(h*9))%5],0,round)
    }
  }else if(extra==='table'&&place(w*.15,v+1.6,.4)){
    const u=w*.15,vv=v+1.6
    rod([u,0,vv],[u,1.05,vv],.06,steel)
    block([u,1.08,vv],.7,.04,.7,0xe8e8e2,0,round)
    block([u,.02,vv],.45,.04,.45,steel,0,round)
  }else if(extra==='parasol'&&free(shadeU,shadeV,1.2)&&place(shadeU,shadeV,.1)){
    const u=shadeU,vv=shadeV
    rod([u,0,vv],[u,2.3,vv],.05,0xe9e9e3)
    block([u,2.18,vv],2.4,.4,2.4,0xc8201f,0,cone)
    block([u,1.96,vv],2.36,.08,2.36,0xf2efe6,0,round)
  }else if(extra==='board'&&place(w/2+.4,v+.4,.35)){
    const u=w/2+.4
    block([u,.5,v+.4],.05,1,.56,0x2a2a2a)
    for(const s of [-1,1])block([u+s*.03,.6,v+.4],.01,.62,.48,0x1b1b1b)
  }
  // Arched blue polycarbonate over the queue, on two posts at the kerb side.
  const posts:[number,number][]=[[-(w/2-.08),v+2.25],[w/2-.08,v+2.25]]
  if(L.canopy&&posts.every(([u,vv])=>free(u,vv,.08))&&posts.every(([u,vv])=>place(u,vv,.08))){
    f.shell(0,H-.12,v+1.15,w+.3,.7,2.3,sheet,0x3f86d1,arch)
    for(const [u,vv] of posts)rod([u,0,vv],[u,H-.1,vv],.07,0x2f62a8)
  }
  if(lod)return
  // Mullions, sill and the roller-shutter boxes above each bay.
  for(let i=0;i<=bays;i++)block([-span/2+bay*i,(L.sill+glassTop)/2,v+.08],.05,glazed+.04,.05,L.frame)
  block([0,L.sill,v+.08],span+.05,.05,.07,L.frame)
  block([0,glassTop+.04,v+.07],span+.05,.08,.12,0xb3b6b1)
  for(let i=0;i<bays;i++)if(i!==doorBay)rod([-span/2+bay*i+.06,glassTop+.04,v+.14],[-span/2+bay*(i+1)-.06,glassTop+.04,v+.14],.035,0x8e918d)
  if(L.awning){
    // A striped canvas awning, propped on rods from the fascia.
    const reach=L.awning,drop=.38,yy=top-.05
    const color=type==='shawarma'?0xc8201f:type==='coffee'?0x7a4a2c:signColor(L.sign)
    for(let k=0;k<6;k++)block([-w/2+(k+.5)*w/6,yy-drop/2,v+reach/2],w/6,1,reach,k%2?0xf2efe6:color,0,slant)
    block([0,yy-drop-.06,v+reach],w,.16,.03,color)
    for(const s of [-1,1])rod([s*(w/2-.05),yy,v+.04],[s*(w/2-.05),yy-drop,v+reach],.025,steel)
  }
}

// The 17 August view shows a low white stall and a stretched canvas
// peak. Its four uprights stand on the same solid as the serving counter.
const tentProfile=[new T.Vector2(3.14,2.56),new T.Vector2(1.947,3.344),
  new T.Vector2(.816,4.625),new T.Vector2(.094,6.12)]
const canvasPeak=new T.LatheGeometry(tentProfile,12)
function tent({block,rod,shadow}:Frame,r:MapDetail,lod:number){
  const {width:w,depth:d}=kioskSize(r),fabric=0xfff8e8,cream=0xe4dac9
  block([0,.43,0],w,1.1,d,cream)
  block([0,1,0],w+.18,.09,d+.18,0x87715d)
  for(const u of [-1,1])for(const v of [-1,1]){
    block([u*(w/2-.08),1.74,v*(d/2-.08)],.09,1.51,.09,cream)
  }
  block([0,2.47,0],6.24,.23,6.24,cream,0,round)
  block([0,0,0],1,1,1,fabric,0,canvasPeak)
  block([0,6.135,0],.14,.16,.14,cream,0,round)
  if(lod>1)return
  shadow(0,0,6.8,6.8)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    for(let j=1;j<tentProfile.length;j++){
      const p=tentProfile[j-1],q=tentProfile[j]
      rod([x*p.x,p.y,z*p.x],[x*q.x,q.y,z*q.x],.024,cream)
    }
  }
}

// The July street photo shows an octagonal end on a narrow pedestal.
// Share one hull across LODs, keeping its bounds on the collision plan.
const capsule=new T.CylinderGeometry(.5,.5,1,8,1,false,Math.PI/8).rotateX(Math.PI/2)
function coffeeCapsule({block,face,shadow}:Frame,r:MapDetail,lod:number){
  const {width:w,depth:d}=kioskSize(r),v=d/2,blue=0x26275c
  block([0,.25,0],w*.72,.69,d*.8,blue)
  block([0,1.49,0],w/Math.cos(Math.PI/8),2.1,d,0x326162,0,capsule)
  block([0,1.5,v+.01],1.76,1.03,.064,0x202527)
  block([0,1.01,v+.12],1.84,.08,.32,0xc5c6b8)
  const atlas=kioskAtlas()
  const label=(y:number,z:number,width:number,sign:'lavazza'|'takeaway')=>
    face(0,y,z,width,width*.173,atlas.material,0xffffff,0,atlas.sign.get(sign)!)
  label(.28,d*.4+.008,1.73,'lavazza')
  label(2.187,v+.036,1.43,'lavazza')
  if(lod>1)return
  shadow(0,0,w+.28,d+.28)
  block([0,1.87,v+.101],1.87,.24,.14,blue)
  label(1.87,v+.18,1.28,'takeaway')
  for(const s of [-1,1]){
    block([s*.89,1.5,v+.09],.064,1.04,.09,0x193434)
    block([s*(w/2+.008),1.48,0],.038,.76,d*.85,blue)
    face(s*(w/2+.03),1.56,0,1.43,.34,atlas.material,0xffffff,s*Math.PI/2,atlas.sign.get('lavazza')!)
    face(s*(w/2+.03),1.31,0,1.12,.16,atlas.material,0xffffff,s*Math.PI/2,atlas.sign.get('takeaway')!)
  }
  if(lod)return
  face(-.49,1.39,v+.059,.67,.63,atlas.material,0xffffff,0,atlas.display.get('menu')!)
  for(let i=0;i<3;i++){
    const u=.28+i*.19
    block([u,1.152,v+.13],.115,.202,.115,blue,0,round)
    block([u,1.254,v+.13],.135,.025,.135,0xf3eddd,0,round)
  }
}

// A trade is inferred from the area, nearby stops and neighbouring booths.
export function kioskSetting(w:World,c:Cell,r:MapDetail){
  const p=r.p[0]
  const stop=c.covers.some(o=>(o.kind==='shelter'||o.kind==='bus_stop')&&distance(o.p[0],p)<40)||
    w.near(...p).items.some(i=>i.type==='bus_stop'&&distance(i.p,p)<40)
  const row=c.covers.filter(o=>o.kind==='kiosk'&&o.id!==r.id&&distance(o.p[0],p)<16).length
  return {stop,row}
}

export function drawKiosk(batch:Batch,r:MapDetail,w:World,c:Cell,lod:number,blocks:Blocker[]){
  const [x,z]=r.p[0],{width,depth}=kioskSize(r)
  batch.beginProp?.('kiosk',x,w.height(x,z),z)
  batch.surface?.(r,width,depth)
  kioskBody(batch,r,w,c,lod,blocks)
  batch.endProp?.()
}
function kioskBody(batch:Batch,r:MapDetail,w:World,c:Cell,lod:number,blocks:Blocker[]){
  const f=frameFor(batch,r,w.height),at=frame(r)
  if(r.id===mallTent)return tent(f,r,lod)
  if(r.id===parkBooth)return temple(f,r,lod)
  if(r.id===coffeeBooth)return coffeeCapsule(f,r,lod)
  const setting=kioskSetting(w,c,r),type=kioskType(r,setting)
  if(type==='legacy')return legacy(f,r,lod)
  const free=(u:number,v:number,radius:number)=>{
    const [x,z]=at(u,v)
    return !w.wall(x,z,radius)&&!blocks.some(([bx,bz,br])=>Math.hypot(x-bx,z-bz)<br+radius)&&
      w.near(x,z).edges.every(e=>!isDrive(e.r)||distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+radius+.4)
  }
  // Rows of booths keep their extras inside the front zone only.
  const place=(u:number,v:number,radius:number)=>{
    if(setting.row&&Math.abs(u)>kioskSize(r).width/2||!free(u,v,radius))return false
    blocks.push([...at(u,v),radius])
    return true
  }
  const unit=hospitalRow.get(r.id)
  if(unit&&unit.trade!=='press')return hospitalCounter(f,unit,lod,place)
  modern(f,r,type,lod,free,place)
}
