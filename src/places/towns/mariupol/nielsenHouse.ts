import {markDoor} from '../../../doorways.ts'
import {Face,type Batches,type Vertex} from '../../../masonry.ts'
import {turned} from '../../../turnedForms.ts'
import type {Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,stroke,type Lod} from './parts/openings.ts'
import {hippedRoof} from './parts/roofs.ts'

// Forms from the written survey at zabytki.in.ua/ru/2813: white silicate brick under metal roofs.
// The map has no address here. The footprint is the one opposite the garden gate, and the
// side on which the tower stands is assumed.
const wall=0xd8d3c6,trim=0xebe6da,tile=0x8b7357,socle=0x8f897e,roof=0x68625e,iron=0x2b2d2f,board=0x7d6950,glass=0x2b3338
const eave=5.1,mainDepth=18.5

/** A solid slab with a curved head over width w, used for pediments and flat-arched openings. */
function arch(f:Face,x:number,y:number,w:number,rise:number,d:number,back:number,c:number,seg:number){
  const at=(k:number,q:number):Vertex=>[x+w/2*Math.cos(Math.PI*k/seg),y+rise*Math.sin(Math.PI*k/seg),q]
  for(let k=0;k<seg;k++){
    f.poly([x,y,d],at(k,d),at(k+1,d),[x,y,d],c)
    if(back===d)continue
    f.poly(at(k+1,back),at(k,back),[x,y,back],[x,y,back],c)
    f.poly(at(k,d),at(k,back),at(k+1,back),at(k+1,d),c)
  }
}

/** Square body with rounded corners; the profile lists the half width and the height. */
function rounded(f:Face,cx:number,cd:number,profile:readonly (readonly [half:number,y:number])[],c:number,lod:Lod){
  const n=[5,3,1][lod],radius=.75
  const at=(half:number,y:number,i:number):Vertex=>{
    const corner=Math.floor(i/(n+1))%4,a=(corner+i%(n+1)/n)*Math.PI/2,r=Math.min(radius,half),k=half-r
    const sx=corner===0||corner===3?1:-1,sd=corner<2?1:-1
    return [cx+sx*k+r*Math.cos(a),y,cd+sd*k+r*Math.sin(a)]
  }
  for(let k=0;k+1<profile.length;k++)for(let i=0;i<4*(n+1);i++){
    const [a,y]=profile[k],[e,t]=profile[k+1]
    f.poly(at(a,y,i+1),at(a,y,i),at(e,t,i),at(e,t,i+1),c)
  }
}

/** Tall window, its panel below, and the broken brow of glazed tile above. */
function window(f:Face,x:number,y:number,w:number,lod:Lod,d=0){
  f.pane(x,y+1.15,w,2.35,d+.05,2)
  if(lod===2)return
  for(const s of [-1,1])f.box(x+s*(w/2+.09),y+1.05,.18,2.5,d+.1,.1,trim)
  f.box(x,y+1,w+.5,.14,d+.2,.2,trim)
  f.panel(x,y+.25,w,.6,d+.05,trim)
  const top=y+3.62,h=w/2+.3
  for(const s of [-1,1]){
    stroke(f,x+s*h,top-.35,x+s*h,top+.12,.16,d+.12,tile)
    stroke(f,x+s*(h+.08),top+.12,x+s*h*.4,top+.12,.16,d+.12,tile)
    stroke(f,x+s*h*.42,top+.1,x,top+.42,.16,d+.12,tile)
  }
  if(lod)return
  f.panel(x,y+1.15,.08,2.35,d+.07,trim)
  f.panel(x,y+2.7,w,.08,d+.07,trim)
  for(const u of bays(x-w/2,x+w/2,7))f.box(u,y+1.15,.025,2.35,d+.16,.025,iron)
  for(const v of [1.5,2.5,3.2])f.box(x,y+v,w,.03,d+.17,.025,iron)
}

/** A modelled female head, reduced to hair, face and a collar. */
function mask(f:Face,x:number,y:number,d:number,lod:Lod){
  if(lod===2)return
  const seg=lod?6:10
  turned(f,[x,d-.05],[[.04,y],[.3,y+.15],[.36,y+.45],[.26,y+.7],[0,y+.8]],seg,trim)
  turned(f,[x,d+.1],[[.05,y+.08],[.2,y+.22],[.22,y+.45],[.1,y+.62],[0,y+.64]],seg,wall)
}

function wreath(f:Face,x:number,y:number,d:number,lod:Lod){
  if(lod)return
  for(let k=0;k<10;k++){
    const a=k*Math.PI/5,e=a+Math.PI/5
    stroke(f,x+.26*Math.cos(a),y+.26*Math.sin(a),x+.26*Math.cos(e),y+.26*Math.sin(e),.11,d+.05,trim)
  }
}

function eaves(f:Face,y:number,lod:Lod,from=0,to=f.length,d=0){
  const m=(from+to)/2,w=to-from
  f.box(m,y+eave-.55,w,.16,d+.14,.14,trim)
  f.box(m,y+eave-.2,w+.1,.3,d+.5,.6,trim)
  if(!lod)dentils(f,from,to,y+eave-.42,.16,d,.3,trim)
}

/** Openwork iron ridge: two rails between short posts. */
function cresting(f:Face,x0:number,x1:number,y:number,d:number,lod:Lod){
  const m=(x0+x1)/2,w=x1-x0
  f.box(m,y+.5,w,.05,d,.05,iron,true)
  f.box(m,y+.08,w,.05,d,.05,iron,true)
  for(const x of bays(x0,x1,Math.max(2,Math.round(w/(lod?1.2:.4)))))f.box(x,y,.04,lod?.55:.72,d,.04,iron,true)
}
function crestRing(f:Face,cx:number,cd:number,w:number,depth:number,y:number,lod:Lod){
  if(lod===2)return
  const at=(s:number,d:number):Point=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
  const a=at(cx-w/2,cd+depth/2),b=at(cx+w/2,cd+depth/2),c=at(cx+w/2,cd-depth/2),e=at(cx-w/2,cd-depth/2)
  for(const [p,q] of [[a,b],[b,c],[c,e],[e,a]]){
    const g=new Face(p,q,f.batches)
    cresting(g,0,g.length,y,.02,lod)
  }
}

/** The two-stage corner tower: flat-arched window below, round-headed one above. */
function tower(f:Face,cx:number,cd:number,y:number,bottom:number,lod:Lod){
  const h=2.35
  rounded(f,cx,cd,[[h+.12,bottom],[h+.12,y+.35],[h,y+.45]],socle,lod)
  rounded(f,cx,cd,[[h,y+.45],[h,y+9.9]],wall,lod)
  for(const [v,out] of [[4.75,.3],[8.55,.4]])
    rounded(f,cx,cd,[[h,y+v],[h+out,y+v+.18],[h+out,y+v+.4],[h-.05,y+v+.48]],trim,lod)
  rounded(f,cx,cd,[[h,y+9.8],[h+.14,y+9.86],[h+.14,y+10],[h-.3,y+10.02]],trim,lod)
  rounded(f,cx,cd,[[h-.05,y+9.95],[.75,y+13],[0,y+13.02]],roof,lod)
  crestRing(f,cx,cd,1.3,1.3,y+13,lod)
  // South, east and the part of the west and north sides that rises over the eaves.
  const centre=(s:number,d:number):Point=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
  const sides:[Point,Point][]=[
    [centre(cx-h,cd+h),centre(cx+h,cd+h)],[centre(cx+h,cd+h),centre(cx+h,cd-h)],
    [centre(cx+h,cd-h),centre(cx-h,cd-h)],[centre(cx-h,cd-h),centre(cx-h,cd+h)]]
  for(const [i,[a,b]] of sides.entries()){
    const g=new Face(a,b,f.batches)
    if(i<2){
      const seg=[10,6,4][lod]
      if(lod<2){
        arch(g,h,y+3.1,2.75,.95,.06,.06,trim,seg)
        g.panel(h,y+1.15,2.75,1.95,.06,trim)
      }
      g.pane(h,y+1.25,2.3,1.85,.09,2)
      arch(g,h,y+3.1,2.3,.72,.09,.09,glass,seg)
      if(!lod){
        for(const u of [-.45,.45])g.panel(h+u,y+1.25,.09,2.45,.11,trim)
        g.panel(h,y+3.06,2.3,.09,.11,trim)
      }
      g.box(h,y+1.05,2.9,.14,.2,.2,trim)
      mask(g,h,y+9,.05,lod)
    }
    // The main roof climbs against the back of the tower, so only its two free sides have glass.
    if(i<2)archedWindow(g,h,y+5.75,1.7,2.1,.05,lod,{frame:trim,band:.2,pane:3})
  }
}

/** Faceted bay on a stepped projection, under the curved pediment. */
function oriel(f:Face,x:number,y:number,bottom:number,lod:Lod){
  const step=.35
  f.box(x,bottom,6.2,y+eave+.3-bottom,step,step+.4,wall,true)
  f.box(x,bottom,6.3,y+.3-bottom,step+.06,step,socle)
  const plan:[number,number][]=[[-2.2,step],[-1.25,step+1.05],[1.25,step+1.05],[2.2,step]]
  const world=([s,d]:[number,number]):Point=>[f.x+(x+s)*f.u-d*f.v,f.z+(x+s)*f.v+d*f.u]
  for(let i=0;i<3;i++){
    const g=new Face(world(plan[i]),world(plan[i+1]),f.batches),l=g.length,m=l/2
    g.panel(m,bottom,l,y+4.5-bottom,0,wall)
    g.panel(m,bottom,l,y+.3-bottom,.03,socle)
    g.box(m,y+4.3,l+.1,.2,.18,.2,trim)
    window(g,m,y,i===1?1.5:.85,lod)
  }
  const a=plan.map(([s,d]):Vertex=>[x+s,y+4.5,d+(d>step?.1:0)]),r:Vertex=[x-1.1,y+4.95,step],q:Vertex=[x+1.1,y+4.95,step]
  f.poly(a[0],a[1],r,r,roof)
  f.poly(a[1],a[2],q,r,roof)
  f.poly(a[2],a[3],q,q,roof)
  eaves(f,y,lod,x-3.1,x+3.1,step)
  const seg=[16,10,6][lod],top=y+eave+.1
  f.box(x,top,6.2,.8,step+.05,.5,wall,true)
  for(const s of [-1,1]){
    f.box(x+s*2.85,top,.6,1.5,step+.12,.64,trim,true)
    f.box(x+s*2.85,top+1.5,.8,.14,step+.22,.84,trim,true)
  }
  arch(f,x,top+.8,5.1,2.05,step+.14,step-.5,trim,seg)
  arch(f,x,top+.8,4.5,1.75,step+.17,step+.17,wall,seg)
  if(lod<2){
    arch(f,x,top+.9,1.5,1,step+.2,step+.2,trim,seg)
    arch(f,x,top+.95,1.2,.8,step+.23,step+.23,glass,seg)
    for(const s of [-1,1])wreath(f,x+s*1.45,top+1.25,step+.17,lod)
  }
}

function streetFront(f:Face,y:number,bottom:number,lod:Lod){
  const l=f.length
  // End projection with a head over its window and a vase on the parapet.
  f.box(1.9,bottom,3.8,y+eave+1.15-bottom,.3,.6,wall,true)
  f.box(1.9,bottom,3.9,y+.3-bottom,.36,.36,socle)
  window(f,1.9,y,1.5,lod,.3)
  mask(f,1.9,y+4.05,.35,lod)
  eaves(f,y,lod,0,3.8,.3)
  f.box(1.9,y+eave+1.1,4,.18,.4,.8,trim,true)
  turned(f,[1.9,0],[[.3,y+6.35],[.14,y+6.55],[.12,y+6.7],[.42,y+7.05],[.36,y+7.3],[.5,y+7.4],[0,y+7.35]],[12,8,5][lod],trim)

  const centre=(3.8+l-4.2)/2
  oriel(f,centre,y,bottom,lod)
  for(const [a,b] of [[3.8,centre-3.1],[centre+3.1,l-4.2]])if(b-a>1.5){
    window(f,(a+b)/2,y,Math.min(1.2,b-a-.9),lod)
    eaves(f,y,lod,a,b)
    for(const k of [-1,0,1])wreath(f,(a+b)/2+k*.55,y+4.32,0,lod)
  }
  tower(f,l-2.05,-1.75,y,bottom,lod)
}

/** East side: the yard entrance between triglyphs, boarded up as the house stood empty. */
function yardFront(f:Face,y:number,bottom:number,ground:number,lod:Lod){
  const m=f.length/2+1.2
  for(const x of [6,8.3,f.length-4.1,f.length-1.7])if(Math.abs(x-m)>2)window(f,x,y,1.15,lod)
  f.box(m,bottom,3.4,y+eave+.7-bottom,.4,.7,wall,true)
  f.box(m,y+eave+.7,3.7,.2,.55,.95,trim,true)
  if(lod<2)for(const u of [-1.2,-.4,.4,1.2])for(const v of lod?[0]:[-.14,0,.14])f.box(m+u+v,y+eave-.1,lod?.4:.09,.65,.47,.07,trim)
  f.panel(m,y,1.9,3.1,.43,trim)
  f.panel(m,y,1.5,2.8,.46,board)
  if(!lod){
    for(const u of [-.5,-.17,.17,.5])f.panel(m+u,y,.03,2.8,.475,0x5d4e3b)
    markDoor(f,'door',m,y)
  }
  const n=Math.max(1,Math.ceil((y-ground)/.17))
  for(let k=0;k<n;k++)f.box(m,bottom,2.4+.3*k,y-k*(y-ground)/n-bottom,.8+k*.32,.8+k*.32,socle)
}

function plain(f:Face,y:number,bottom:number,top:number,n:number,lod:Lod){
  f.panel(f.length/2,bottom,f.length,top-bottom,0,wall)
  f.panel(f.length/2,bottom,f.length,y+.3-bottom,.05,socle)
  f.box(f.length/2,top-.2,f.length+.1,.25,.3,.4,trim)
  for(const x of bays(0,f.length,n)){
    f.pane(x,y+1.05,1.05,1.7,.05,2)
    if(lod<2)f.box(x,y+.92,1.3,.13,.14,.14,trim)
  }
}

const toward=(a:Point,b:Point,d:number):Point=>{
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l]
}
function sides(b:Batches,ring:readonly Point[],draw:(f:Face,i:number)=>void){
  for(const [i,a] of ring.entries())draw(new Face(a,ring[(i+1)%ring.length],b),i)
}

export const place:Place={name:'mariupolNielsenHouse',buildings:[[286662106,{
  shell({building,b,bottom,cap,lod,elevation}){
    const p=building.p
    if(p.length!==4)return false
    const [ne,se,sw,nw]=p,east=toward(se,ne,mainDepth),west=toward(sw,nw,mainDepth)
    const y=Math.max(...[se,sw,east,west].map(([x,z])=>elevation(x,z)))+.55
    const main=[sw,se,east,west],wing=[west,east,ne,nw]

    sides(b,wing,(f,i)=>{if(i)plain(f,y,bottom,y+3.5,i===2?4:3,lod)})
    hippedRoof(b,wing,y+3.5,1.3,4.2,roof,cap)
    hippedRoof(b,main,y+eave,3.5,5.4,roof,cap)
    sides(b,main,(f,i)=>{
      const l=f.length
      f.panel(l/2,bottom,l,y+eave-bottom,0,wall)
      f.panel(l/2,bottom,l,y+.3-bottom,.05,socle)
      if(i)eaves(f,y,lod)
      if(!i){
        streetFront(f,y,bottom,lod)
        crestRing(f,l/2,-mainDepth/2,l-10.8,mainDepth-10.8,y+eave+3.5,lod)
      }
      if(i===1)yardFront(f,y,bottom,elevation(f.x+(l/2+1.2)*f.u,f.z+(l/2+1.2)*f.v),lod)
      if(i===3)for(const x of bays(0,l,5))window(f,x,y,1.15,lod)
    })
    return true
  },
}]]}
