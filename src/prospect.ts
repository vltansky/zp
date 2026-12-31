import {metalurhivPlaster} from './metalurhivPlaster.ts'
import {dkFront,dkRear,dkPosters} from './dkPalace.ts'
import {sideSteps,stepBase} from './dkCourt.ts'
import {towerShopFront} from './avenueEvenTowerFront.ts'
import {steps,storefront} from './facades.ts'
import {stairs} from './entrances.ts'
import {shopfronts} from './storefronts.ts'
import {Face,type Batches} from './masonry.ts'
import {ring as medallion} from './poliakStone.ts'
import {curve} from './april.ts'
import {disc,opening} from './fittings.ts'
import type {Building,Elevation,Point} from './types.ts'

type Lod=0|1|2
const cream=0xf0debd,white=0xe3e2d9,iron=0x393d3c,bronze=0x98642c

// Where the August 2016 panoramas show windows and balconies: one column under
// the pediment towards Соборний, two columns towards Металургів. The two
// sides facing the yards are not visible and keep a regular grid.
type Bay=readonly [x:number,rows:readonly number[],balconies:readonly number[]]
const lookoutBays:Readonly<Record<'avenue'|'side'|'yard',readonly Bay[]>>={
  avenue:[[-3.57,[2],[2]],[0,[0,1,2,3,4],[3]],[3.57,[2],[2]]],
  side:[[-2.55,[0,1,2,3,4],[2,4]],[2.55,[0,1,2,3,4],[2,4]]],
  yard:[-3.57,0,3.57].map(x=>[x,[0,1,2,3,4],[]] as const)
}

function tower(f:Face,y:number,top:number,lod:Lod,shop:boolean,bays:'avenue'|'side'|'yard'){
  const m=f.length/2
  // White frieze between the arches and the cornice.
  f.panel(m,y+26.35,2*m,top-y-26.9,.02,cream,f.batches.paint,6.7,1)
  for(const h of [4.17,18.9,22.7,top-y-.65]){
    if(lod<2)f.patina(m,y+h-.83,m*2-.2,.83,.015,0)
    f.box(m,y+h,m*2+.72,.29,.36,.42,cream,true)
    f.box(m,y+h+.28,m*2+.98,.12,.49,.58,0xffedce,true)
  }
  for(const [at,rows,balconies] of lookoutBays[bays]){
    const x=m+at
    for(const j of rows){
      if(shop&&!j)continue
      const sill=y+1.04+j*3.74
      if(shop&&j===1&&!at){
        disc(f,x,sill+.98,.395,0x282828,.048)
        medallion(f,x,sill+.98,.47,.105,.147,cream,Math.PI*2,8)
        f.box(x,sill+.42,1.16,.084,.19,.21,cream,true)
        continue
      }
      opening(f,x,sill,1.72,2.16,3+j,!lod)
      const balcony=balconies.includes(j)
      if(lod<2&&j>0)f.patina(x,sill-(balcony?1.24:.83),balcony?3.27:2.13,balcony?.97:.77,.016,2)
      if(balcony){
        f.box(x,sill-.27,2.86,.21,.84,.93,cream,true)
        f.box(x,sill+.74,2.86,.084,.84,.15,iron)
        for(const side of [-1,1]){
          f.box(x+side*1.405,sill+.74,.06,.084,.83,.86,iron,true)
          if(lod<2){
            for(let k=1;k<=4;k++)f.box(x+side*1.4,sill-.07,.042,.82,k*.18,.045,iron)
            f.box(x+side*.89,sill-.46,.31,.2,.61,.65,cream,true)
            f.box(x+side*.89,sill-.76,.22,.31,.32,.37,cream,true)
          }
        }
        if(lod<2)for(let k=-7;k<=7;k++)f.box(x+k*.19,sill-.07,.04,.82,.82,.045,iron)
      }
    }
    if(!at){
      opening(f,x,y+19.63,1.26,1.98,4,!lod)
      for(const sign of [-1,1]){
        const p:[number,number,number]=[m+sign*1.65,y+21.6,.26]
        f.poly(p,[m,y+22.24,.26],[m,y+22.43,.26],[p[0],y+21.79,.26],cream)
      }
    }
  }
  for(const x of [-3.57,0,3.57].map(i=>m+i)){
    const spring=y+24.94
    f.panel(x,y+23.04,2.29,1.91,.08,0x211f21)
    for(let j=0;j<12;j++){
      const p=(k:number):[number,number,number]=>[x+1.145*Math.cos(k*Math.PI/12),spring+1.145*Math.sin(k*Math.PI/12),.08]
      f.poly([x,spring,.08],p(j),p(j+1),[x,spring,.08],0x211f21)
    }
    curve(f,x,spring,1.22,.14,.18,cream)
    if(lod<2){
      curve(f,x,spring,1.39,.13,.055,cream)
      f.box(x,spring+1.09,.265,.38,.246,.26,cream,true)
      for(const side of [-1,1])f.box(x+side*1.22,spring-.09,.46,.13,.26,.32,cream,true)
    }
    for(const sign of [-1,1])f.box(x+sign*1.22,y+23.04,.15,1.93,.18,.21,cream)
  }
  for(const sign of [-1,1]){
    const x=m+sign*(m-.58)
    f.box(x,top-.29,.83,1.42,.22,.83,cream,true)
    f.box(x,top+1.13,.45,.72,.07,.46,cream,true)
    f.box(x,top+1.85,.2,.62,-.05,.22,cream,true)
    if(lod<2)for(let j=0;j<4;j++){
      const u=x+sign*-j*1.56
      f.box(u,top+.96,.23,.63,.13,.23,cream,true)
      f.box(u,top+1.59,.105,j?.43:.92,.07,.12,cream,true)
    }
  }
  f.box(m,y+23.89,2*m-1,.091,.23,.09,iron)
  if(lod!==2)for(let x=.76;x<2*m-.72;x+=.2)f.box(x,y+23.04,.038,.87,.21,.054,iron)
  f.box(m,top+.95,2*m-1,.09,.12,.12,iron)
  const posts=lod===2?8:32
  for(let i=1;i<posts;i++)f.box(.6+(2*m-1.2)*i/posts,top-.12,.05,1.1,.1,.06,iron)
}

// One shared centre keeps all eight hips of the lantern joined on the skewed footprint.
function lookout(b:Batches,ring:Point[],top:number,lod:Lod){
  const cx=ring.reduce((s,p)=>s+p[0],0)/ring.length,cz=ring.reduce((s,p)=>s+p[1],0)/ring.length
  const start=Math.atan2(ring[0][1]-cz,ring[0][0]-cx)+Math.PI/8
  const points:Point[]=Array.from({length:8},(_,i)=>[
    cx+2.48*Math.cos(start-i*Math.PI/4),cz+2.48*Math.sin(start-i*Math.PI/4)])
  const radius=2.48*Math.cos(Math.PI/8)
  for(const [i,a] of points.entries()){
    const f=new Face(a,points[(i+1)%8],b),m=f.length/2
    metalurhivPlaster(f,top-.14,top+9.62,0xe1d6bf)
    f.box(m,top,2*m+.18,.58,.21,.26,cream,true)
    f.box(m,top+3.5,.89,3.96,.045,.06,0x483d37)
    medallion(f,m,top+8.45,.32,.103,.092,cream)
    for(const sign of [-1,1])f.box(m+sign*.83,top+.56,.24,8.69,.15,.19,cream,true)
    if(lod<2){
      for(const dx of [-.33,0,.33])f.box(m+dx,top+3.5,.05,3.96,.09,.06,bronze)
      f.box(m,top+6.7,1.34,.07,.1,.07,bronze)
    }
    f.box(m,top+9.24,2*m+.32,.39,.36,.44,cream,true)
    const peak:[number,number,number]=[m,top+10.16,-radius]
    f.poly([-.16,top+9.63,.38],[2*m+.16,top+9.63,.38],peak,peak,0x944d39)
    if(!i){
      f.box(m,top+10.05,.29,.4,.15-radius,.29,cream,true)
      f.box(m,top+10.4,.09,3.1,.045-radius,.09,iron,true)
    }
  }
}

function parkSide(f:Face,height:Elevation,top:number,lod:Lod){
  const {center,width,edges,rise}=sideSteps
  const base=stepBase(height),landing=base+rise*edges.length
  const floor=(top-landing-1.12)/3
  f.box(f.length/2,top-.63,f.length,.63,.34,.4,white,true)
  for(let i=0;i<14;i++){
    const x=(i+.5)*f.length/14
    const ground=height(f.x+x*f.u,f.z+x*f.v)
    f.box(x,ground-.46,f.length/14+.01,landing-ground+.45,.11,.15,0x827d72)
    if(lod<2)f.box(x-1.51,landing,.036,top-landing,.026,.04,0x928f84)
    for(let j=0;j<3;j++){
      if(j===0&&(i===2||i>=11))continue
      opening(f,x,landing+floor*j+.91,1.48,1.91,i+j,!lod,'landing')
    }
  }
  for(const x of [center,37.9]){
    const y=x===center?landing:height(f.x+x*f.u,f.z+x*f.v)
    const w=x===center?3.26:5.46
    f.box(x,y,w,2.86,.18,.23,0x494844)
    for(const k of [-1,1]){
      f.box(x+k*w*.25,y,w*.48,2.72,.21,.09,x===center?0x755038:0x555b5b)
      f.pane(x+k*w*.25,y+1.3,w*.36,.96,.23,3)
    }
    f.box(x,y+2.88,w+1.22,.24,1.92,2,0xb5afa1,true)
  }
  for(const [i,depth] of edges.entries()){
    const y=base+rise*(i+1)
    f.box(center,base-.38,width,y-base+.38,depth,depth+.04,0x918d84,true)
    f.panel(center,y-.035,width,.035,depth+.007,0xd6cebe)
  }
}

function registry(f:Face,y:number,top:number){
  const m=f.length/2
  f.box(m,top-1.61,2*m,1.66,.28,.35,white,true)
  f.pane(m,y+.13,2*m-.28,top-y-1.78,.055,5,0x929fa3)
  for(const h of [3.28,5.58])f.box(m,y+h,2*m,.108,.137,.18,white)
  const n=Math.max(1,Math.round(f.length/2.42))
  for(let i=0;i<=n;i++)f.box(i*f.length/n,y-.46,i===0?.26:.09,top-y-1.09,.21,.26,white)
  if(f.length<10)return
  for(const sign of [-1,1]){
    f.box(m+sign*(m-.5),y-.9,1,top-y+.92,.32,.36,white)
    curve(f,m+sign*.39,top-.75,.62,.39,.107,bronze,0,Math.PI*2)
    f.pane(m+sign*.74,y+.04,1.38,2.62,.22,4)
    f.box(m+sign*.17,y+.91,.053,.78,.34,.14,bronze)
  }
  f.box(m,y+2.72,7.72,.74,.39,.48,white)
  f.text('ПАЛАЦ УРОЧИСТИХ ПОДІЙ',m,y+2.81,.54,.43,0x53392d)
}

// The catalogue shows the two heights together. Keep the masonry ends
// solid around the tall hall's narrow service windows at every distance.
function factory(f:Face,y:number,top:number,tall:boolean,lod:Lod){
  const m=f.length/2,rise=(top-y-.55)/(tall?6:4)
  const end=f.length<36,margin=end?3.3:tall?8.1:3.5
  const n=end?5:Math.round((f.length-2*margin)/3.2),w=(f.length-2*margin)/n
  for(let j=0;j<(tall?6:4);j++){
    const h=y+j*rise
    if(!end)f.box(m,h,w*n,.85,.26,.29,0xd4d2c6)
    for(let i=0;i<n;i++){
      const x=margin+(i+.5)*w
      f.pane(x,h+1,end?1.46:w-.11,end?1.84:rise-1.12,.076,(j*5+i)%12,0x737e80)
      if(lod===2)continue
      if(!end)f.box(x-w/2,h+.84,.14,rise-.82,.23,.25,iron)
      f.box(x,h+1,.055,end?1.84:rise-1.12,.15,.17,0x454845)
      f.box(x,h+2.18,end?1.5:w,.064,.17,.2,iron)
    }
  }
  f.box(m,top-.5,2*m+.2,.51,.32,.39,0xbfb9a8,true)
  if(end||tall)return
  f.box(m,y-.42,8,3.5,.42,.49,iron)
  for(const side of [-1,1])f.pane(m+side*1.12,y,2.1,2.75,.53,3)
  f.box(m,y+3,9.6,.5,1.9,2,0x64747b,true)
}

// The five white slab edges sit behind paired brick piers. The dark
// infill represents the earlier occupied building before glazing was lost.
function institute(f:Face,y:number,top:number,lod:Lod){
  const m=f.length/2,n=Math.max(1,Math.round(f.length/10)),w=f.length/n
  const rise=(top-y-.74)/5
  if(f.length<6)return
  for(let j=0;j<5;j++){
    const h=y+rise*j
    f.box(m,h,f.length,.91,.28,.32,0xe7e1d5)
    for(let i=0;i<n;i++){
      const x=(i+.5)*w
      f.pane(x,h+.91,w-.1,rise-.91,.06,(i+3*j)%12,0x525763)
      if(lod<2)for(const d of [-.25,0,.25])f.box(x+d*w,h+.91,.085,rise-.91,.18,.21,iron)
    }
  }
  f.box(m,top-.74,2*m,.75,.29,.35,cream,true)
  for(let i=0;i<=n;i++){
    const x=i*w
    for(const side of [-1,1]){
      if(!i&&side<0||i===n&&side>0)continue
      const u=x+side*w*.161,h=top-y+1.4
      f.box(u,y-.91,w*.172,h,.83,.92,0x964e3c,true)
      if(lod<2)f.panel(u,y-.9,w*.17,h,.84,0xc08268,f.batches.brick,3)
      f.box(u,top+.48,w*.18,.12,.89,.98,0x65443c,true)
    }
  }
}

const civic=new Set([162939762,163553722,52501586,5390583,5390584,162939761])
export function prospectBuilding(b:Batches,building:Building,ring:Point[],bottom:number,top:number,
  elevation:Elevation,lod:Lod){
  if(!civic.has(building.id))return false
  const id=building.id
  if(id===163553722)lookout(b,ring,top,lod)
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b),m=f.length/2
    const y=elevation(f.x+m*f.u,f.z+m*f.v)
    if(id===163553722)metalurhivPlaster(f,bottom,top,0xd5c7a6)
    else f.panel(m,bottom,2*m,top-bottom,0,0xb9ad97,b.stucco,3,.93)
    if(id===163553722){
      const row=shopfronts.get(building)?.get(a)??[]
      tower(f,top-.66-7*3.74,top,lod,row.length>0,a===building.p[3]?'avenue':a===building.p[2]?'side':'yard')
      for(const shop of row)if(!towerShopFront(f,shop,y,lod===0))storefront(f,shop,y,id,4,lod===0)
    }else if(id===52501586){
      if(a===building.p[1]){
        const floor=ring.reduce((sum,p)=>sum+elevation(...p),0)/ring.length
        steps(f,id,floor,0x96877a)
        dkFront(f,floor+stairs.get(id)!.rise,top,lod)
      }else if(a===building.p[0])parkSide(f,elevation,top,lod)
      else if(a===building.p[3])dkRear(f,y,top,lod)
      else dkPosters(f,y,top,lod)
    }else if(id===5390583)registry(f,y,top)
    else if(id===5390584)institute(f,y,top,lod)
    else factory(f,y,top,id===162939762,lod)
  }
  return true
}
