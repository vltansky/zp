import {finish69,finish96,finish100,stair69,stair96} from '../edu/borodynskyi.ts'
import {steps} from '../facades.ts'
import {Face} from '../masonry.ts'
import {schoolDoor} from '../schoolPorch.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

const pale=0xe1dfd4,red=0xae7460,tar=0x67686a

// 2012 audit, fig. 3.1. Split the comb at the back of the classroom bar.
// The four single-storey fingers face Ladozka. The higher sports wing
// across the entrance court has its own strip of clerestory windows.
const school69:BuildingHooks={shell({b,building,bottom,top,y,lod,cap}){
  const p=building.p
  if(p.length!==22)return false
  const divide=(a:Point,c:Point,t:number):Point=>[a[0]+t*(c[0]-a[0]),a[1]+t*(c[1]-a[1])]
  const back=divide(p[0],p[1],.51),front=divide(p[0],p[1],.85)
  const blocks:Point[][]=[
    [back,front,p[5],p[6],p[7],p[11],p[12],p[15],p[16],p[19],p[20]],
    [front,...p.slice(1,6)],
    [p[0],back,p[20],p[21]],p.slice(16,20),p.slice(12,16),p.slice(7,12)
  ]
  for(const [i,r] of blocks.entries()){
    const main=i===0,gym=i===1,eave=main?top:y+(gym?6.95:4.14)
    cap(b,r,eave,tar)
    for(const [j,a] of r.entries()){
      const end=r[(j+1)%r.length]
      const f=new Face(end,a,b),w=f.length,m=w/2
      const entry=a===p[5],join=main&&[1,4,6,8,10].includes(j)
      // Skip the coincident side of each low attachment. Draw only
      // the exposed portion of the tall wall above its roof.
      if(i>0&&j===(i===2?1:r.length-1))continue
      const base=join?y+(j===1?6.95:4.14):bottom
      f.panel(m,base,w,eave-base,0,gym&&j!==3?red:finish69.wall,b.brick)
      if(!join)f.panel(m,bottom,w,y+.58-bottom,.025,finish69.base,b.basement)
      f.box(m,eave-.15,w+.08,.16,.12,.17,tar)
      const n=Math.floor(w/(main?5.45:4.2))
      if(n<2||gym&&j!==3&&j!==4)continue
      for(let k=0;k<n;k++){
        const span=w/n,x=span*(k+.5)
        for(let row=0;row<(main?3:1);row++){
          const sill=y+(gym?4.06:1.05)+row*(top-y-.66)/3
          if(sill<base||entry&&!row&&Math.abs(x-w*stair69.center)<5.5)continue
          const width=span-(main?.84:1.04),h=gym?1.68:1.96
          if(main)f.panel(x,sill-.22,width+.34,h+.31,.024,pale)
          f.pane(x,sill,width,h,.049,1+3*((row+k)%4),pale)
          if(main&&k)f.panel(k*span,sill-.28,.65,h+.56,.045,red,b.brick)
          if(lod===2)continue
          for(const side of [-1,0,1])f.panel(x+width*side/4,sill,.067,h,.074,pale)
          f.panel(x,sill+h*.74,width,.063,.079,pale)
          if(!lod)f.box(x,sill-.09,width+.19,.095,.15,.17,0xa19d94)
        }
      }
      if(entry){
        const x=w*stair69.center,h=y+stair69.rise
        steps(f,building.id,y,finish69.base)
        f.panel(x,h,9.1,2.82,.049,finish69.base,b.brick)
        schoolDoor(f,x,h,2.36,pale,2)
        for(const s of [-1,1]){
          f.pane(x+s*3.18,h+.57,2.63,1.92,.08,4,pale)
          if(lod<2)for(let t=-2;t<=2;t++)f.panel(x+s*3.18+t*.51,h+.54,.07,1.96,.11,pale)
        }
        f.box(x,h+2.67,9.54,.18,1.99,2.04,pale,true)
        f.box(x,h+2.85,9.63,.08,2.04,2.09,tar,true)
      }
    }
  }
  return true
}}

type SchoolShell=Parameters<NonNullable<BuildingHooks['shell']>>[0]
type Wing={ring:Point[],rows:number,eave:number}
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

// Cut along the aerial seams, leaving the original perimeter for collisions.
// Reuse endpoints so the higher wing alone draws the wall above a shared roof.
function wings({building:{id,p},top,y}:SchoolShell):Wing[]{
  if(id===87141213&&p.length===12){
    const a=mix(p[1],p[2],.57),b=mix(p[11],p[0],.28)
    const c=mix(p[4],p[5],.64),d=mix(p[11],p[8],.47)
    return [
      {ring:[p[0],p[1],a,b],rows:2,eave:y+8.2},
      {ring:[a,p[2],c,p[5],d,p[11],b],rows:4,eave:top},
      {ring:[p[2],p[3],p[4],c],rows:2,eave:y+7.8},
      {ring:[d,...p.slice(5,9)],rows:3,eave:top-3.1},
      {ring:p.slice(8,12).concat([d]),rows:4,eave:top}
    ]
  }
  if(id===22206015&&p.length===22){
    // The inner court is filled in the simplified outer ring. Keep the
    // breezeways on its two ends, leaving the well open to daylight.
    const a=mix(p[0],p[21],.47),b=mix(p[1],p[20],.47)
    const l=mix(p[7],b,.29),r=mix(p[8],p[20],.29)
    const u=mix(p[7],b,.87),v=mix(p[8],p[20],.79)
    return [
      {ring:[...p.slice(0,8),l,u,b,a],rows:3,eave:top},
      {ring:[p[7],p[8],r,l],rows:2,eave:y+7.52},
      {ring:[...p.slice(8,21),v,r],rows:3,eave:top},
      {ring:[u,v,p[20],b],rows:3,eave:top},
      {ring:[a,b,p[20],p[21]],rows:2,eave:y+7.74}
    ]
  }
  if(id===154159415&&p.length===20){
    const a=mix(p[6],p[7],.5),b=mix(p[8],p[9],.38)
    return [
      {ring:[...p.slice(1,7),p[9],p[10],p[11],p[17],p[18]],rows:4,eave:top},
      {ring:[p[6],a,b,p[9]],rows:2,eave:y+7.6},
      {ring:[a,p[7],p[8],b],rows:2,eave:y+7.13},
      {ring:p.slice(11,18),rows:3,eave:top-3.44},
      {ring:[p[0],p[1],p[18],p[19]],rows:3,eave:top-3.44}
    ]
  }
  return []
}

function portico(c:SchoolShell,f:Face,at:number){
  const {building:{id},lod,y,elevation}=c,x=f.length*at
  const elint=id===22206015
  const h=elint?y+stair96.rise:elevation(f.x+x*f.u,f.z+x*f.v)
  if(elint)steps(f,id,y,finish96.base)
  schoolDoor(f,x,h,elint?3.4:2.08,elint?0xa16636:pale,elint?4:2)
  const depth=elint?2.56:1.55,width=elint?6.25:4.45
  f.box(x,h+2.64,width,elint?.67:.21,depth,depth+.04,elint?0xbfbeb0:pale,true)
  if(elint){
    for(const s of [-1,1])f.box(x+s*2.85,h-.45,.46,3.1,2.49,.48,0xbfbeb0,true)
    f.box(x,h+3.31,width+.05,.055,depth+.03,depth+.08,0x477298,true)
    if(lod<2){
      f.panel(x,h+2.79,.8,.41,depth+.01,0x264c68)
      f.text('ЕЛІНТ',x,h+2.89,.18,depth+.04,0xeed59b)
    }
  }
}

const campus:BuildingHooks={shell(c){
  const {building:{p,id},b,bottom,y,cap,lod,tint}=c
  const blocks=wings(c)
  if(!blocks.length)return false
  const elint=id===22206015,hundred=id===87141213
  const finish=elint?finish96:hundred?finish100:{wall:tint,base:0x8b877d}
  for(const {ring,rows,eave} of blocks){
    cap(b,ring,eave,tar)
    for(const [i,start] of ring.entries()){
      const end=ring[(i+1)%ring.length]
      const other=blocks.find(w=>w.ring.some((q,k)=>q===end&&w.ring[(k+1)%w.ring.length]===start))
      const base=other?.eave??bottom
      if(base>=eave)continue
      const f=new Face(end,start,b),w=f.length,m=w/2
      const door=elint&&start===p[19]?stair96.center:hundred&&end===p[2]?.22/.43:
        id===154159415&&start===p[9]?.52:undefined
      f.panel(m,base,w,eave-base,0,finish.wall,elint||hundred?b.brick:b.stucco)
      if(!other)f.panel(m,bottom,w,y+.74-bottom,.026,finish.base,b.basement)
      f.box(m,eave-.12,w+.08,.13,.13,.18,tar)
      if(door!==undefined)portico(c,f,door)
      const hall=elint&&start===p[20],court=hundred&&start===p[9]
      const n=hall?7:court?6:Math.floor(w/3.35)
      if(n<2)continue
      const span=w/n,rise=(eave-y-.48)/rows
      for(let j=0;j<n;j++){
        const x=span*(j+.5),wide=hall||hundred&&rows===2
        for(let row=0;row<rows;row++){
          const sill=y+1.11+row*rise,h=wide?rise-.98:rise*.55
          if(sill<base+.18||door!==undefined&&Math.abs(x-w*door)<4&&sill<y+(elint?4.56:3.88))continue
          const width=span*(wide?.65:.7)
          if(elint)f.panel(x,sill-.12,width+.33,h+.26,.033,0xb8af9d,b.brick)
          f.pane(x,sill,width,h,.068,1+3*((row+j)%4),elint?0xb7b5a8:pale)
          if(lod===2)continue
          f.panel(x,sill,width*.026,h,.078,pale)
          f.panel(x,sill+h*.75,width,.054,.082,pale)
          if(!lod)f.box(x,sill-.08,width+.15,.081,.15,.17,0x88857e)
        }
        if(hall)f.box(x,y+rise+.29,span,.19,.21,.22,pale)
      }
      if(hundred&&!other&&lod<2&&w>16)
        for(const x of [.21,w-.21])f.box(x,y+.29,.13,eave-y-.41,.16,.16,0x895444)
    }
  }
  return true
}}

export const place:Place={name:'borodynskyiSchool',buildings:[
  [91462310,school69],[22206015,campus],[87141213,campus],[154159415,campus]
]}
