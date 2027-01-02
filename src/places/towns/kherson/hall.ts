import {Face,type Vertex} from '../../../masonry.ts'
import type {Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {markDoor} from '../../../doorways.ts'
import type {Lod} from './parts/masses.ts'

// A photograph of August 2012: pale concrete fins under a parabolic rim, over a
// long glazed foyer. The rear and the plan of the shell roof follow the outline only.
const concrete=0xbdbab1,rim=0xd2cfc5,gap=0x2f3133,frame=0xe4e2da,glass=0x33434f,plinth=0x77756f
const foyer=5.9,crest=24,x0=12,x1=60.5,fins=31

const rise=(x:number)=>{
  const t=Math.min(1,Math.abs(2*(x-x0)/(x1-x0)-1))
  return foyer+.5+(crest-foyer-.5)*(1-t**2.3)**.72
}
// The finned wall bows out over the foyer roof.
const bow=(x:number)=>-28+8*(1-(2*(x-x0)/(x1-x0)-1)**2)

/** The mapped rear of the shell as a function of x in the frame of the front. */
function rear(f:Face,arc:readonly Point[]){
  const local=arc.map(([px,pz])=>[(px-f.x)*f.u+(pz-f.z)*f.v,(pz-f.z)*f.u-(px-f.x)*f.v]).sort((a,b)=>a[0]-b[0])
  return (x:number)=>{
    const found=local.findIndex(q=>q[0]>=x),i=found<0?local.length-1:Math.max(1,found),[ax,ad]=local[i-1],[bx,bd]=local[i]
    return Math.min(-28.2,ad+(bd-ad)*Math.min(1,Math.max(0,(x-ax)/(bx-ax))))
  }
}

function shell(f:Face,y:number,bottom:number,lod:Lod,back:(x:number)=>number){
  const step=(x1-x0)/fins,rows=lod===2?3:6,low=(x:number)=>Math.min(rise(x),8.5)
  const skin=(x:number,k:number):Vertex=>{
    const s=k/rows
    return [x,y+.35+low(x)+(rise(x)-low(x))*(1-s*s),bow(x)+.3+(back(x)-bow(x)-.3)*s]
  }
  for(let i=0;i<fins;i++){
    const a=x0+i*step,c=a+step,l=a+step*.17,r=c-step*.17,z=.5
    const at=(x:number,h:number,out:number):Vertex=>[x,y+h,bow(x)+out]
    const lip=(x:number)=>Math.max(foyer,rise(x)-.75)
    f.poly(at(a,foyer-.3,-z),at(c,foyer-.3,-z),at(c,rise(c),-z),at(a,rise(a),-z),gap)
    f.poly(at(l,foyer-.1,0),at(r,foyer-.1,0),at(r,rise(r)-.6,0),at(l,rise(l)-.6,0),concrete)
    if(lod<2){
      f.poly(at(r,foyer-.1,0),at(r,foyer-.1,-z),at(r,rise(r)-.6,-z),at(r,rise(r)-.6,0),concrete,.8)
      f.poly(at(l,foyer-.1,-z),at(l,foyer-.1,0),at(l,rise(l)-.6,0),at(l,rise(l)-.6,-z),concrete,.86)
    }
    if(!lod)for(let h=foyer+2.3;h<Math.min(rise(l),rise(r))-1.2;h+=2.4)
      f.poly(at(l,h,.015),at(r,h,.015),at(r,h+.06,.015),at(l,h+.06,.015),plinth)
    // The rim: face, soffit, then the roof behind it.
    f.poly(at(a,lip(a),.3),at(c,lip(c),.3),at(c,rise(c)+.35,.3),at(a,rise(a)+.35,.3),rim)
    f.poly(at(a,lip(a),-z),at(c,lip(c),-z),at(c,lip(c),.3),at(a,lip(a),.3),rim,.6)
    for(let k=0;k<rows;k++)f.poly(skin(a,k),skin(c,k),skin(c,k+1),skin(a,k+1),rim,.92)
    const p=skin(a,rows),q=skin(c,rows)
    f.poly([c,bottom,q[2]],[a,bottom,p[2]],p,q,concrete,.9)
  }
  for(const [x,turn] of [[x0,false],[x1,true]] as const){
    const d=back(x),h=y+rise(x)+.35,corners:Vertex[]=[[x,bottom,d],[x,bottom,bow(x)+.3],[x,h,bow(x)+.3],[x,h,d]]
    if(turn)corners.reverse()
    f.poly(corners[0],corners[1],corners[2],corners[3],concrete,.88)
  }
}

/** A white framed glass leaf. */
function leaf(f:Face,x:number,y:number,d:number,lod:Lod){
  f.panel(x,y,1.2,2.5,d+.05,frame)
  f.panel(x,y+.35,.94,1.95,d+.07,glass)
  if(!lod)markDoor(f,'door',x,y)
}

/** One side of the foyer: glazing between white posts under a deep fascia. */
function glazed(f:Face,y:number,bottom:number,lod:Lod,entrances:readonly number[]){
  const l=f.length,m=l/2,d=-.9,count=Math.max(2,Math.round(l/2.8)),w=l/count
  f.box(m,bottom,l-1.8,y+.6-bottom,d+.15,.5,plinth)
  f.panel(m,y+.6,l-1.8,3.8,d,glass)
  f.box(m,y+4.35,l,foyer-4.35,.5,1.7,concrete)
  f.box(m,y+foyer-.18,l+1,.24,.62,.5,rim)
  if(lod===2)return
  for(let i=1;i<count;i++)f.box(i*w,y+.6,.2,3.8,d+.14,.2,frame)
  f.box(m,y+1.5,l-1.8,.1,d+.1,.12,frame)
  f.box(m,y+3.2,l-1.8,.1,d+.1,.12,frame)
  if(!lod)for(let i=0;i<count;i++)if(i%3)f.panel((i+.5)*w,y+1.6,w-.3,1.58,d+.03,i%3>1?0x4b5a62:0x3e4d57)
  for(const x of entrances){
    f.box(x,bottom,5.4,y+.16-bottom,1.1,2,0x9a968c)
    for(const k of [-1.35,0,1.35])leaf(f,x+k,y+.16,d+.16,lod)
    for(const k of [-2.03,-.68,.68,2.03])f.box(x+k,y+.16,.12,2.6,d+.28,.14,frame)
  }
}

export const place:Place={name:'kherson-yuvileinyi-hall',buildings:[[173730547,{
  shell({building:{p},b,y,bottom,lod}){
    if(p.length<22)return false
    const f=new Face(p[19],p[18],b),l=f.length,t=y+foyer
    glazed(f,y,bottom,lod,[l*.36,l*.64])
    glazed(new Face(p[18],p[17],b),y,bottom,lod,[])
    glazed(new Face(p[20],p[19],b),y,bottom,lod,[])
    for(const [i,j] of [[17,16],[16,15],[15,14],[0,21],[21,20]]){
      const w=new Face(p[i],p[j],b)
      w.box(w.length/2,bottom,w.length,t-bottom,0,.3,concrete)
    }
    const roof=0x8d8a82,h=t-.05
    f.poly([0,h,0],[l,h,0],[87.3,h,-26.2],[1.1,h,-28.1],roof)
    f.poly([l,h,0],[93.5,h,-25.9],[87.3,h,-26.2],[87.3,h,-26.2],roof)
    f.poly([1.1,h,-28],[87.3,h,-26.2],[86.1,h,-29],[60.5,h,-28.7],roof)
    shell(f,y,bottom,lod,rear(f,p.slice(0,15)))
    return true
  }
}]]}
