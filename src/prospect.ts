import {steps,storefront} from './facades.ts'
import {stairs} from './entrances.ts'
import {shopfronts} from './storefronts.ts'
import {Face,type Batches} from './masonry.ts'
import {arch,curve} from './april.ts'
import {opening} from './fittings.ts'
import type {Building,Elevation,Point} from './types.ts'

type Lod=0|1|2
const cream=0xf0debd,white=0xe3e2d9,iron=0x393d3c,bronze=0x98642c

function tower(f:Face,y:number,top:number,lod:Lod,shop:boolean){
  const m=f.length/2
  for(const h of [4.17,18.9,22.7,top-y-.65]){
    f.box(m,y+h,m*2+.72,.29,.36,.42,cream,true)
    f.box(m,y+h+.28,m*2+.98,.12,.49,.58,0xffedce,true)
  }
  for(const i of [-1,0,1]){
    const x=m+i*3.57
    for(let j=shop?1:0;j<5;j++){
      const sill=y+1.04+j*3.74
      opening(f,x,sill,1.72,2.16,3+j,!lod)
      if(i===0&&j>0){
        f.box(x,sill-.27,2.86,.21,.84,.93,cream,true)
        f.box(x,sill+.74,2.86,.084,.84,.15,iron)
        if(lod<2)for(let k=-7;k<=7;k++)f.box(x+k*.19,sill-.07,.04,.82,.82,.045,iron)
      }
    }
    for(const h of [19.52,23.24])arch(f,x,y+h,1.81,1.96,i+4,lod)
  }
  for(const sign of [-1,1]){
    const x=m+sign*(m-.58)
    f.box(x,y,.94,top-y,.23,.27,cream)
    f.box(x,top-.29,.83,1.42,.22,.83,cream,true)
    f.box(x,top+1.13,.45,.72,.07,.46,bronze,true)
    if(lod<2)for(let j=0;j<31;j++)f.box(x,y+j*.59,.96,.038,.26,.04,0xac8966)
  }
  // The small upper lantern is centred over the square footprint. Each
  // outside wall owns one side, including its sloping roof at distant LOD.
  const d=2.87-m
  f.box(m,top-.11,6.18,.5,d+.22,3.42,cream,true)
  f.box(m,top+.39,5.74,2.91,d,3.06,0xd1a875,true)
  for(let i=-1;i<=1;i++)f.box(m+i*1.57,top+.63,.91,2.37,d+.05,.07,0x564436)
  f.box(m,top+3.28,6.27,.36,d+.27,3.41,cream,true)
  f.poly([m-3.14,top+3.64,d+.27],[m+3.14,top+3.64,d+.27],[m+.08,top+6.64,-m],[m-.08,top+6.64,-m],0x60554c)
}

function palace(f:Face,y:number,top:number,lod:Lod){
  const m=f.length/2
  f.box(m,top-1.55,2*m,1.55,.66,.75,0xd3cbb9,true)
  if(m<30){
    for(let i=-6;i<=6;i++){
      const x=m+i*3
      f.box(x,y,2.97,top-y-.1,.08,.12,0xbdb3a2)
      if(i%3)for(let j=0;j<2;j++)opening(f,x,y+1.31+j*3.86,1.33,2.91,i+7,!lod)
    }
    f.text('ДНІПРОСПЕЦСТАЛЬ',m,top-1.39,1.15,.71,0x233f62)
    return
  }
  const step=m/7.5,rise=(top-1.55-y)/3
  for(let i=-7;i<=7;i++){
    const x=m+i*step
    for(let j=0;j<3;j++){
      const h=y+j*rise
      f.pane(x,h,step,rise-.73,.09,3+j,0xa2abb1)
      f.box(x,h+rise-.74,step,.76,.17,.2,0x752c31)
      if(lod<2)for(const k of [-1,0,1])f.box(x+k*step/4,h,.076,rise,.25,.29,white)
    }
  }
  for(let i=-7.5;i<=7.5;i++)f.box(m+i*step,y-.64,.58,top-y-.89,.72,.88,0xd2c7b3,true)
  f.box(m,top-1.82,19.42,1.89,1.26,1.35,white,true)
  f.text('ДНІПРОСПЕЦСТАЛЬ',m,top-1.68,1.54,1.29,0x233955)
  f.box(m,y+3.39,16.2,.92,3.39,3.47,0x928673,true)
  for(let i=-3;i<=3;i++){
    f.pane(m+i*1.76,y+.13,1.66,3.14,.85,4)
    f.box(m+i*1.76,y+.12,.067,3.2,.93,.11,white)
  }
  f.box(m,top,38,4.6,-9,20,0x897e6a,true)
  for(let i=-12;i<=12;i++)f.box(m+i*1.49,top,.48,4.66,-8.43,.68,0xc3bca9,true)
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

function ribbon(f:Face,y:number,top:number,floors:number,school:boolean,lod:Lod){
  const n=Math.max(1,Math.round(f.length/3.32)),w=f.length/n,rise=(top-y-.66)/floors
  for(let j=0;j<floors;j++){
    const h=y+j*rise
    f.box(f.length/2,h,f.length,.91,.13,.19,school?0xbd8058:0xd2cfc1)
    for(let i=0;i<n;i++){
      const x=(i+.5)*w
      f.pane(x,h+.92,w-.14,rise-1.06,.06,(i+j*3)%12,school?0xc5c1b9:0x818c97)
      f.box(i*w,h,school?.46:.17,rise,.17,.21,school?0xcf9064:white)
      if(lod<2)f.box(x,h+.91,.065,rise-1.01,.136,.17,white)
      if(school&&j>0&&lod<2)curve(f,x,h+.45,.33,.18,.086,cream,0,Math.PI*2)
    }
  }
  f.box(f.length/2,top-.68,f.length+.28,.69,.35,.42,white,true)
  if(f.length<25||school&&f.length<50)return
  const x=f.length/2
  f.box(x,y-.76,5.23,3.9,.32,.41,iron)
  for(const side of [-1,1])f.pane(x+side*.91,y,1.73,2.7,.39,4)
  f.box(x,y+2.78,7.22,.95,2.01,2.12,school?0x215440:0x61615d,true)
  if(school)f.text('ГІМНАЗІЯ №71',x,y+2.89,.72,2.04,cream)
}

const civic=new Set([163553722,52501586,5390583,5390584,164367166,162939761])
export function prospectBuilding(b:Batches,building:Building,ring:Point[],bottom:number,top:number,
  elevation:Elevation,lod:Lod){
  if(!civic.has(building.id))return false
  const id=building.id
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b),m=f.length/2
    const y=elevation(f.x+m*f.u,f.z+m*f.v)
    f.panel(m,bottom,2*m,top-bottom,0,id===163553722?0xe6bf8f:0xb9ad97,b.stucco,3,.93)
    if(id===163553722){
      const row=shopfronts.get(building)?.get(a)??[]
      tower(f,y,top,lod,row.length>0)
      for(const shop of row)storefront(f,shop,y,id,4,lod===0)
    }else if(id===52501586){
      if(a===building.p[1]){
        const floor=ring.reduce((sum,p)=>sum+elevation(...p),0)/ring.length
        steps(f,id,floor,0x96877a)
        palace(f,floor+stairs.get(id)!.rise,top,lod)
      }else palace(f,y,top,lod)
    }
    else if(id===5390583)registry(f,y,top)
    else ribbon(f,y,top,id===5390584?5:4,id===164367166,lod)
  }
  return true
}
