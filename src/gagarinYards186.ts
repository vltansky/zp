import {apartmentBalcony} from './balcony.ts'
import {pediment} from './facades.ts'
import {opening,strip} from './fittings.ts'
import type {Face} from './masonry.ts'
import {rear186Doors,rear186Floor} from './quarter24.ts'
import type {Elevation} from './types.ts'

export function rear186Entry(f:Face,edge:number,grade:Elevation,lod:number){
  const plan=rear186Doors.get(edge)!
  const x=f.length*plan.center,d=plan.landing
  const y=rear186Floor(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,plan)
  f.box(x,y-.24,plan.width,.24,d,d,0x918779,true)
  f.box(x,y,1.34,2.22,.065,.095,0x6d6257)
  f.box(x,y+.025,1.14,2.05,.092,.075,0x494540)
  if(lod<2){
    f.box(x+.41,y+.91,.053,.23,.129,.042,0xae9f8a)
    f.panel(x,y+2.06,1.16,.075,.098,0x756454)
  }
  if(edge===3){
    // The westward photo resolves the curved canopy in profile.
    const panels=lod===0?10:6,base=y+2.35,depth=1.2
    for(let i=0;i<panels;i++){
      const a=2*i/panels-1,b=2*(i+1)/panels-1
      const left=x+a*1.01,right=x+b*1.01
      const top=base+.33*(1-a*a),next=base+.33*(1-b*b)
      f.poly([left,top,.08],[left,top,depth],[right,next,depth],[right,next,.08],0x514849)
      f.poly([right,next-.042,.08],[right,next-.042,depth],[left,top-.042,depth],[left,top-.042,.08],0x3c3735)
      strip(f,left,top,right,next,depth+.013,.034,0x8d8074)
    }
  }
  return x
}

export function rear186Gable(f:Face,x:number,top:number){
  const width=12.9,h=2.31,depth=.25
  pediment(f,x,top-.06,width,h,depth,0xa28d76)
  const ridge=top+h-.06
  // The rear ridge connects to the main roof. Draw its depth at every LOD
  // so the photographed silhouette holds both from the court and above it.
  for(const side of [-1,1]){
    const end=x+side*width/2,foot=top-.06
    const a:[number,number,number]=[end,foot,depth],b:[number,number,number]=[x,ridge,depth]
    const c:[number,number,number]=[x,top+.06,-5.6],d:[number,number,number]=[end,foot,-5.6]
    if(side<0)f.poly(a,d,c,b,0x746961)
    else f.poly(b,c,d,a,0x746961)
  }
}

export function rear186Return(f:Face,edge:number,y:number,rise:number,levels:number,grade:Elevation,lod:number){
  const w=f.length,near=lod===0
  const door=rear186Entry(f,edge,grade,lod)
  const bays=edge===6?[.53,.8]:[.20,.51,.82]
  for(const [i,t] of bays.entries())for(let level=0;level<levels;level++){
    const x=w*t,h=y+level*rise
    if(level===0&&Math.abs(x-door)<1.02)continue
    if(edge===4&&level>0&&i!==1){
      apartmentBalcony(f,x,h+.20,2.18,rise,48*i+level,near,false,
        {enclosed:i===0?level===1||level===4:level!==2,frame:0xd7d0c0,skirt:level%2?0xb5ac9f:0x9c9282})
      continue
    }
    opening(f,x,h+.87,edge===6?1.29:1.40,rise*.52,11+level+i*22,near,'inset')
  }
  // The pipe in photo 12 steps below the window above the outer door.
  // Keep the main run at middle distance and drop clamps from distant pages.
  const pipe=y+3.04,colour=0x71654f
  if(edge===6){
    const marks=[[.12,0],[door-.75,0],[door-.50,-.36],[door+.56,-.36],[door+.80,0],[w,0]]
    for(let i=1;i<marks.length;i++){
      const [a,h]=marks[i-1],[b,k]=marks[i]
      strip(f,a,pipe+h,b,pipe+k,.128,.065,colour)
    }
    if(near)for(const x of [1.1,3.4,6.8,11.2])f.box(x,pipe-.07,.05,.14,.145,.12,0x857966)
  }else{
    strip(f,0,pipe,w,pipe,.128,.065,colour)
  }
}
