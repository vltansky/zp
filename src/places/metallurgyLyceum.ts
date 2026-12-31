import {Face} from '../masonry.ts'
import type {Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'
import {lyceum} from './scenery/metallurgyPlan.ts'

const finish=0x9ca3ab,light=0xe3e2d7,base=0x827e7a,roof=0x7d7974,frame=0xe9e9df

function portico(f:Face,m:number,y:number,h:number,lod:number){
  const shadow=0x383443
  f.box(m,y-.5,8.46,12.95,.14,.15,finish)
  for(const sign of [-1,1]){
    f.box(m+sign*2.22,y-.1,.79,12.45,.35,.37,light)
    f.box(m+sign*1.52,y+2.82,.23,.23,.38,.24,light)
  }
  f.panel(m,y,2.14,3.1,.175,shadow)
  f.pane(m-.59,y+.1,.72,2.35,.19,4,0x666973)
  f.box(m,y+3.5,3.94,.22,.67,.7,light)
  for(let k=0;k<2;k++){
    const sill=y+4.2+k*3.92
    f.pane(m,sill,2.85,2.45,.18,5,0xb9c4c8)
    f.box(m,sill-.12,3.1,.14,.31,.25,light)
    if(!lod)for(const s of [-1,1])f.panel(m+s*.45,sill,.085,2.45,.21,frame)
  }
  // June 2016 view. The text on the blue plaque is not readable.
  f.box(m,y+3.17,.86,.28,.26,.06,0x243c74)
  f.poly([m-.84,y+6.39,.4],[m+.25,y+5.5,1.03],[m+.25,y+5.92,1.03],[m-.84,y+6.81,.4],0x2366ac)
  f.poly([m-.84,y+5.97,.4],[m+.25,y+5.08,1.03],[m+.25,y+5.5,1.03],[m-.84,y+6.39,.4],0xffd142)
  f.poly([m-5.5,h,.4],[m+5.5,h,.4],[m,h+3.52,.4],[m,h+3.52,.4],finish)
  for(const s of [-1,1]){
    const a=s<0?m-5.7:m,b=s<0?m:m+5.7,l=h+(s<0?0:3.62),r=h+(s<0?3.62:0)
    f.poly([a,l,.57],[b,r,.57],[b,r,-9.2],[a,l,-9.2],roof)
    f.poly([a,l-.28,.57],[b,r-.28,.57],[b,r,.57],[a,l,.57],light)
  }
  const circle=(angle:number,r:number,d:number):[number,number,number]=>[m+r*Math.cos(angle),h+1.35+r*Math.sin(angle),d]
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8
    f.poly(circle(a,.71,.44),circle(b,.71,.44),circle(a,0,.44),circle(a,0,.44),shadow)
    f.poly(circle(a,.71,.47),circle(a,.93,.47),circle(b,.93,.47),circle(b,.71,.47),light)
  }
  f.panel(m,h+.65,.065,1.4,.48,light)
  f.panel(m,h+1.31,1.4,.065,.48,light)
}

// White kerbs and the green opening seen from the June 2016 crossing.
function entranceWalk(f:Face,elevation:Elevation){
  const way:Point[]=[[4651.9,-3589.02],[4648.15,-3587.4],[4640.7,-3584.34],[4630.45,-3579.58]]
  for(let i=1;i<way.length;i++){
    const [a,b]=way[i-1],[x,z]=way[i],n=Math.ceil(Math.hypot(x-a,z-b))
    const face=new Face(way[i-1],way[i],f.batches)
    for(const s of [-1,1])for(let j=0;j<n;j++){
      const u=face.length*(j+.5)/n,d=s*.99
      const y=elevation(a+face.u*u-face.v*d,b+face.v*u+face.u*d)
      face.box(u,y-.08,face.length/n+.012,.16,d,.102,light)
    }
  }
  const gate=new Face([4652.7,-3586.8],[4650.9,-3591.2],f.batches)
  for(const x of [0,gate.length]){
    const y=elevation(gate.x+x*gate.u,gate.z+x*gate.v)
    gate.box(x,y-.12,.19,1.9,.096,.19,0x2b675d,true)
  }
}

export const place:Place={name:'metallurgy-lyceum',buildings:[[lyceum,{shell({building,b,bottom,y,lod,elevation}){
  const p=building.p,h=y+12.55
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2,end=i%2===0,front=i===1
    f.panel(m,bottom,w,y+.51-bottom,0,base,b.basement)
    f.panel(m,y+.51,w,12.04,0,finish,b.stucco)
    f.box(m,h-.56,w+.36,.39,.19,.22,light)
    f.box(m,h-.18,w+.84,.19,.42,.47,frame)
    if(end)f.poly([0,h,0],[w,h,0],[m,h+2.6,0],[m,h+2.6,0],base)
    else f.poly([-.4,h,.48],[w+.4,h,.48],[w+.4,h+2.6,-9],[-.4,h+2.6,-9],roof)
    const count=end?4:front?16:18,step=(w-(front?5.3:0))/count
    for(let n=0;n<count;n++){
      const x=step*(n+.5)+(front&&n>=count/2?5.3:0)
      if(front&&n%2===0)f.box(x-step/2,y+.34,.72,11.75,.23,.26,light)
      for(let k=0;k<3;k++){
        const sill=y+1.12+k*3.92
        f.panel(x,sill-.08,2.09,2.54,.04,frame)
        f.pane(x,sill,1.94,2.39,.057,(n+5*k)%12,0xb3b8be)
        if(!lod){
          for(const sign of [-1,1])f.panel(x+sign*.32,sill,.061,2.39,.08,frame)
          f.panel(x,sill+1.67,1.94,.06,.09,frame)
        }
      }
    }
    if(front){
      portico(f,m,y,h,lod)
      if(!lod)entranceWalk(f,elevation)
    }
  }
  return true
}}]]}
