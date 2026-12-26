import {Face} from '../masonry.ts'
import type {Batches} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// "House with tower", Metalurhiv 1, corner of Rekordna (1950s). The corner
// tower, its open colonnade storey and the belvedere come from the Commons
// photos in references/metalurhiv-1-tower/ (docs/places/metalurhiv-tower.md).
const id=163559971
// The tower stands on the short end of the avenue wing that faces Rekordna.
// The edge nearest `corner` with a length in `span` becomes its front face.
const corner:Point=[-80,-1265],span=[11,16]
const render=0x908e8d,joint=0x73716f,plinth=0x7c7a78,cornice=0x7e7972,stone=0x7a7772,
  core=0x4f4c49,portal=0xbdbab3,slab=0x8d8983,roof=0x5d5a57
// Wing storeys, tower body, colonnade storey, entablature and belvedere.
const H={storey:3.3,top:17.2,body:24.1,columns:29,entablature:30.1,belvedere:34.8,rail:35.7}
const pitch=3.3,gallery=2.2,bel=5.4

function windows(f:Face,y:number,from:number,to:number,lod:number,edge:number,step=pitch){
  const w=f.length,n=Math.max(1,Math.round(w/step))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    for(let fy=y+from+.9,k=0;fy+1.8<y+to;fy+=H.storey,k++){
      f.pane(x,fy,1.4,1.8,.02,(edge+i+k)%6,0xdcdfdd)
      if(lod<2)f.box(x,fy-.12,1.6,.12,.12,.15,slab)
    }
  }
}

function wall(f:Face,y:number,bottom:number,top:number,d:number,lod:number){
  const w=f.length,b=f.batches
  const base=Math.max(bottom,y+1)
  if(bottom<base)f.panel(w/2,bottom,w,base-bottom,d,plinth,b.stucco,2.4)
  f.panel(w/2,base,w,top-base,d,render,b.stucco,2.4)
  // Scored stone-like render: horizontal courses on the near view only.
  if(!lod)for(let v=base+.6;v<top-.8;v+=.8)f.panel(w/2,v,w,.05,d+.015,joint)
}

function cornices(f:Face,top:number,out=0){
  f.box(f.length/2,top-.6,f.length+.3+out,.3,.3,.4,cornice)
  f.box(f.length/2,top-.3,f.length+.6+out,.3,.6,.7,cornice)
}

// Square plan corners, walking the same way as the ring so every Face keeps
// its outward normal: front edge a->c, then back into the wing by `s`.
function square(a:Point,c:Point,s:number,inset=0):Point[]{
  const dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l,nx=-v,nz=u
  const p=(x:number,d:number):Point=>[a[0]+x*u+d*nx,a[1]+x*v+d*nz]
  return [p(inset,-inset),p(l-inset,-inset),p(l-inset,inset-s),p(inset,inset-s)]
}

function inside(p:Point,ring:Point[]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,zi]=ring[i],[xj,zj]=ring[j]
    if((zi>p[1])!==(zj>p[1])&&p[0]<(xj-xi)*(p[1]-zi)/(zj-zi)+xi)hit=!hit
  }
  return hit
}

function arch(f:Face,x:number,y:number,r:number,d:number,col:number){
  const seg=6
  for(let i=0;i<seg;i++){
    const t0=Math.PI*i/seg,t1=Math.PI*(i+1)/seg
    f.poly([x,y,d],[x+r*Math.cos(t0),y+r*Math.sin(t0),d],[x+r*Math.cos(t1),y+r*Math.sin(t1),d],[x,y,d],col)
  }
}

function tower(b:Batches,ring:Point[],front:number,y:number,bottom:number,lod:number,cap:(b:Batches,ring:Point[],y:number,tint:number)=>void){
  const a=ring[front],c=ring[(front+1)%ring.length],s=Math.min(Math.hypot(c[0]-a[0],c[1]-a[1]),14.5)
  // Tower mass stands 0.8 m proud of the wings, past the wing cornice.
  const q=square(a,c,s,-.8)
  for(let i=0;i<4;i++){
    const f=new Face(q[i],q[(i+1)%4],b),w=f.length
    const nx=-f.v,nz=f.u,mid:Point=[f.x+f.u*w/2+nx*.6,f.z+f.v*w/2+nz*.6]
    const street=!inside(mid,ring)
    // Faces buried in the wings start at the wing roof.
    wall(f,y,street?bottom:y+H.top,y+H.body,0,lod)
    if(street)windows(f,y,1.1,H.top,lod,i,w/3)
    windows(f,y,H.top,H.body,lod,i+3,w/3)
    cornices(f,y+H.body,.6)
    // Pale arched portal on the axis of the avenue face: a wide surround, a
    // recessed field with one window, and the door in its own frame. Its size
    // is read off the storeys on the August 2016 street panorama.
    if(street&&i!==0&&lod<2){
      const x=w/2
      if(y-bottom>.2)for(let k=0;k<2;k++)f.box(x,bottom,4.6+k*.6,(y-bottom)*(1-k*.45),1.5+k*.45,1.7+k*.45,slab)
      f.box(x,y,4.6,5.4,.24,.24,portal)
      arch(f,x,y+5.4,2.3,.24,portal)
      f.panel(x,y,3.5,5.4,.26,0x9b9893,b.stucco,2.4)
      arch(f,x,y+5.4,1.75,.26,0x9b9893)
      f.pane(x,y+4.4,1.3,1.7,.28,4,0xdcdfdd)
      f.box(x,y+4.24,1.6,.14,.4,.16,slab)
      f.box(x,y,2.5,3.1,.36,.12,portal)
      arch(f,x,y+3.1,1.25,.36,portal)
      f.box(x,y,1.5,2.6,.38,.03,0x2f2a27)
      arch(f,x,y+2.6,.75,.39,0x2f2a27)
    }
    // Open colonnade storey: core wall set back, columns on the face line.
    const g=y+H.body
    f.panel(w/2,g,w-2*gallery,H.columns-H.body,-gallery,core)
    if(lod<2)for(let k=0;k<3;k++)f.pane(w*(k+1)/4,g+.9,1.2,2.4,-gallery+.02,k+i,0x9aa3a8)
    f.poly([0,y+H.columns,.2],[w,y+H.columns,.2],[w-gallery,y+H.columns,-gallery],[gallery,y+H.columns,-gallery],0x77736e,.55)
    const n=6
    for(let k=0;k<n;k++){
      const x=Math.min(w-.45,Math.max(.45,w*k/n)),end=k===0
      const cw=end?1.1:.75
      if(lod===2){if(end)f.box(x,g,cw,H.columns-H.body,.15,cw,stone);continue}
      f.box(x,g,cw+.25,.35,.25,cw+.3,stone)
      f.box(x,g+.35,cw,H.columns-H.body-.7,.1,cw,stone,true)
      f.box(x,y+H.columns-.35,cw+.3,.35,.25,cw+.35,stone)
    }
    f.box(w/2,y+H.columns,w+.4,H.entablature-H.columns,.3,1.2,cornice)
    if(lod<2)f.box(.6,y+H.entablature,.55,.55,.1,.55,stone)
  }
  cap(b,q,y+H.body,roof)
  cap(b,square(a,c,s,-1.1),y+H.entablature,roof)
  // Belvedere: small square lantern with arched openings and a balustrade.
  const m=(s-bel)/2,p=square(a,c,s,m)
  for(let i=0;i<4;i++){
    const f=new Face(p[i],p[(i+1)%4],b),w=f.length,g=y+H.entablature
    f.panel(w/2,g,w,H.belvedere-H.entablature,0,render,b.stucco,2.4)
    f.pane(w/2,g+.8,1.5,2.6,.02,i,0x2f3133)
    arch(f,w/2,g+3.4,.75,.03,0x2f3133)
    if(lod<2)for(const x of [.3,w-.3])f.box(x,g,.6,H.belvedere-H.entablature,.15,.6,stone)
    cornices(f,y+H.belvedere,.3)
    f.box(w/2,y+H.belvedere,w+.6,.15,.3,.3,cornice)
    if(lod===2)f.box(w/2,y+H.belvedere,w+.6,H.rail-H.belvedere,.3,.25,stone)
    else{
      f.box(w/2,y+H.rail-.15,w+.6,.15,.35,.35,stone)
      if(!lod)for(let x=-.1;x<=w+.1;x+=.4)f.box(x,y+H.belvedere+.15,.16,H.rail-H.belvedere-.3,.24,.16,stone)
    }
  }
  cap(b,p,y+H.belvedere,roof)
}

export const place:Place={name:'metalurhiv-tower',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  const n=ring.length
  let front=-1,best=Infinity
  for(let i=0;i<n;i++){
    const a=ring[i],c=ring[(i+1)%n],l=Math.hypot(c[0]-a[0],c[1]-a[1])
    const dist=Math.hypot((a[0]+c[0])/2-corner[0],(a[1]+c[1])/2-corner[1])
    if(l>=span[0]&&l<=span[1]&&dist<best){best=dist;front=i}
  }
  for(let i=0;i<n;i++){
    const f=new Face(ring[i],ring[(i+1)%n],b)
    wall(f,y,bottom,y+H.top,0,lod)
    windows(f,y,1.1,H.top,lod,i)
    cornices(f,y+H.top)
  }
  cap(b,ring,y+H.top,roof)
  if(front>=0)tower(b,ring,front,y,bottom,lod,cap)
  return true
}}]]}
