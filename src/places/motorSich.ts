import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const blue=0x254db5,silver=0xc5cad3,glass=0x415569

export const place:Place={name:'motor-sich',buildings:[[161851495,{
  shell({building:{p},b,ring,cap,bottom,top,lod,elevation}){
    if(p.length!==4)return false
    const f=new Face(p[3],p[2],b),x=f.length/2
    const g=elevation(f.x+x*f.u-.55*f.v,f.z+x*f.v+.55*f.u)
    for(const [i,a] of p.entries()){
      const wall=new Face(p[(i+1)%4],a,b),w=wall.length
      wall.panel(w/2,bottom,w,top-bottom,0,i===2?0x884733:0x898e96)
    }
    cap(b,ring,top,0x888b91)
    // The blue upper storeys project over the brick base. Four groups
    // of three silver bays alternate with pairs of blue ones.
    const base=g+3.35,h=top-base,bay=f.length/20
    f.box(x,base,f.length,h,.48,.49,blue)
    for(let i=0;i<20;i++){
      const u=(i+.5)*bay
      if(i%5>=1&&i%5<=3)f.panel(u,base,bay,h*.88,.49,silver)
      for(let j=0;j<2;j++){
        const y=base+h*(.13+j*.39)
        f.panel(u,y,bay-.16,h*.23,.53,glass)
        if(lod===0){
          f.panel(u,y+h*.17,bay-.16,.062,.55,silver)
          f.panel(u+bay*.2,y,.06,h*.23,.56,silver)
        }
      }
    }
    f.panel(x,g,19,3.32,.035,glass)
    for(let i=-6;i<=6;i++)f.panel(x+1.56*i,g,.12,3.32,.065,silver)
    f.panel(x,g+2.35,19,.11,.08,silver)
    if(lod<2)for(let i=-6;i<6;i++){
      const u=x+1.56*(i+.5)
      f.panel(u,g,1.42,.41,.078,silver)
      f.panel(u+.46,g+.89,.09,.51,.092,silver)
    }
    for(const u of [.14,f.length-.14])f.box(u,base,.29,h+.2,.61,.69,silver)
    if(lod===0)for(let j=0;j<4;j++)for(const u of [x/2-4.7,x*1.5+4.7])
      f.panel(u,g+.58+j*.67,x-9.62,.025,.02,0x562e25)
    if(!lod)markDoor(f,'door',x,g)
    for(const u of [.21,.5,.79])f.panel(f.length*u,top-.03,.1,.86,.14,0x474a52)
    f.text('МОТОР СІЧ',x,top+.16,2.24,.22,0x193892)
    f.text('1907',x-10.2,top+.16,1.43,.22,0xc5432c)
    return true
  }
}]]}
