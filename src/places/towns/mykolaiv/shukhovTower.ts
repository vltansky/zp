import {Face,type Vertex} from '../../../masonry.ts'
import {turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {bar,hoop} from './parts/lattice.ts'

const rust=0x5e4b3f,pale=0x85705f,concrete=0x9a948a,blue=0xa9c2c0,ochre=0xcdb568,cover=0xa58a7a,dark=0x3a322e
// Straight struts between two rings turned by `twist` make the waist by themselves.
const foot=6.05,head=3.55,twist=75*Math.PI/180,lattice=21.4

const spoke=(r:number,a:number,y:number):Vertex=>[r*Math.cos(a),y,r*Math.sin(a)]
const waist=(t:number)=>Math.sqrt(((1-t)*foot)**2+(t*head)**2+2*t*(1-t)*foot*head*Math.cos(twist))

export const place:Place={name:'mykolaivShukhovTower',buildings:[[110656049,{
  replace({building,b,elevation,lod}){
    const p=building.p,n=p.length
    const x=p.reduce((s,q)=>s+q[0],0)/n,z=p.reduce((s,q)=>s+q[1],0)/n
    const y=elevation(x,z),low=Math.min(...p.map(q=>elevation(...q)))-.4
    const f=new Face([x,z],[x+1,z],b),c=[0,0] as const,seg=[40,24,12][lod]
    const struts=[24,24,12][lod],wide=[.17,.19,.34][lod],top=y+lattice
    for(let i=0;i<struts;i++){
      const a=2*Math.PI*i/struts
      for(const s of [-1,1])bar(f,spoke(foot,a,low),spoke(head,a+s*twist,top),wide,i%5?rust:pale)
      if(!lod&&i%3===0)f.box(foot*Math.cos(a),low,.8,y+.3-low,foot*Math.sin(a)+.4,.8,concrete,true)
    }
    const rings=[11,11,5][lod]
    for(let k=1;k<=rings;k++)hoop(f,c,y+lattice*k/rings-.05,waist(k/rings)-.1,[24,16,10][lod],lod===2?.2:.12,rust)
    for(const s of [-1,1])bar(f,[s*.75,low,.3],[s*.75,top+.4,.3],.42,rust)
    if(lod<2){
      // Winding stair round the riser pipes.
      const steps=lod?28:110,turn=2*Math.PI*6/steps,rise=(lattice-1)/steps
      for(let i=0;i<steps;i++){
        const a=i*turn,h=y+.2+i*rise
        bar(f,spoke(.25,a,h),spoke(1.35,a,h),lod?.3:.16,dark)
        bar(f,spoke(1.35,a,h+.95),spoke(1.35,a+turn,h+.95+rise),.07,rust)
        if(!lod&&i%2===0)bar(f,spoke(1.35,a,h),spoke(1.35,a,h+.95),.05,rust)
      }
      turned(f,c,[[0,top-2.2],[2.6,top-2.2],[2.6,top-2.05],[0,top-2.05]],seg,dark)
    }
    // Conical bowl, gallery, painted drum and shallow cap.
    const gallery=y+24.6,drum=y+29.6
    turned(f,c,[[0,top-.05],[head+.15,top-.05]],seg,dark)
    turned(f,c,[[head+.15,top-.05],[head+.15,top+.6]],seg,pale)
    turned(f,c,[[head+.15,top+.6],[4.95,gallery]],seg,concrete,.12)
    turned(f,c,[[4.9,gallery-.12],[5.95,gallery-.12]],seg,dark)
    turned(f,c,[[5.95,gallery-.12],[5.95,gallery+.06]],seg,rust)
    turned(f,c,[[5.95,gallery+.06],[4.6,gallery+.06]],seg,dark)
    const bands:readonly [number,number,number][]=[[gallery,gallery+.95,ochre],[gallery+.95,gallery+2.3,blue],[gallery+2.3,drum,concrete]]
    for(const [from,to,col] of bands)turned(f,c,[[4.68,from],[4.68,to]],seg,col,.14)
    turned(f,c,[[4.68,drum],[4.78,drum],[4.78,drum+.12],[2.2,drum+1.25]],seg,cover,.1)
    turned(f,c,[[1.05,drum+1.1],[1.05,drum+1.7],[0,drum+1.95]],seg/2,dark)
    bar(f,[0,drum+1.8,0],[0,drum+3.3,0],.07,dark)
    const posts=[28,14,0][lod]
    for(let i=0;i<posts;i++){
      const a=2*Math.PI*i/posts,e=a+2*Math.PI/posts,h=gallery+.05
      bar(f,spoke(5.9,a,h),spoke(5.9,a,h+1.15),.06,rust)
      bar(f,spoke(5.9,a,h),spoke(4.95,a,gallery-1),.1,dark)
      if(!lod)for(const [u,v] of [[0,1.1],[1.1,0]])bar(f,spoke(5.9,a,h+u),spoke(5.9,e,h+v),.045,rust)
    }
    hoop(f,c,gallery+1.2,5.9,lod===2?10:28,lod===2?.12:.07,rust)
    if(lod===2)return true
    hoop(f,c,drum+1.75,2.15,16,.06,dark)
    hoop(f,c,drum+1.4,2.15,16,.05,dark)
    for(let i=0;i<8;i++)bar(f,spoke(2.15,i*Math.PI/4,drum+1.1),spoke(2.15,i*Math.PI/4,drum+(i%3?1.8:2.2)),.06,dark)
    // The ladder hangs outside the last ring and reaches the gallery from below.
    const ladder=(r:number,h:number,k:number):Vertex=>[-r,h,k]
    for(const k of [-.3,.3])bar(f,ladder(3.75,top-2.6,k),ladder(5.3,gallery-.1,k),.07,dark)
    if(!lod)for(let i=1;i<16;i++){
      const t=i/16,r=3.75+1.55*t,h=top-2.6+(gallery-.1-top+2.6)*t
      bar(f,ladder(r,h,-.3),ladder(r,h,.3),.04,dark)
    }
    return true
  }
}]]}
