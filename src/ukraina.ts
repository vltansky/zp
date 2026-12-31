import {midaStair} from './places/entrances/ukraina.ts'
import {jobsCafe,jobsReturn} from './ukrainaCafe.ts'
import {riser,tread} from './stairDimensions.ts'
import {mallYard,rearBlock} from './ukrainaYard.ts'
import {mallArt} from './ukrainaPrints.ts'
import {displayGlass} from './shopGlass.ts'
import {Face,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

const limestone=0xbeb8a4, joint=0x827e70, cladding=0x829196, satin=0x68767b
const mullion=0x495455, roof=0x686b62, navy=0x164276, gold=0xb8a45c
const podiumHeight=7.25, blockHeight=21.2

function jointed(f:Face,x:number,y:number,w:number,h:number,d:number,tint:number,seam:number,lod:number){
  f.panel(x,y,w,h,d,tint,f.batches.plain,3.7,.93)
  const cols=Math.max(1,Math.round(w/2.04))
  const rows=Math.max(1,Math.round(h/1.08))
  if(lod<2)for(let i=1;i<cols;i++)f.panel(x-w/2+i*w/cols,y,.023,h,d+.009,seam)
  for(let i=1;i<rows;i++)f.panel(x,y+i*h/rows,w,.026,d+.011,seam)
}

function glazed(f:Face,x:number,y:number,w:number,h:number,d:number,cols:number,lod:number,tint:number,seed:number){
  f.box(x,y,w+.14,h+.14,d-.025,.15,mullion)
  f.pane(x,y+.065,w,h,d,(seed%4)+4,tint)
  if(lod<2)for(let i=1;i<cols;i++)f.box(x-w/2+i*w/cols,y+.04,.047,h+.06,d+.034,.062,mullion)
}

// A mapped door belongs to one chord. Project it before choosing display bays.
function doorway(f:Face,entrances:Point[]){
  for(const [x,z] of entrances){
    const dx=x-f.x,dz=z-f.z,u=dx*f.u+dz*f.v
    if(u>1.2&&u<f.length-1.2&&Math.abs(dx*f.v-dz*f.u)<.2)return u
  }
}

function cornerEntrance(f:Face,x:number,y:number,lod:number){
  const w=f.length
  f.panel(w/2,y,w,3.83,.24,mullion)
  f.pane(w/2,y+2.65,w-.18,1.04,.27,5,0x91a5ae)
  for(const side of [-1,1]){
    f.pane(x+side*.57,y+.08,1.05,2.44,.27,5,0x89a2ac)
    const gap=side<0?x-1.14:w-x-1.14
    if(gap>.18)f.pane(x+side*(1.14+gap/2),y+.08,gap-.12,2.44,.27,5,0x89a2ac)
    if(lod===0)f.box(x+side*.14,y+.91,.05,.52,.38,.1,0xb9c4bd)
  }
  f.box(x,y+.01,2.32,.06,.36,.18,satin)
}

function podium(f:Face,y:number,lod:number,publicFace:boolean,door?:number){
  const w=f.length, c=w/2
  f.box(c,y+3.83,w,.83,publicFace?1.02:.22,publicFace?1.09:.29,satin,true)
  if(!publicFace||w<2)return
  if(door!==undefined)return cornerEntrance(f,door,y,lod)
  const bays=Math.max(1,Math.round(w/4.8)), bay=w/bays
  for(let i=0;i<bays;i++){
    const x=(i+.5)*bay
    displayGlass(f,x,y+.14,bay*.92,3.56,i%4)
    if(lod<2)for(let k=-1;k<=1;k++)f.box(x+k*bay*.23,y+.1,.06,3.62,.324,.11,mullion)
    f.box(x-bay/2+.067,y,.24,3.84,.36,.37,cladding)
    if(lod<2){
      f.panel(x,y+2.64,bay*.92,.061,.336,mullion)
      f.panel(x,y+.11,bay*.92,.22,.336,0x4d5555)
    }
    if(lod===0&&i%3===1){
      f.box(x,y+.29,.066,2.34,.349,.046,mullion)
      for(const side of [-1,1])f.box(x+side*.14,y+1.13,.054,.37,.39,.065,0xaeb0a4)
    }
  }
}

function shoeEntrance(f:Face,y:number,lod:number){
  const c=f.length/2,{width,landing,count}=midaStair
  const stone=0x815444
  f.box(c,y+3.83,f.length,.83,1.02,1.09,satin,true)
  f.box(c,y-.92,width,.92,landing,landing,stone,true)
  for(let i=1;i<count;i++){
    f.box(c,y-.92,width,.92-i*riser,landing+tread*i,tread,stone,true)
    if(lod<2)f.box(c,y-i*riser-.032,width,.032,landing+tread*i+.01,tread,0xb18773)
  }
  f.panel(c,y,f.length,3.83,.2,0xded8c9)
  for(let i=0;i<5;i++){
    const x=c-1.63+i*1.06
    f.pane(x,y+.11,1,2.87,.236,5,0x9babaf)
    f.box(x,y+2.39,1.03,.061,.28,.06,0xb5b6b1)
    if(lod===0&&i<2)f.box(x+(i?-.39:.39),y+.94,.05,.56,.35,.1,satin)
  }
}

function stripe(f:Face,points:number[],y:number,d:number,far:boolean){
  const [a,b,c,e]=points
  for(const offset of [0,.30]){
    const h=offset===0?.135:.28
    const bend=far?-.78:.78
    const z=y+offset
    f.poly([a,z,d],[b,z,d],[b,z+h,d],[a,z+h,d],navy)
    f.poly([b,z,d],[c,z+bend,d],[c,z+bend+h,d],[b,z+h,d],navy)
    f.poly([c,z+bend,d],[e,z+bend,d],[e,z+bend+h,d],[c,z+bend+h,d],navy)
  }
}

function roofSign(f:Face,top:number,lod:number){
  const w=f.length,c=w/2
  const d=-.38
  const title='УКРАЇНА', step=w*.061
  for(const [i,ch] of [...title].entries()){
    const x=c+(i-3)*step
    f.text(ch,x,top+.37,step*1.18,d,gold,true)
    if(lod<2)f.box(x,top,.061,1.72,d-.12,.053,0x687271,true)
  }
  stripe(f,[w*.157,w*.244,w*.27,w*.295],top+.61,d,false)
  stripe(f,[w*.705,w*.73,w*.756,w*.843],top+1.39,d,true)
  for(const [name,offset,width] of [['ТОРГОВИЙ',.076,.124],['ЦЕНТР',.921,.086]] as const){
    for(const [i,ch] of [...name].entries()){
      f.text(ch,w*(offset+width*((i+.5)/name.length-.5)),top+.35,w*.028,d,0x584c37)
    }
  }
  if(lod<2)for(const share of [.045,.113,.158,.24,.277,.726,.758,.839,.882,.954]){
    f.box(w*share,top,.043,share>.24&&share<.76?1.56:1.25,d-.064,.052,0x606b69,true)
  }
}

function artwork(f:Face,id:keyof typeof mallArt,x:number,y:number,w:number,h:number,d:number){
  const [l,t,du,dv]=mallArt[id]
  f.imprint(x,y,w,h,d,l,t,du,dv)
}

function adPanels(f:Face,y:number){
  const w=f.length
  for(const [id,share,tint] of [['allo',.083,0x953d23],['child',.922,0x753053]] as const){
    f.box(share*w,y+4.63,w*.114,12.92,.171,.125,0x474943)
    f.panel(share*w,y+4.72,w*.112,12.73,.18,tint)
    artwork(f,id,share*w,y+11.085,w*.112,6.365,.204)
    artwork(f,id==='allo'?'alloBase':'childBase',share*w,y+4.72,w*.112,6.365,.204)
  }
  f.box(w*.503,y+4.72,w*.724,3.05,.213,.162,0xabbac0)
  f.panel(w*.503,y+4.68,w*.724,.096,.23,0x404c51)
  artwork(f,'word',w*.54,y+5.22,w*.283,2.29,.268)
  artwork(f,'leaf',w*.356,y+4.82,3.20,3.97,.281)
}

// Positions in the rectified front of walk121. The four hanging ornaments
// sit above the windows. The smaller ones alternate between piers and lintels.
function reliefs(f:Face,y:number,lod:number){
  const w=f.length
  for(const x of [.205,.39,.573,.757])
    artwork(f,'wreath',x*w,y+18.17,1.83,1.99,.222)
  for(const x of [.205,.819])
    artwork(f,'spray',x*w,y+11.52,2.12,1.88,.217)
  if(lod===2)return
  for(const [level,marks] of [[15.54,[.269,.511,.752]],[12.74,[.39,.632]],[9.59,[.269,.511,.752]]] as const){
    for(const x of marks)artwork(f,'sprig',x*w,y+level-.49,1.04,1.05,.212)
  }
}

function front(f:Face,y:number,top:number,lod:number){
  const w=f.length,c=w/2
  podium(f,y,lod,true)
  f.box(c,y+3.56,w,.25,.384,.108,0x252a28)
  f.panel(c,y+3.78,w,.076,1.034,0x333b3d)
  f.panel(c,y+4.54,w,.092,1.034,0xb1b5ad)
  if(lod<2)for(let i=1;i<36;i++)f.panel(w*i/36,y+3.84,.026,.7,1.033,0x4e5a5f)
  jointed(f,c,y+4.66,w,top-y-4.66,.051,cladding,0x566468,lod)
  const span=w*.6851, origin=w*.1657
  const tile=span/34, base=y+7.73, rise=(top-base)/13
  f.panel(origin+span/2,base,span,top-base,.075,0x958d7d)
  if(lod===2){
    // The panel grid collapses first, while the five full-height stone
    // piers between measured window bays retain their relief.
    f.panel(origin+span/2,base,span,top-base,.085,limestone)
  }
  else for(let i=0;i<34;i++){
    for(let j=0;j<13;j++){
      const shade=(i*17+j*31+i*j)%7
      f.panel(origin+tile*(i+.5),base+j*rise+.016,tile-.027,rise-.029,.087,
        [0xb4a88f,0xb7ae96,0xb4a891,0xafa48d,0xbbb099,0xb5ab96,0xb4aa95][shade],f.batches.plain,3,.966)
    }
  }
  for(let i=0;i<5;i++){
    const x=origin+tile*(5+i*6)
    f.box(x,base,tile*2-.14,top-base-.12,.194,.113,0xb4a88f)
    if(lod<2)for(let j=1;j<13;j++)f.panel(x,base+j*rise,tile*2-.14,.031,.198,joint)
  }
  for(const h of [10.02,13.2,16.38,19.04]){
    f.panel(origin+span/2,y+h+1.14,span,.105,.096,0x888170)
    if(lod===0)f.panel(origin+span/2,y+h+1.22,span,.045,.12,0xddd4bc)
  }
  for(let i=0;i<6;i++){
    const x=origin+tile*(2+i*6)
    for(const [row,level] of [10.02,13.2,16.38].entries()){
      const width=tile*4-.034, bottom=y+level
      f.panel(x,bottom-.07,width+.24,1.28,.109,0x292f32)
      // Recess the glass between projecting stone reveals. Keep their
      // dark backing on the far wall after the side faces drop away.
      for(const side of [-1,1])
        f.box(x+side*(width*.5+.055),bottom,.11,1.08,.305,.205,side<0?0x827d70:0xb5ad9a)
      // Each half uses a two-light atlas cell without a domestic transom.
      const style=[2,5,8,11][(i+row)%4]
      for(const side of [-1,1])f.pane(x+side*width/4,bottom,width/2,1.08,.13,style,0xaebeca)
      if(lod<2){
        for(const k of [-1,0,1])f.panel(x+k*width/4,bottom,.091,1.11,.158,0x9d9f90)
      }
      f.box(x,bottom-.09,width+.32,.14,.38,.29,0xd3cab5)
      f.box(x,bottom+1.027,width+.26,.155,.31,.21,0x58564c)
    }
  }
  f.box(c,top-.32,w,.215,.265,.24,0x545952)
  f.box(c,top-.115,w,.194,.445,.51,0xc7c5b9,true)
  adPanels(f,y)
  reliefs(f,y,lod)
  roofSign(f,top,lod)
}

function returnWall(f:Face,y:number,top:number,lod:number){
  const w=f.length
  const band=w*.32
  jointed(f,band*.5,y+podiumHeight,band,top-y-podiumHeight,.056,cladding,0x69777a,lod)
  jointed(f,w*.465,y+podiumHeight,w*.29,top-y-podiumHeight,.056,0x85969e,0x5b686e,lod)
  jointed(f,w*.805,y+podiumHeight,w*.39,top-y-podiumHeight,.056,limestone,joint,lod)
  for(const [i,h] of [8.25,11.19,14.26,16.91].entries()){
    for(const center of [.373,.534])glazed(f,w*center,y+h,w*.1,1.13,.124,3,lod,0xa4b6bc,i)
    if(i<3)for(const center of [.69,.784]){
      f.box(w*center,y+h-.1,.84,1.79,.146,.08,0x575953)
      f.pane(w*center,y+h,.64,1.59,.164,2,0x8d9694)
    }
  }
  f.box(band*.52,y+7.45,band*.78,10.65,.105,.054,0x6e909f)
  artwork(f,'tour',band*.52,y+7.49,band*.776,10.57,.141)
  if(lod<2){
    for(const x of [.74,1.78,2.68,4.08,5.09,6.83,8.94,10.63,12.88]){
      f.box(x,top,.066,x>2&&x<4.2?1.51:.86,-.41,.074,0x52615d,true)
    }
    f.box(8.77,top+.64,8.24,.043,-.41,.072,0x52615d,true)
  }
  stripe(f,[.6,1.84,2.49,4.17],top+.61,-.32,false)
  f.text('ТОРГОВИЙ',7.03,top+.44,1.08,-.32,0x584c37)
  f.text('ЦЕНТР',11.78,top+.44,1.08,-.32,0x584c37)
}

// The curved shop fascia belongs to the four short chords of the OSM
// return. Advance by arc length so characters stay on their own wall even
// when a chord is shorter than a whole word.
function cornerShops(faces:Face[],street:number,y:number,lod:number){
  const face=(i:number)=>faces[(street+i)%faces.length]
  const arc=[face(3),face(4),face(5),face(6)]
  const length=arc.reduce((n,f)=>n+f.length,0)
  const title='MEGASPORT',spacing=length*.803/title.length
  let start=0
  for(const f of arc){
    const w=f.length,c=w/2
    f.box(c,y+4.67,w,2.57,.125,.13,0x969e9d,true)
    f.box(c,y+6.98,w,.2,.18,.19,0x657071,true)
    if(lod<2)f.panel(c,y+4.75,w,.055,.149,0xc9c8b2)
    for(const [i,ch] of [...title].entries()){
      const x=length/2+spacing*(i-(title.length-1)/2)-start
      if(x>=0&&x<w)f.text(ch,x,y+4.95,1.83,.202,navy)
    }
    start+=w
  }
  const corner=face(1),mid=corner.length/2
  jointed(corner,mid,y+4.66,corner.length,2.59,.079,cladding,0x59696e,lod)
  corner.panel(mid,y+5.09,corner.length*.51,1.28,.126,0x3a858a)
  corner.poly([mid-.91,y+5.5,.14],[mid-.68,y+5.4,.14],
    [mid+.92,y+5.96,.14],[mid+.72,y+6.05,.14],0xd1d9cc)
  const last=face(8),c=last.length/2
  last.box(c,y+4.67,last.length,2.53,.132,.14,0x5b504a)
  // February 2021 view from Zaitseva: the upper sign and the red
  // direction board flank the shoe shop entrance beside the curved glass.
  const red=0xb81f35,white=0xfff6eb
  last.panel(c,y+4.82,last.length*.93,2.14,.153,red)
  last.text('MIDA',c,y+4.88,1.72,.2,white)
  last.panel(c,y+6.54,4.08,.062,.208,white)
  for(const a of [-.22,0,.22]){
    const h=a===0?.31:.21
    last.poly([c+a-.13,y+6.6,.21],[c+a+.13,y+6.6,.21],[c+a,y+6.6+h,.21],[c+a,y+6.6+h,.21],white)
  }
  const post=.72
  last.box(post,y+.09,.89,3.04,.43,.19,red)
  last.text('MIDA',post,y+2.63,.34,.45,white)
  last.text('2',post,y+1.68,.67,.45,white)
  last.text('ПОВЕРХ',post,y+1.39,.22,.45,white)
  last.panel(post-.08,y+.86,.43,.11,.45,white)
  last.poly([post+.1,y+.68,.45],[post+.33,y+.91,.45],[post+.1,y+1.15,.45],[post+.1,y+1.15,.45],white)
  last.box(c,y+3.16,last.length,.71,.453,.23,0x393938)
  last.text('OGGI',c,y+3.17,.72,.49,0xe3dfd0)
  // The photograph shows a projecting fascia with a dark soffit. Its
  // contact line is visible in shade even outside the near shadow cascade.
  for(const n of [1,3,4,5,6,8]){
    const f=face(n)
    f.panel(f.length/2,y+3.71,f.length,.135,.375,0x2c3436)
    if(lod<2)f.panel(f.length/2,y+4.5,f.length,.074,1.04,0xbcbeb5)
  }
}

// Archive street views walk121 and walk126 (2015) show the Sobornyi
// elevation and Zaitseva return. Color, setback and heights are estimated
// from the photos. Lettering and banner motifs are generated from geometry.
// https://img-fotki.yandex.ru/get/5204/11705260.24/0_11610a_5ef6fbbf_XL.jpg
// https://img-fotki.yandex.ru/get/9802/11705260.24/0_11610f_e3485fa0_XL.jpg
export function ukraina(b:Batches,ring:Point[],y:number,bottom:number,lod:number,
  cap:(b:Batches,ring:Point[],top:number,tint:number)=>void,height:Elevation=()=>y,entrances:Point[]=[]){
  const low=y+podiumHeight,top=y+blockHeight
  // The long northeast-facing edge runs from the east wing toward Zaitseva.
  const faces=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  const streetIndex=faces.findIndex(f=>f.length>110&&f.u<0&&f.v<0)
  const street=faces[streetIndex]
  cap(b,ring,low,roof)
  for(const [i,f] of faces.entries()){
    const edge=(i-streetIndex+ring.length)%ring.length
    if(street&&edge>=10){
      // Smooth facing around the recessed parking entrance. The weathered
      // render continues around the back of the building.
      const court=edge<=15
      f.panel(f.length*.5,bottom,f.length,low-bottom,0,court?limestone:0xb4b8b5,court?b.plain:b.stucco)
      if(edge===15)jobsCafe(f,low,lod,height)
      else if(edge===14)jobsReturn(f,low,lod,height)
      else mallYard(f,y,low,lod,height,doorway(f,entrances))
      continue
    }
    f.panel(f.length*.5,bottom,f.length,low-bottom,0,cladding,b.paint)
    if(f===street)continue
    if(edge===8)shoeEntrance(f,y,lod)
    else podium(f,y,lod,streetIndex>=0&&edge>=1&&edge<=9,doorway(f,entrances))
  }
  if(!street)return
  const end=street.length-.39,start=end-55.7,depth=-25.4
  const point=(x:number,d:number):Point=>[street.x+x*street.u-d*street.v,street.z+x*street.v+d*street.u]
  // Keep the measured front bays. At the back the higher roof follows the
  // inset between the two loading courts, stopping inside the OSM footprint.
  const high=[point(start,0),point(end,0),point(end,depth),
    point(street.length-31.6,depth),point(street.length-31.6,-58.6),
    point(street.length-79,-58.6),point(street.length-79,depth),point(start,depth)]
  cap(b,high,top,roof)
  for(const [i,a] of high.entries()){
    const f=new Face(a,high[(i+1)%high.length],b)
    if(i>=3&&i<=5)rearBlock(f,low,top,lod)
    else if(i!==0)jointed(f,f.length*.5,low,f.length,top-low,0,limestone,joint,lod)
    if(i===0)front(f,y,top,lod)
    if(i===1)returnWall(f,y,top,lod)
  }
  const lowerFront=new Face(point(0,0),point(start,0),b)
  podium(lowerFront,y,lod,true)
  jointed(lowerFront,start*.5,y+4.66,start,podiumHeight-4.66,.05,cladding,0x677478,lod)
  // The black Brocard panel sits on the low wing. Its lettering comes
  // from the 2016 survey, its extent from the eastward panorama pair.
  lowerFront.panel(start*.424,y+4.81,8.6,1.49,.076,0x24212a)
  lowerFront.text('BROCARD',start*.424,y+5.08,.92,.102,0xf7f3eb)
  // Preserve the estimated eastern shops.
  for(const [share,label,tint] of [[.63,'ВЗУТТЯ',0x745347],[.84,'ОДЯГ',0x585755]] as const){
    lowerFront.panel(start*share,y+4.81,start*.18,1.49,.076,tint)
    lowerFront.text(label,start*share,y+5.14,.72,.093,0xe6d8c2)
  }
  cornerShops(faces,streetIndex,y,lod)
}
