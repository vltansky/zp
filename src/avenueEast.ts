import type {Frontage} from './storefronts.ts'
import {shopMark} from './chains.ts'
import {cafeFor} from './cafes.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'
import {roundPane} from './fanlight.ts'
import {strip,condenser} from './fittings.ts'
import {downspout} from './downspout.ts'
import {balcony,opening,order,ring,railing,type Lod} from './poliakStone.ts'
import {wingRoof} from './sobornyiRoof.ts'

const rust=0xa55b43,red=0xcc7756,tan=0xc09878,light=0xf2d7b8,iron=0x473737

function cornice(f:Face,y:number,lod:Lod){
  const m=f.length/2
  f.box(m,y-.242,f.length+.164,.245,.247,.326,0x8a6d55)
  f.box(m,y-.056,f.length+.533,.174,.382,.459,light,true)
  f.box(m,y+.095,f.length+.71,.083,.471,.517,0x886550,true)
  if(lod<2)f.box(m,y-.333,f.length+.138,.113,.173,.183,tan)
}

function stoneBase(f:Face,x:number,w:number,top:number,ground:number,color:number,lod:Lod){
  f.panel(x,ground-.93,w,top-ground+.93,.047,color,f.batches.stucco,1.86,.856)
  f.box(x,top-.043,w,.118,.149,.183,color)
  if(lod)return
  for(let i=0;i<10;i++){
    const y=top-.596*(i+1)
    if(y<ground-.37)break
    f.panel(x,y,w,.028,.058,0x764738)
    for(const k of [-1,0,1])f.panel(x+(k*.393+(i%2)*.183-.092)*w,y,.028,.592,.058,0x80533c)
  }
  f.patina(x,ground-.15,w,.711,.06,2)
}

function shopArch(f:Face,x:number,grade:number,top:number,i:number,door:boolean,lod:Lod){
  const sill=grade+(door?.142:.748),r=1.001
  const h=top-sill-r-.495
  roundPane(f,x,sill,r,h,.126,door?12:7+i%4,lod===2?6:14,0x82928b)
  ring(f,x,sill+h,1.069,.177,.137,iron,Math.PI)
  for(const s of [-1,1])f.box(x+s*1.041,sill,.095,h,.183,.143,iron)
  f.box(x,sill-.074,2.249,.072,.218,.247,iron)
  if(door){
    f.pane(x,sill,1.712,h-.064,.155,12)
    f.box(x,grade-.197,2.382,.346,.561,.614,tan)
    f.box(x,sill+h-.08,2.122,.171,.294,.329,iron)
    if(!lod)f.box(x+.118,sill+.774,.038,.468,.237,.15,light)
  }else{
    f.panel(x,sill+h-.033,1.977,.067,.162,iron)
    if(i>=10&&lod<2){
      f.panel(x,sill+.084,1.969,.853,.164,0xb0b3aa)
      for(let j=0;j<3;j++)f.panel(x,sill+.969+.113*j,1.931,.051,.169,0xc1cbc4)
    }
  }
}

// From the foot of the stairs the 2025 view shows a projecting bay on
// each side of the gap. Its angled panes sit above the rusticated plinth.
function bayWindow(f:Face,m:number,y:number,lod:Lod){
  const stone=0xe0c5a4
  f.box(m,y-.244,3.547,.398,.91,1.024,stone,true)
  f.box(m,y+.094,3.822,.108,1.026,1.084,light,true)
  f.box(m,y+.176,1.874,2.886,.798,.846,stone,true)
  opening(f,m,y+.562,1.631,2.013,7,lod,false,.847)
  for(const sign of [-1,1]){
    const a=m+sign*.927,b=m+sign*1.9
    const point=(x:number,d:number,v:number):Vertex=>[x,y+v,d]
    const l=point(a,.872,.473),r=point(b,.02,.473),s=point(b,.02,2.61),t=point(a,.872,2.61)
    if(sign>0)f.poly(l,r,s,t,0x7c7771)
    else f.poly(r,l,t,s,0x7c7771)
    f.box(a,y+.343,.118,2.674,.91,.19,light)
    if(lod<2)for(const h of [.361,2.543])f.box(a,y+h,.231,.143,.987,.314,stone)
  }
}

function residential(f:Face,x:number,i:number,n:number,top:number,lod:Lod,stair:boolean,back:boolean){
  const centre=stair&&i===1,style=i%3===2?'brown':i%2?'open':'white'
  for(let j=0;j<4;j++){
    const floor=back?top-12.34+2.946*j:top-14.217+3.358*j
    if(centre&&j>1){
      bayWindow(f,x,floor,lod)
      continue
    }
    const deck=!stair&&i!==0&&i!==n-1&&
      (back?i%4===1&&j!==0:(i%5===1&&j!==0||i%5===3&&i>3&&i<12&&j!==2))
    const h=deck?2.339:1.86
    const sill=floor+(deck?.059:.609)
    opening(f,x,sill,deck?1.678:1.445,h,7*i+3*j,lod,stair&&j===3)
    if(deck)balcony(f,x,floor+.069,2.194,back?'open':style,lod)
    if(!lod&&!deck&&i%6===0&&j===2)condenser(f,x+1.142,sill+.159)
  }
}

// Соборний 208. The 2016 name and the later photograph share the two arches.
// Suspended board and ribbed awning stay above the pavement.
function kinto(f:Face,x:number,top:number,lod:Lod){
  const w=5.74,wood=0x593625
  f.box(x,top-.88,4.36,.87,.66,.32,0xc6c6a1)
  f.text('ГРУЗИНСКАЯ КУХНЯ',x,top-.32,.31,.692,0xb94b21,true)
  shopMark(f,'kinto',x,top-.95,2.36,.65,.71)
  const base=top-1.71
  for(let i=0;i<6;i++){
    const a=i*Math.PI/12,b=a+Math.PI/12
    const y=base+.54*Math.cos(a),z=.22+.96*Math.sin(a)
    const v=base+.54*Math.cos(b),d=.22+.96*Math.sin(b)
    if(!lod)for(let j=-3;j<=3;j++){
      const at=x+j*w/6
      f.poly([at-.019,v+.005,d+.009],[at+.019,v+.005,d+.009],[at+.019,y+.005,z+.009],[at-.019,y+.005,z+.009],iron)
    }
    f.poly([x-w/2,v,d],[x+w/2,v,d],[x+w/2,y,z],[x-w/2,y,z],i%2?0x42404a:0x514b50)
  }
  f.box(x,base-.05,w,.063,1.19,.08,wood)
  if(lod)return
  for(const side of [-1,1]){
    const at=x+side*1.83
    f.box(at,top-1.14,.055,.31,.58,.07,iron)
    f.box(at,top-.89,.054,.047,.63,.52,iron)
  }
  for(const [i,label] of ['ХИНКАЛЬНАЯ','ГРУЗИНСКАЯ КУХНЯ','ХАЧАПУРНАЯ'].entries()){
    const at=x+(i-1)*1.85
    f.box(at,base-.61,1.8,.53,.29,.11,wood)
    for(let j=0;j<3;j++)f.panel(at,base-.56+j*.145,1.72,.14,.301,j===1?0xdfab65:0xce914f)
    f.text(label,at,base-.434,.168,.314,0x482719)
  }
}

// Only the frontage and a short return of No. 210 are visible behind
// the stair. Its rear walls keep the ordinary apartment generator.
export function easternBlock(f:Face,id:number,edge:number,top:number,height:Elevation,lod:Lod,shops?:Frontage[]){
  const back=id===87150243
  if(!back&&id!==49046997)return false
  if(edge!==0&&edge!==1&&(back||edge!==7))return false
  const w=f.length,m=w*.5,short=edge===1
  const n=short?(back?5:3):Math.round(w/(back?3.819:3.741)),unit=w/n
  const grade=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  const low=Math.min(grade(0),grade(w))-1.258
  const belt=top-7.54
  const bottom=top-14.391
  f.panel(m,low,w,top-low,.028,back?0xe8d7ba:0xf0e3cd,f.batches.brick,2.57,.901)
  cornice(f,top-.097,lod)
  if(!back&&edge===0)wingRoof(f,top,lod,'low')
  if(short){
    cornice(f,belt,lod)
    for(const sign of [-1,1])order(f,m+sign*(m-.537),bottom,6.482,.749,lod,false,.116)
  }
  for(let i=0;i<n;i++){
    const x=(i+.5)*unit,g=grade(x)
    const plinth=back?g+1.282:Math.max(g+3.536,bottom)
    const clay=short?tan:i<5?0x9c7566:edge===0&&i<10?0x665149:rust
    stoneBase(f,x,unit,plinth,g,back?0xab8c77:clay,lod)
    if(!back){
      if(!edge||edge===7&&i>n-4)shopArch(f,x,g,plinth,i,!edge&&(i===3||i===9||i===11),lod)
      else if(!short)opening(f,x,g+1.44,1.423,1.744,i,lod)
    }else opening(f,x,g+1.009,1.506,1.933,i,lod)
    residential(f,x,i,n,top,lod,short&&!back,back)
  }
  if(!back&&edge===0){
    const x=w-unit*3.29,y=Math.max(grade(x)+3.536,bottom)
    f.text('ДОБРОБУТ',x,y-.459,.458,.191,0xede9d7)
    if(lod<2){
      // This bespoke arch row replaces the shop renderer. Restore only
      // the dated restaurant frontage without moving doors or stonework.
      for(const shop of shops??[]){
        const venue=cafeFor(shop.source)
        if(venue?.id!=='kinto')continue
        const at=shop.center,lintel=Math.max(grade(at)+3.536,bottom)
        kinto(f,at,lintel,lod)
      }
      for(let i=12;i<n;i++)f.box((i+.5)*unit,grade((i+.5)*unit)+.224,unit,.097,.154,.169,red)
      const u=unit*3.491
      f.box(u,grade(u)+2.742,2.563,.147,.475,.517,iron,true)
      for(const sign of [-1,1])strip(f,u+sign*.845,grade(u)+2.795,u+sign*1.197,grade(u)+3.06,.253,.044,iron)
    }
  }
  if(!back&&short){
    railing(f,m,top-14.33,w-.714,.457,.762,lod)
    f.box(m,top-14.556,w,.211,.53,.593,tan,true)
    f.box(m,top-13.642,w,.084,.533,.577,light,true)
  }
  if(!lod)for(const u of [w*.026,w*.968])downspout(f,u,top+.109,height,'grey',true,belt)
  return true
}
