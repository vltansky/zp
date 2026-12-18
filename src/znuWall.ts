import {riser,tread,znuPosts,znuPostDepth,type Staircase} from './entrances.ts'
import type {Face} from './masonry.ts'

const white=0xe9e8dc,iron=0x373f43,glass=0x4f656b

function portico(f:Face,x:number,y:number,plan:Staircase,near:boolean){
  const width=plan.width,h=3.07
  f.panel(x,y,width,h,.13,glass)
  for(let i=-7;i<=7;i++){
    const a=x+i*1.04
    f.pane(a,y+.08,.99,h-.1,.15,3,0x63808a)
    f.panel(a-.52,y,.06,h,.19,white)
  }
  for(const sign of [-1,1]){
    const a=x+sign*3.12
    for(const dir of [-1,1]){
      f.pane(a+dir*.52,y+.05,.95,2.27,.205,12,0x9cafbb)
      f.panel(a+dir*.055,y+.84,.038,.42,.224,white)
    }
    f.panel(a,y+2.32,2.11,.095,.217,white)
  }
  for(const u of znuPosts){
    const a=x+u
    f.box(a,y,.36,h,znuPostDepth+.18,.36,white,true)
    for(const b of [0,h-.19])f.box(a,y+b,.48,.19,znuPostDepth+.24,.48,white,true)
    if(near)f.box(a,y+h-.09,.61,.09,znuPostDepth+.305,.61,white,true)
  }
  f.box(x,y+h,width+.36,.81,2.53,2.58,0xb7bdba)
  f.panel(x,y+h+.07,width+.3,.67,2.55,white)
  f.text('ЗАПОРІЗЬКИЙ НАЦІОНАЛЬНИЙ УНІВЕРСИТЕТ',x,y+h+.125,.56,2.575,0x123e63)
  for(const sign of [-1,1]){
    const a=x+sign*(width/2-.14)
    for(let i=0;i<=plan.count;i++){
      const d=plan.landing+tread*i,b=y-i*riser
      f.box(a,b-.12,.055,1.03,d+.027,.055,iron,true)
      if(i===plan.count)break
      for(const r of [0,.046]){
        f.poly([a-.045,b+.9+r,d],[a-.045,b+.9+r-riser,d+tread],
          [a+.045,b+.9+r-riser,d+tread],[a+.045,b+.9+r,d],iron)
      }
      for(const s of [-.045,.045]){
        f.poly([a+s,b+.9,d],[a+s,b+.946,d],[a+s,b+.946-riser,d+tread],[a+s,b+.9-riser,d+tread],iron)
      }
    }
  }
}

export function znuWall(f:Face,y:number,rise:number,front:boolean,near:boolean,plan:Staircase){
  const w=f.length,centre=w*plan.center
  f.panel(w/2,y-3.6,w,3.6+plan.rise,.08,0x707269)
  if(w<3.4)return
  if(front)portico(f,centre,y+plan.rise,plan,near)
  const n=Math.max(1,Math.floor(w/3.21))
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n
    for(let level=0;level<4;level++){
      // The photographed lobby takes the central ground-floor bays only.
      if(front&&!level&&Math.abs(x-centre)<plan.width/2+1.14)continue
      const sill=y+rise*level+1
      f.panel(x,sill,2.17,2.05,.074,white)
      f.pane(x,sill+.08,2,1.9,.09,(i*5+level*3)%12,0xa3b4ba)
      if(!near)continue
      for(const u of [-.34,.34])f.panel(x+u,sill+.06,.058,1.96,.101,white)
      f.panel(x,sill+1.53,2,.07,.11,white)
      f.box(x,sill-.04,2.27,.08,.2,.19,0xb9aea0)
      if(front&&level>0&&(i+7*level)%11===2){
        f.box(x+.7,sill-.61,.73,.46,.43,.4,0xdcdad0)
        f.pane(x+.59,sill-.57,.46,.36,.445,14)
      }
    }
  }
}
