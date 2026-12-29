import {passageShops} from './poliakShops.ts'
import type {Face,Vertex} from './masonry.ts'
import {condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'
import {cornerBalcony} from './poliakCorner.ts'
import {balcony,cornice,light,medal,opening,order,plaster,rail,railing,ring,shade,stone,type Balcony,type Lod} from './poliakStone.ts'

function dormer(f:Face,x:number,y:number,lod:Lod){
  const a=x-1.056,b=x+1.056,d=-1.32
  f.box(x,y+.32,1.91,1.065,d,1.97,0xc3ab94,true)
  f.poly([a,y+1.322,d],[b,y+1.322,d],[x,y+2.105,d],[x,y+2.105,d],plaster)
  f.poly([a,y+1.35,d],[x,y+2.13,d],[x,y+2.13,d-2.73],[a,y+1.35,d-2.73],0x834737)
  f.poly([x,y+2.13,d],[b,y+1.35,d],[b,y+1.35,d-2.73],[x,y+2.13,d-2.73],0x8f5040)
  f.panel(x,y+.472,.796,1.04,d+.021,0x4c4543)
  if(lod===2)return
  for(const s of [-1,1])strip(f,x,y+2.083,x+s*1.16,y+1.283,d+.051,.129,0x66554f)
  for(let i=0;i<5;i++)f.panel(x,y+.554+i*.166,.772,.059,d+.038,0x9b8a7b)
}

function hipRoof(f:Face,y:number,north:boolean,long:boolean,lod:Lod){
  const span=f.length
  const ridge:Vertex=[6.8,y+2.64,-7],end:Vertex=[span-6.8,y+2.64,-7]
  f.poly([-.28,y,.31],[span+.28,y,.31],end,ridge,0x965043)
  f.poly([span+.28,y,-14],[-.28,y,-14],ridge,end,0x7a4d41)
  f.poly([-.28,y,-14],[-.28,y,.31],ridge,ridge,0x885747)
  f.poly([span+.28,y,.31],[span+.28,y,-14],end,end,0x865141)
  const counts=long?(north?8:7):4
  for(let i=0;i<counts;i++){
    const x=(i+.63)*span/counts
    const w=north?1.059:2.298
    f.box(x,y+1.07,w,2.434,-2.697,.943,0xc9b49d,true)
    f.box(x,y+3.46,w+.23,.137,-2.627,1.149,shade,true)
    if(lod!==2){
      f.box(x,y+3.33,w+.086,.106,-2.658,1.017,plaster)
      if(i%2===1&&x<span-8)dormer(f,x+4.752,y,lod)
    }
  }
  if(lod===2)return
  // The 2014 views show dozens of standing seams. All panels converge
  // towards the ridge, so none extend past the sloping hip at either end.
  const count=Math.floor(span/.668)
  for(let i=0;i<count;i++){
    const x=i/count*span,z=6.8+(span-13.6)*i/count
    f.poly([x,y+.036,.31],[x+.041,y+.036,.31],[z+.037,y+2.675,-7],[z,y+2.675,-7],0x693831)
  }
  for(const h of [.753,.952])f.panel(span*.5,y+h,span,.028,.005,rail)
  for(let i=.5;i<span-.3;i+=lod?1.14:.569)f.panel(i,y+.272,.031,.701,.027,rail)
  if(lod===0)for(const t of [.203,.481,.741]){
    const x=span*t,v=y+3.962+x%2
    f.box(x,y+1.184,.049,v-y-1.184,-3.21,.051,rail)
    f.panel(x,v,1.641,.032,-3.19,rail)
    for(let j=-2;j<=2;j++)f.panel(x+j*.313,v-.159,.034,.31,-3.176,rail)
  }
}

function stairs(f:Face,x:number,y:number,upper:number,lod:Lod){
  for(const level of [y+3.736,y+7.175])opening(f,x,level,1.623,1.871,4,lod)
  const sill=upper+.298
  f.box(x,sill-.123,1.698,5.753,.1,.154,shade)
  for(const j of [0,1])f.pane(x,sill+j*2.749,1.535,2.731,.126,0,0x746f6b)
  f.box(x,sill+2.713,1.555,.114,.183,.131,rail)
  if(lod===2)return
  f.panel(x,sill,.066,5.49,.157,rail)
  for(let j=1;j<=3;j++)f.panel(x,sill+j*1.342,1.535,.066,.164,rail)
  for(const s of [-1,1])order(f,x+s*1.344,upper+.242,6.876,.481,lod,true,.215)
}

// The timber enclosures differ even where the balcony slabs line up.
const southStyles:Balcony[][]=[
    ['open','open','open','open'],['open','white','white','open'],['open','brown','open','open'],
    ['open','brown','brown','brown'],['open','open','brown','brown'],['open','brown','brown','brown'],
    ['open','open','panoramic','brown'],['open','panoramic','open','open'],['open','open','white','brown']]

function southernBay(f:Face,x:number,i:number,step:number,y:number,belt:number,top:number,lod:Lod){
  const phase=i%5
  if(phase===2&&i<22)return stairs(f,x,y,belt,lod)
  const projecting=(phase===1||phase===3)&&i<22
  if(phase===0||phase===4)order(f,x+(phase===0?.53:-.53)*step,belt+.281,top-belt-.567,.537,lod,true,.194)
  for(let j=1;j<=4;j++){
    const level=j===1?y+4.31:j===2?y+7.956:j===3?belt+.319:belt+3.721
    const has=projecting&&(j>1||i===8||i===13)
    const seed=(i*11+j*3)%12
    const sill=level+(has?.07:.737)
    opening(f,x,sill,has?1.772:1.716,has?2.47:1.914,seed,lod,j===4&&!has)
    if(has)balcony(f,x,level,2.693,southStyles[Math.floor(i/5)*2+(phase===3?1:0)]?.[j-1]??'open',lod)
    if(lod===0&&!has&&seed===6)condenser(f,x+1.258,sill+.137)
    if(lod===0&&j<4&&i<5&&!has)f.patina(x,sill-.707,1.873,.639,.059,2)
  }
}
// The northern wing alternates a two-bay loggia with individual windows.
// A round column divides each pair, with distinct square piers at either end.
function colonnade(f:Face,x:number,w:number,belt:number,top:number,lod:Lod){
  const foot=belt+.192,h=top-foot-.62
  f.panel(x,foot,w,h,.067,0x968472)
  f.box(x,foot+h-.32,w,.472,.712,.763,plaster)
  if(lod===2)f.box(x,foot,.551,h,.552,.591,light)
  else{
    const n=lod?5:10
    const point=(i:number,v:number,r:number):Vertex=>[x+r*Math.sin(i*Math.PI/n-Math.PI/2),v,.355+r*Math.cos(i*Math.PI/n-Math.PI/2)]
    for(let i=0;i<n;i++)f.poly(point(i,foot,.317),point(i+1,foot,.317),point(i+1,foot+h-.413,.277),point(i,foot+h-.413,.277),plaster)
    f.box(x,foot,.811,.793,.744,.767,plaster)
    f.box(x,foot+.714,.876,.132,.769,.833,stone)
    f.box(x,foot+h-.599,.88,.161,.84,.884,light)
    for(const sign of [-1,1])ring(f,x+sign*.336,foot+h-.675,.131,.825,.088,light)
  }
  for(const sign of [-1,1])order(f,x+sign*w/2,foot,h,.555,lod,false,.279)
}

function loggia(f:Face,x:number,y:number,w:number,i:number,j:number,lod:Lod){
  const glazed=j===3&&i!==8&&i!==13||j===4&&i===9
  const width=w*.75
  f.box(x,y-.178,width+.051,.156,.544,.603,0x9f8e7c)
  if(!glazed){
    railing(f,x,y,width,.546,1.008,lod)
    return
  }
  const color=i%3===1?0xe1dbcc:0x86634d
  f.box(x,y,width,.791,.504,.532,color)
  f.pane(x,y+.835,width,2.028,.506,1,0x90877c)
  f.box(x,y+.755,width,.092,.581,.605,color)
  if(lod!==2)for(const offset of [-.47,-.16,.17,.47])f.panel(x+width*offset,y+.78,.055,2.078,.522,color)
}

function northernBay(f:Face,x:number,i:number,step:number,y:number,belt:number,top:number,lod:Lod){
  const unit=Math.abs(step)
  const phase=i%5,paired=phase>=3&&i<23,round=phase===0||phase===2&&i!==2
  if(phase===3&&i<23)colonnade(f,x+step*.5,unit*1.935,belt,top,lod)
  if(phase===1||i===2)order(f,x-step*.486,belt+.25,top-belt-.621,.506,lod,false,.201)
  if(round&&lod<2)medal(f,x,belt+3.722,.309,.127,lod)
  for(let j=1;j<=4;j++){
    const floor=j===1?y+4.16:j===2?y+7.87:j===3?belt+.302:belt+3.961
    const onCorner=i===0
    const projecting=paired&&j>1||phase===1&&i>1&&j>=3||onCorner&&j!==1
    if(onCorner&&j===3)continue
    const seed=(8+i*3+j*7)%12,sill=floor+(projecting?.042:.616)
    const w=projecting?1.732:1.521
    opening(f,x,sill,w,projecting?2.332:1.94,seed,lod,j===3&&round,paired?.114:.092)
    if(projecting){
      if(paired){loggia(f,x,floor,unit,i,j,lod);continue}
      let style:Balcony='open'
      if(j===3)style='white'
      if(j===4&&phase===1)style=i%2?'brown':'panoramic'
      if(j===2&&i%4===1)style='splayed'
      balcony(f,x,floor,2.63,style,lod)
      if(j===3&&lod!==2){
        for(let k=-2;k<=2;k++)medal(f,x+k*.49,floor+.459,.135,1.099,1)
      }
    }
    if(lod===0&&seed===4&&!projecting)condenser(f,x+1.226,sill+.179)
  }
}

// The short return of No. 214 is partly covered by the gallery. Keep
// both leaves and window guards beyond the measured six-metre overlap.
export function northReturn(f:Face,y:number,top:number,lod:Lod){
  // The north wing has only building=yes. Its surveyed apartments still
  // need room codes. Plain shop and stair panes opt out inside Face.pane.
  f.batches.glass.residential=lod<2
  const span=f.length-6.14
  if(span<3)return
  const m=f.length-span/2
  f.panel(m,y-1.24,span,2.157,.076,0xb28c75,f.batches.basement,2.3,.6)
  f.box(m,top-.285,span,.286,.266,.287,stone)
  f.box(m,top-.043,span,.141,.386,.415,light)
  for(const x of [m-span*.241,m+span*.225]){
    for(let j=0;j<5;j++){
      const sill=y+1.224+j*3.702
      opening(f,x,sill,1.67,1.91,3*j+1,lod)
      if(j||lod===2)continue
      for(let i=-5;i<=5;i++)f.panel(x+i*.149,sill,.034,1.892,.187,rail)
      for(const h of [.263,1.442])f.panel(x,sill+h,1.771,.052,.18,rail)
    }
  }
  if(lod!==0)return
  for(const v of [5.752,5.917]){
    strip(f,6.3,y+v,m,y+v-.24,.145,.035,rail)
    strip(f,m,y+v-.24,f.length-.235,y+v+.069,.145,.035,rail)
  }
  f.box(m,y+5.373,.415,.481,.258,.216,stone)
}

function base(f:Face,x:number,w:number,y:number,low:number,north:boolean,lod:Lod){
  const top=y+(north?1.079:.998)
  const h=top-low+.481
  if(h<.052)return
  f.panel(x,top-h,w,h,.062,north?0xae7e6f:0x95796a,f.batches.stucco,2.491,.67)
  f.box(x,top-.087,w,.107,.149,.136,north?0x966f60:0x726154)
  if(lod!==0)return
  for(let j=0;j<5;j++){
    const b=top-.412*(j+1)
    if(b<top-h)break
    f.panel(x,b,w,.019,.076,0xc9b09a)
    for(let u=-1+j%2*.5;u<w/1.053;u++)if(u>=0){
      f.panel(x-w/2+u*1.053,b,.018,.352,.074,0xbba796)
    }
  }
}

// Leave tenant doors, display glazing and the facing direction with the
// shared shop index. These two surrounds only add the worn masonry returns.
function shopSurround(f:Face,shop:Frontage,y:number,lod:Lod){
  const source=shop.source
  if(!('node' in source))return
  const x=shop.center,w=shop.width
  if(source.node===1072820579){
    const soffit=y+3.625
    f.box(x,soffit,w+1.467,.205,.346,.389,shade)
    for(const s of [-1,1]){
      f.box(x+s*(w*.5+.417),y-.566,.646,4.227,.166,.197,0x786b65)
      f.box(x+s*(w*.5+.132),y-.566,.175,4.031,.259,.279,plaster)
    }
    if(lod===2)return
    f.box(x,soffit-.164,w+.309,.121,.26,.268,plaster)
    const sign=f.length-f.length/48
    f.panel(sign,y+1.12,1.224,1.594,.159,0xe9e0ce)
    for(const [i,name] of ['МЕТА','БАНК'].entries())f.text(name,sign,y+2.198-i*.321,.312,.17,0x344977)
    f.panel(sign,y+1.162,1.157,.298,.171,0x464f72)
  }
  if(source.node===4320217706){
    const spring=y+2.226
    for(const s of [-1,1])f.box(x+s*(w*.5+.109),y-.218,.216,2.448,.266,.314,plaster)
    ring(f,x,spring,w*.5+.106,.263,.213,light,Math.PI,24)
    if(lod!==2)ring(f,x,spring,w*.5+.242,.239,.062,stone,Math.PI,24)
  }
}

type Arch=(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:Lod)=>void

export function squareElevation(f:Face,y:number,top:number,shops:Frontage[],lod:Lod,north:boolean,long:boolean,height:Elevation,arch:Arch){
  // The north wing has only building=yes. Its surveyed apartments still
  // need room codes. Plain shop and stair panes opt out inside Face.pane.
  f.batches.glass.residential=lod<2
  const w=f.length,m=w/2,n=long?24:13,unit=w/n,belt=y+(north?11.698:12.026)
  const grade=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  f.panel(m,y+.881,w,top-y-.912,.023,north?0xf8e6cf:0xf2e1cc,f.batches.brick,2.568,.89)
  if(north&&long)for(const shop of shops)shopSurround(f,shop,grade(shop.center),lod)
  const passage=!north&&long&&!shops.some(shop=>shop.center-shop.width*.5<unit*4)
  if(passage)passageShops(f,unit,y,height,lod)
  hipRoof(f,top,north,long,lod)
  cornice(f,belt,lod,false)
  cornice(f,top,lod,true)
  // Only one wall owns the angled corner at the square.
  // Its engraved date and wraparound glazing belong to the long face.
  if(long)cornerBalcony(f,belt+.44,top,north,lod)
  for(let i=0;i<n;i++){
    const x=(i+.5)*unit
    const low=Math.min(grade(x-unit/2),grade(x+unit/2))
    if(!passage||i>=4)base(f,x,unit,y,low,north,lod)
    const inShop=passage&&i<4||shops.some(shop=>Math.abs(x-shop.center)<shop.width*.5+1.407)
    if(!inShop){
      const sill=Math.max(y+1.077,grade(x)+.497)
      const radius=1.101
      arch(f,x,sill,radius*2,Math.max(.88,y+2.94-sill),7*i+(north?4:3),lod)
      if(lod!==2){
        f.box(x,sill-.096,2.725,.129,.225,.276,plaster)
        ring(f,x,y+2.94,radius+.214,.148,.064,stone,Math.PI)
        f.panel(x,sill,.061,y+2.94-sill,.126,0xd8c9ba)
      }
    }
    // The two wings meet the corner from opposite directions. Reverse both
    // the numbering and the displacement to centre each shared column.
    const bay=north?northernBay:southernBay
    bay(f,x,long?i:n-i-1,long?unit:-unit,y,belt,top,lod)
    if(lod===0&&!inShop&&i%6===4)downspout(f,x+unit*.491,top+.283,height,'grey',true,belt)
  }
  if(lod===0){
    const x=north===long?.863:w-.863
    downspout(f,x,top+.237,height,'zinc',true,belt)
    if(long&&!north){
      condenser(f,unit*.463,y+4.138,true)
      condenser(f,unit*1.963,y+4.13,true)
    }
  }
}
