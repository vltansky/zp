import {arch,curve,flower} from './april.ts'
import {opening,strip} from './fittings.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

type Lod=0|1|2
const plaster=0xe4d4ba,stone=0xbfa489,iron=0x514542,dark=0x383335

function railing(f:Face,x:number,y:number,width:number,lod:Lod,balusters=false){
  f.box(x,y-.15,width+.16,.15,.86,.9,stone,true)
  f.box(x,y+.85,width,.075,.83,.12,balusters?plaster:iron,true)
  if(lod===2)return
  const n=Math.ceil(width/(balusters?.29:.19))
  for(let i=0;i<=n;i++){
    const t=x+width*(i/n-.5)
    f.box(t,y,balusters?.087:.034,.86,.81,.077,balusters?plaster:iron)
    if(!lod&&balusters)f.box(t,y+.16,.145,.28,.84,.14,stone)
  }
  for(const s of [-1,1])f.box(x+s*width/2,y+.86,.058,.063,.8,.82,iron)
}

function oculus(f:Face,x:number,y:number,lod:Lod){
  const point=(i:number):Vertex=>[x+.3*Math.cos(i*Math.PI/6),y+.3*Math.sin(i*Math.PI/6),.052]
  const centre:Vertex=[x,y,.052]
  for(let i=0;i<12;i++)f.poly(centre,point(i),point(i+1),centre,dark)
  curve(f,x,y,.395,.11,.21,plaster,0,Math.PI*2)
  if(lod!==0)return
  curve(f,x,y,.306,.12,.045,iron,0,Math.PI*2)
  curve(f,x,y,.526,.095,.055,stone,0,Math.PI*2)
}

function portal(f:Face,x:number,y:number,lod:Lod){
  const spring=y+2.26
  f.panel(x,y,1.92,2.3,.06,dark)
  f.pane(x,y+.22,1.38,1.91,.075,3,0x746755)
  f.box(x,y+.22,.056,1.95,.11,.08,iron)
  for(const s of [-1,1])f.box(x+s*1.075,y,.31,2.28,.24,.26,plaster)
  for(let i=0;i<12;i++){
    const p=(k:number):Vertex=>[x+Math.cos(k*Math.PI/12),spring+Math.sin(k*Math.PI/12),.066]
    const centre:Vertex=[x,spring,.066]
    f.poly(centre,p(i),p(i+1),centre,dark)
  }
  curve(f,x,spring,1.08,.246,.32,plaster)
  if(lod===2)return
  curve(f,x,spring,.94,.25,.073,stone)
  curve(f,x,spring,1.23,.25,.074,stone)
  for(const s of [-1,1])f.box(x+s*1.09,y+.02,.44,.43,.3,.33,stone)
  for(let i=0;i<3;i++)f.box(x,y+i*.084,2.38-i*.1,.087,.78-i*.19,.8-i*.19,stone,true)
}

function frieze(f:Face,y:number,top:number,lod:Lod,ornate:boolean){
  const count=Math.round(f.length/3.32),step=f.length/count
  f.box(f.length/2,top-.31,f.length,.24,.49,.52,plaster)
  f.box(f.length/2,y+3.63,f.length,.18,.21,.23,stone)
  for(let i=0;i<count;i++){
    const x=step*(i+.5)
    oculus(f,x,top-1.13,lod)
    if(!lod&&ornate&&i){
      const mid=x-step/2
      flower(f,mid,top-1.14,.094,.24,lod)
      for(const s of [-1,1]){
        curve(f,mid+s*.54,top-1.21,.27,.102,.064,stone)
        strip(f,mid+s*.78,top-1.2,mid+s*.41,top-1.55,.11,.069,plaster)
      }
    }
  }
  if(lod===0)for(let x=.21;x<f.length;x+=.44)f.box(x,top-.45,.21,.15,.36,.38,plaster)
}

// A recessed balcony has a sill and a continuous wall below it.
// Keep the arch entirely above the retail zone at every distance.
function loggia(f:Face,x:number,y:number,rise:number,levels:number,lod:Lod){
  const w=2.34
  for(const s of [-1,1]){
    const a=x+1.36*s
    arch(f,a,y+rise*(levels-1)+.12,w,rise-1.17,5,lod)
    for(let j=1;j<levels-1;j++){
      f.pane(a,y+j*rise+.16,w,rise-.31,.066,j+4)
      if(lod!==2)f.box(a,y+j*rise+.2,.064,rise-.4,.123,.09,stone)
    }
    for(let j=1;j<levels;j++)railing(f,a,y+j*rise+.15,w,lod)
  }
  for(const a of [x-2.72,x,x+2.72]){
    f.box(a,y+rise,.28,(levels-1)*rise-1,.21,.24,stone)
    f.box(a,y+rise*levels-1.21,.43,.22,.29,.32,plaster)
  }
}

function colonnade(f:Face,y:number,rise:number,lod:Lod){
  const x=f.length/2,step=3.65,upper=y+4*rise
  for(let i=-2;i<=2;i++){
    const a=x+i*step
    f.panel(a,y+2*rise,step-.3,3*rise,.027,0x705645)
    for(let j=2;j<=4;j++){
      opening(f,a,y+j*rise+.39,1.58,2.11,4+j,!lod)
      if(j!==4)railing(f,a,y+j*rise+.06,step-.38,lod,j===2)
    }
    if(lod<2)for(const s of [-1,1])strip(f,a+s*1.02,upper+2.61,a,upper+2.97,.127,.114,stone)
    curve(f,a,upper-4.46,3.83,.21,.18,stone,1.125,2.017)
  }
  for(let i=0;i<=5;i++){
    const a=x+step*(i-2.5)
    f.box(a,y+2*rise,.43,2*rise,.4,.42,stone)
    f.box(a,upper,.215,rise,.33,.36,plaster)
    for(const h of [upper-.97,upper,upper+rise-.24])f.box(a,h,.56,.21,.48,.51,plaster)
  }
  f.box(x,upper-.14,step*5+.51,.22,.43,.47,stone)
}

function archWall(id:number,edge:number){
  const roses=id===113812710||id===114520204
  if(!roses&&id!==163553701&&id!==162775568&&id!==162775557)return false
  return id===113812710?[10,8,0].includes(edge):edge===0
}
const portalDoors=(id:number)=>id===114520204?[.31,.66]:[]
// Street portals of the arcaded fronts, in metres along the wall.
export function archPortals(id:number,edge:number,w:number){
  return archWall(id,edge)?portalDoors(id).map(t=>t*w):[]
}
export function avenueArches(f:Face,id:number,edge:number,y:number,rise:number,top:number,lod:Lod,
  shops:Frontage[],height:Elevation,yardDoors:number[]=[]){
  if(!archWall(id,edge))return false
  const roses=id===113812710||id===114520204
  const w=f.length,levels=id===163553701?4:5
  const centres=id===163553701?[.1,.3,.5,.7,.9]:id===162775557?[.48,.78]:[]
  const doors=portalDoors(id)
  if(roses){
    frieze(f,y,top,lod,id===113812710)
    if(lod!==2)for(let j=0;j<6;j++)f.panel(w/2,y+.88+j*.48,w,.028,.018,0x89786c)
  }else{
    f.box(w/2,top-.35,w,.24,.48,.51,stone)
    if(lod===0)for(let i=.22;i<w;i+=.48)f.box(i,top-.52,.24,.17,.28,.31,iron)
  }
  if(id===162775568)colonnade(f,y,rise,lod)
  for(const t of centres)loggia(f,w*t,y,rise,levels,lod)
  for(const t of doors){
    const x=w*t
    portal(f,x,height(f.x+x*f.u,f.z+x*f.v),lod)
  }
  const n=Math.round(w/3.32),pitch=w/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*pitch
    for(let j=0;j<levels;j++){
      if(!j&&(yardDoors.some(a=>Math.abs(a-x)<1.60)||shops.some(s=>Math.abs(x-s.center)<s.width/2+1.06)||doors.some(t=>Math.abs(x-t*w)<2.29)))continue
      if(j&&centres.some(t=>Math.abs(x-t*w)<3.82))continue
      if(j>=2&&id===162775568&&Math.abs(x-w/2)<10.37)continue
      const floor=y+j*rise,last=roses&&j===levels-1
      opening(f,x,floor+(last?.45:.83),1.64,last?1.61:1.88,11*i+j,!lod)
      if(roses&&j>0&&!last&&i%4===1){
        if((i+j)%3===0){
          f.box(x,floor+.16,2.51,.93,.91,.93,stone)
          f.pane(x,floor+1.09,2.43,1.93,.83,i%11)
          if(!lod)for(const side of [-1,1])f.box(x+side*.42,floor+1.09,.064,1.93,.87,.12,plaster)
        }else railing(f,x,floor+.23,2.29,lod)
      }
    }
  }
  return true
}

export {drawPassportPorches} from './places/sobornyiPassports/porch.ts'
