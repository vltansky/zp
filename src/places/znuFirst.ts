import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {halfDisc} from '../turnedForms.ts'
import type {Place} from './place.ts'

const stone=0x988a78,trim=0xe0c9a7,shadow=0x836e5b,frame=0xe5e0d2,glass=0x617887
// Zhukovskoho 66. The projecting five bays face the avenue of poplars.
// Side and courtyard windows follow the spacing of the photographed wings.
export const place:Place={name:'znu-first',buildings:[[60905881,{
  facade({b,building,ring,bottom,top,tint,lod,elevation}){
    if(ring.length!==20||ring[10]!==building.p[9])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2,front=i===10
      const base=top-10.6
      f.panel(m,bottom,w,base-bottom,0,stone,b.stucco)
      f.panel(m,base,w,top-base,0,tint,b.brick,2.8)
      f.box(m,top-.48,w+.16,.48,.36,.4,trim,true)
      f.panel(m,base-.2,w,.22,.1,shadow)
      if(front){
        const peak=top+4.75
        f.poly([0,top,0],[w,top,0],[m,peak,0],[m,peak,0],tint)
        for(const s of [-1,1]){
          const edge=m+s*m
          const x0=s<0?edge:m,x1=s<0?m:edge,y0=s<0?top:peak,y1=s<0?peak:top
          f.poly([x0,y0-.42,.11],[x1,y1-.42,.11],[x1,y1+.09,.11],[x0,y0+.09,.11],trim)
          f.poly([x0,y0+.09,.24],[x1,y1+.09,.24],[x1,y1+.09,-6],[x0,y0+.09,-6],shadow)
          const x=m+s*w*.4
          if(lod<2)for(let k=0;k<12;k++){
            const a=k*Math.PI/6,r=a+Math.PI/6
            f.poly([x+.86*Math.cos(a),top-3+.86*Math.sin(a),.16],
              [x+.86*Math.cos(r),top-3+.86*Math.sin(r),.16],
              [x+.68*Math.cos(r),top-3+.68*Math.sin(r),.16],
              [x+.68*Math.cos(a),top-3+.68*Math.sin(a),.16],shadow)
          }
          f.box(m+s*(m-.45),base,.65,top-base-.49,.16,.19,trim)
          if(lod<2)f.box(x,base+3.64,3,.2,.24,.25,trim,true)
        }
        f.poly([w,top,-6],[0,top,-6],[m,peak,-6],[m,peak,-6],tint)
        f.box(m,base-.24,w,.24,.32,.34,trim,true)
        f.panel(m,top-1,w,.13,.12,shadow)
        if(!lod)for(let k=0;k<27;k++)f.box((k+.5)*w/27,top-.82,.34,.34,.26,.27,shadow)
      }
      if(w<4.5)continue
      const bays=front?5:Math.max(1,Math.round(w/3.55))
      for(let j=0;j<bays;j++){
        const x=(j+.5)*w/bays,door=front&&j===2
        if(door){
          const g=elevation(f.x+x*f.u,f.z+x*f.v)
          f.panel(x,g,3.14,3.65,.13,trim)
          f.panel(x,g,2.64,3.26,.17,shadow)
          for(const s of [-1,1])f.pane(x+s*.6,g+.08,1.08,2.56,.22,2,glass)
          if(!lod)markDoor(f,'door',x,g,{name:'ЗНУ'})
        }
        for(let k=door?1:0;k<3;k++){
          const arch=front&&k===2
          if(arch&&(j===0||j===4))continue
          const y=base+[-3.32,.94,5.23][k],width=arch?2.24:front?1.91:1.44,h=arch?2.9:k===0?2.05:2.48
          if(lod<2||front)f.panel(x,y-.11,width+.28,h+.22,.04,arch?shadow:frame)
          f.pane(x,y,width,h,.065,2+k,glass)
          if(arch){
            f.panel(x,y-.48,width+.42,.19,.17,shadow)
            halfDisc(f,x,y+h,width/2+.14,.08,shadow,10)
            halfDisc(f,x,y+h,width/2,.095,glass,10)
          }
          if(!lod||front){
            f.panel(x,y,.09,h,.13,arch?shadow:frame)
            f.panel(x,y+h*.74,width,.085,.14,arch?shadow:frame)
          }
        }
      }
    }
    return true
  }
}]]}
