import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {rekordnyi} from './scenery/rekordnyi.ts'

const ivory=0xf4efdc,silver=0xb4b6b7,steel=0x565759,trim=0xe4e3db

function glass(f:Face,x:number,y:number,w:number,h:number,lod:number,door=false){
  f.panel(x,y,w,h,.045,steel)
  if(lod===2)return
  const span=(w-.1)/3
  for(let i=-1;i<=1;i++)f.pane(x+span*i,y+.08,span-.08,h-.16,.065,5,0x435567)
  if(lod)return
  for(let i=0;i<4;i++)f.box(x+(i-1.5)*span,y,.073,h,.12,.08,trim)
  f.box(x,y+h*.75,w,.075,.12,.08,trim)
  if(!door)return
  markDoor(f,'door',x,y)
  f.box(x,y,.07,h*.75,.13,.07,trim)
  for(const side of [-1,1])f.box(x+side*.15,y+.8,.05,.55,.17,.1,trim)
  f.box(x,y,w,.1,.32,.29,steel)
}

// 18 August 2016. The two entrances are on different planes.
// The signs of individual shops cannot be read reliably.
export const place:Place={name:'rekordnyi',buildings:[[rekordnyi,{shell({b,ring,building,bottom,top,cap,elevation,lod}){
  if(ring.length!==9||ring[0]!==building.p[0])return false
  cap(b,ring,top,steel)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,silver)
    f.box(m,top-.15,w+.03,.15,.16,.18,steel)
    if(i<1||i>3)continue
    const g=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(m,bottom,w,g(m)+.41-bottom,.02,steel,b.basement)
    if(lod<2)for(let k=1;k<6;k++)f.panel(m,top-k*1.27,w,.023,.03,0x868787)
    const door=i===1?w*.42:m
    const bays=i===1?[w*.1,door,w*.8]:i===2?[door]:[w*.25,w*.75]
    for(const x of bays){
      const entry=x===door
      const width=entry?3.27:i===1&&x<door?2.98:3.56
      glass(f,x,top-3.52,width,2.21,lod)
      glass(f,x,g(x)+(entry?0:.55),width,entry?2.76:2.12,lod,entry)
      if(!lod)f.box(x,top-3.56,width+.1,.075,.18,.16,trim)
    }
    if(i===3)continue
    for(const side of [-1,1]){
      const x=door+side*(i===1?2.62:3.36)
      const width=i===1?1.62:2.64
      if(i===2&&lod<2){
        // Rounded outside edges of the projecting piers at the angled door.
        f.box(x,bottom,width-.42,top+.28-bottom,.49,.53,ivory)
        f.box(x,bottom,width,top+.28-bottom,.28,.32,ivory)
        for(const s of [-1,1]){
          const u=x+s*width/2,v=u-s*.21
          const l=Math.min(u,v),r=Math.max(u,v),a=s<0?.28:.49,b=s<0?.49:.28
          f.poly([l,bottom,a],[r,bottom,b],[r,top+.28,b],[l,top+.28,a],ivory)
        }
      }else f.box(x,bottom,width,top+.28-bottom,.49,.53,ivory)
      if(!lod)for(let k=1;k<=5;k++)f.panel(x,top+.28-k*1.41,width-(i===2?.42:0),.025,.5,0xcfccbe)
    }
    if(i===1){
      f.box(door,top-.25,6.88,.35,.34,.39,ivory)
      if(!lod)for(const dx of [-3,-1,1,3])f.box(door+dx,top,.065,.81,.03,.08,steel)
      f.text('РЕКОРДНЫЙ',door,top-.07,1.07,.38,0xd41d35,true)
    }
  }
  return true
}}]]}
