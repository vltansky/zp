import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {club,offices} from './entrances/sobornyiPorticos.ts'

const white=0xede8d9,stone=0xd6ccba
function balcony(f:Face,y:number,lod:number){
  const c=f.length/2,n=lod===2?8:16
  for(const [u,d,w,h] of club){
    const x=c+u
    f.box(x,y,w,.32,d+h/2,h,stone,true)
    f.box(x,y+4.49,.6,.27,d+.3,.6,white,true)
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n
      const l=x+.22*Math.sin(a),r=x+.22*Math.sin(b),p=d+.22*Math.cos(a),q=d+.22*Math.cos(b)
      f.poly([l,y+.32,p],[r,y+.32,q],[r,y+4.49,q],[l,y+4.49,p],white)
    }
  }
  const depth=(x:number)=>1.68-1.08*((x-c)/c)**2
  const t=y+4.76
  for(let i=0;i<n;i++){
    const l=i*f.length/n,r=(i+1)*f.length/n,p=depth(l),q=depth(r)
    f.poly([l,t,p],[r,t,q],[r,t+.38,q],[l,t+.38,p],white)
    f.poly([l,t,0],[r,t,0],[r,t,q],[l,t,p],stone)
    f.poly([l,t+.38,p],[r,t+.38,q],[r,t+.38,0],[l,t+.38,0],stone)
    if(lod<2){
      for(const h of [.5,1.21,1.36])f.poly([l,t+h,p],[r,t+h,q],[r,t+h+.05,q],[l,t+h+.05,p],white)
      for(let j=0;j<(lod?1:3);j++){
        const x=l+j*(r-l)/3
        f.panel(x,t+.38,j?.027:.06,1.02,depth(x)+.012,white)
      }
    }
  }
  for(const x of [0,f.length])f.box(x,t,.04,.38,depth(x),depth(x),white)
  for(let i=0;i<n;i++){
    const a=Math.PI*i/n,b=Math.PI*(i+1)/n
    const point=(angle:number,r:number):[number,number,number]=>[c-r*Math.cos(angle),y+5.8+r*Math.sin(angle),.34]
    f.poly(point(a,2.33),point(b,2.33),point(b,2.78),point(a,2.78),i%2?white:stone)
  }
}

export const place:Place={
  name:'sobornyi-porticos',
  buildings:[
    [3999289,{facade:({building:{p},b,y,lod})=>{
      const f=new Face(p[5],p[4],b)
      balcony(f,y,lod)
      f.panel(f.length/2,y+.2,4.81,4.48,.19,0x353939)
      for(const x of [-2.4,-.8,0,.8,2.4])f.box(f.length/2+x,y+.2,.09,4.48,.25,.1,stone)
      f.box(f.length/2,y+2.57,4.86,.12,.25,.1,stone)
      return false
    }}],
    [163552853,{facade:({building:{p},b,y,top,lod})=>{
      const f=new Face(p[6],p[5],b),c=f.length/2
      for(const [u,d,w,h] of offices){
        const x=c+u
        f.box(x,y,w,.64,d+h/2,h,0x766b5f,true)
        f.box(x,y+.64,.94,top-y-1.84,d+.42,.84,stone,true)
        f.box(x,top-1.2,1.21,.42,d+.57,1.14,white,true)
        if(lod===0)for(let j=-3;j<=3;j++)f.panel(x+j*.12,y+.75,.044,top-y-2.06,d+.44,0xb9ad99)
      }
      f.box(c,top-.78,12.94,.78,1.67,1.7,stone)
      f.box(c,top-.16,13.27,.22,1.87,1.9,white)
      return false
    }}]
  ]
}
