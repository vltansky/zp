import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face,type Vertex} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {domeProfile,prism,turned} from '../../../turnedForms.ts'
import {arch,archivolt,bays} from './parts/massing.ts'

// Hotel «Україна» from a street photo of December 2021 and a courtyard photo of
// 2022. The majolica bay stands at the left end of its front there.
const cream=0xefe8d6,white=0xf8f5ec,terra=0xa0603f,roof=0x6a382c,timber=0x4a3026,stone=0x85786f,dark=0x30363a
const turquoise=0x2f9a9a,yellow=0xe2b23a,tile=0xcfd3b4,cobalt=0x2c4a86,rose=0xc77a68,leaf=0x4f7f45

type Lod=0|1|2

/** A fan over the points of a flat shape. */
function shape(g:Face,p:readonly Vertex[],col:number){
  for(let i=1;i+1<p.length;i++)g.poly(p[0],p[i],p[i+1],p[0],col)
}

/** A window with a cut-corner head, as on the third floor. */
function shouldered(g:Face,x:number,y:number,w:number,h:number,lod:Lod,seed:number){
  const ring=(e:number,d:number):Vertex[]=>{
    const a=w/2+e,t=y+h+e
    return [[x-a,y-e*.5,d],[x+a,y-e*.5,d],[x+a,t-h*.28,d],[x+a*.5,t,d],[x-a*.5,t,d],[x-a,t-h*.28,d]]
  }
  shape(g,ring(.22,.05),white);shape(g,ring(0,.08),dark)
  if(lod<2)g.pane(x,y+.04,w-.08,h*.7,.1,(seed*5+2)%12)
}
function rounded(g:Face,x:number,y:number,w:number,h:number,lod:Lod,seed:number){
  arch(g,x,y-.12,w+.4,h+.34,.05,white,lod===2?4:8)
  arch(g,x,y,w,h,.08,dark,lod===2?4:8)
  if(lod<2)g.pane(x,y+.04,w-.08,h-w/2,.1,(seed*7+1)%12)
}

/** Ground arch in a white archivolt with gilt studs. */
function portal(g:Face,x:number,y:number,lod:Lod,door:boolean){
  arch(g,x,y+(door?0:.9),2.5,door?4.5:3.6,.06,door?0x4f3020:0x22282b,lod===2?5:12)
  if(lod===2)return
  archivolt(g,x,y+3.25,1.28,1.72,.16,.16,white,12)
  for(const s of [-1,1])g.box(x+s*1.5,y+2.9,.46,.35,.2,.2,white)
  if(!door)g.pane(x,y+.95,2.2,2.2,.09,9)
  if(lod===0){
    for(let k=0;k<9;k++){
      const a=Math.PI*(k+.5)/9
      g.panel(x+1.5*Math.cos(a),y+3.2+1.5*Math.sin(a),.11,.11,.18,terra)
    }
    if(door)markDoor(g,'door',x,y,{name:'Готель «Україна»'})
  }
}

/** The ceramic bay: vases between three windows, peacock band and star panels above. */
function majolica(g:Face,x:number,y:number,lod:Lod){
  g.panel(x,y+5.7,11.6,3.3,.04,tile)
  g.panel(x,y+9.05,11.9,2,.05,terra);g.panel(x,y+9.5,11.3,1.3,.07,yellow);g.panel(x,y+9.62,11.1,1.06,.09,cream)
  for(const s of [-1,1]){
    g.panel(x+s*4.45,y+9.62,2.2,1.06,.11,turquoise)
    for(const t of [-.55,.55]){
      const c:Vertex=[x+s*4.45+t,y+10.15,.13],q=(a:number,r:number):Vertex=>[c[0]+r*Math.cos(a),c[1]+r*Math.sin(a),.13]
      for(let k=0;k<(lod===0?8:4);k++){
        const a=2*Math.PI*k/(lod===0?8:4)
        g.poly(c,q(a-.25,.2),q(a,.45),q(a+.25,.2),yellow)
      }
    }
  }
  g.panel(x,y+8.72,11.6,.34,.07,0x6f7f4c)
  for(const s of [-1,0,1]){
    g.panel(x+s*3.3,y+5.85,2,2.75,.07,white)
    if(lod<2)for(const t of [-.47,.47])g.pane(x+s*3.3+t,y+5.95,.88,2.5,.1,(s*3+t*4+9|0)%12)
  }
  if(lod===2)return
  for(const s of [-4.95,-1.65,1.65,4.95]){
    g.panel(x+s,y+5.75,1,.3,.07,yellow)
    g.panel(x+s,y+6.1,.34,.62,.08,cobalt);g.panel(x+s,y+6.7,.1,1.3,.08,leaf)
    for(const [i,[a,v]] of ([[0,7.75],[-.34,7.15],[.34,7.15],[-.3,7.6],[.3,7.6],[0,8.25]] as const).entries())
      g.panel(x+s+a,y+v,i?.24:.38,i?.24:.38,.1,i?(i%2?rose:cobalt):yellow)
  }
}

/** Dark bracketed eaves under the roof edge. */
function eaves(g:Face,y:number,lod:Lod){
  g.box(g.length/2,y-.15,g.length+1,.3,1,1,timber,true)
  g.box(g.length/2,y+.15,g.length+1.3,.22,1.15,1.15,roof,true)
  g.box(g.length/2,y-.75,g.length,.28,.12,.12,white)
  if(lod===0)for(let x=.4;x<g.length;x+=.85)g.box(x,y-.5,.16,.38,.8,.8,timber)
}

/** A curved gable with a terracotta coping, `w` wide, standing on the eaves. */
function crest(g:Face,x:number,y:number,w:number,lod:Lod){
  const half:Point[]=[[1,0],[1,.9],[.86,1.5],[.66,1.7],[.6,2.5],[.5,3.3],[.3,3.9],[0,4.2]]
  const line=[...half,...half.slice(0,-1).reverse().map(([a,v]):Point=>[-a,v])].map(([a,v]):Point=>[x+a*w/2,y+v])
  const t=.55
  for(let i=0;i+1<line.length;i++){
    const [a,c]=[line[i],line[i+1]],m=(u:number,v:number,d:number):Vertex=>[u,v,d]
    g.poly(m(x,y,.15),m(a[0],a[1],.15),m(c[0],c[1],.15),m(x,y,.15),cream)
    g.poly(m(a[0],a[1],.15-t),m(x,y,.15-t),m(c[0],c[1],.15-t),m(a[0],a[1],.15-t),cream,.9)
    const e=(q:Point):Point=>[q[0]+Math.sign(q[0]-x)*.16,q[1]+.2],[a1,c1]=[e(a),e(c)]
    g.poly(m(a[0],a[1],.27),m(a1[0],a1[1],.27),m(c1[0],c1[1],.27),m(c[0],c[1],.27),terra)
    g.poly(m(c[0],c[1],-t),m(c1[0],c1[1],-t),m(a1[0],a1[1],-t),m(a[0],a[1],-t),terra)
    g.poly(m(a1[0],a1[1],.27),m(a1[0],a1[1],-t),m(c1[0],c1[1],-t),m(c1[0],c1[1],.27),terra,.85)
  }
  if(lod<2){
    arch(g,x,y+.9,.9,1.8,.18,dark,6);archivolt(g,x,y+2.25,.5,.72,.24,.1,terra,8)
    for(const s of [-1,1])g.panel(x+s*w*.27,y+.7,.7,.7,.18,turquoise)
  }
}

/** One street front, with the ceramic bay at its left end if it has one. */
function street(g:Face,y:number,lod:Lod,ceramic:boolean,crests:readonly number[]){
  const from=ceramic?13.4:.5,n=Math.max(1,Math.round((g.length-from-.5)/3.5))
  for(const [i,x] of bays(from,g.length-.5,n).entries()){
    portal(g,x,y,lod,!ceramic&&n>4&&i===n>>1)
    rounded(g,x,y+5.9,1.5,2.7,lod,i)
    shouldered(g,x,y+10,1.45,2.6,lod,i)
    for(const s of [-.72,.72])rounded(g,x+s,y+14.1,.95,1.9,lod,i+s*3+4)
  }
  if(ceramic){
    for(const s of [-1,0,1])portal(g,7+s*3.7,y,lod,s===0)
    majolica(g,7,y,lod)
    for(const s of [-1,0,1])shouldered(g,7+s*3.5,y+11.6,1.35,2.1,lod,s+2)
    for(const s of [-1.5,-.5,.5,1.5])rounded(g,7+s*2.5,y+14.7,.95,1.5,lod,s*2+5)
  }
  g.box(g.length/2,y+5,g.length,.3,.22,.22,white)
  eaves(g,y+17.4,lod)
  for(const x of crests)crest(g,x,y+17.5,7.4,lod)
}

/** The plain courtyard walls, with a timber loggia in the long one. */
function court(g:Face,y:number,lod:Lod,loggia:boolean){
  const mid=g.length*.56,clear=(x:number)=>!loggia||Math.abs(x-mid)>4
  for(const [i,x] of bays(1,g.length-1,Math.round(g.length/3.7)).entries())if(clear(x)){
    shouldered(g,x,y+5.9,1.2,2.2,lod,i);shouldered(g,x,y+10,1.15,2.1,lod,i+2);rounded(g,x,y+14,1.05,1.8,lod,i+4)
  }
  if(loggia){
    g.box(mid,y+5,6.2,12.3,.35,.35,timber,true)
    for(const v of [5.9,10,14])for(const x of bays(mid-2.9,mid+2.9,4))g.pane(x,y+v,1.15,2.1,.4,(v+x|0)%12)
  }
  eaves(g,y+17.4,lod)
}

export const place:Place={name:'dnipro-hotel-ukraina',buildings:[[1217180,{replace({b,building:{p},elevation,lod,cap}){
  const y=Math.max(...p.map(q=>elevation(...q))),low=Math.min(...p.map(q=>elevation(...q)))-1,top=y+17.5
  const faces=p.map((q,i)=>new Face(p[(i+1)%p.length],q,b))
  for(const g of faces){
    g.panel(g.length/2,low,g.length,top-low,0,cream)
    g.box(g.length/2,low,g.length+.2,y+.7-low,.12,.12,stone)
  }
  const [,rear,side,avenue,cornerA,cornerB,square]=faces
  street(avenue,y,lod,false,[11,33])
  street(cornerA,y,lod,false,[]);street(cornerB,y,lod,false,[])
  // The corner side is mapped with one tiny bend: the front is its long part.
  street(square,y,lod,true,[7])
  court(rear,y,lod,true);court(side,y,lod,false)
  const cx=p.reduce((a,q)=>a+q[0],0)/p.length,cz=p.reduce((a,q)=>a+q[1],0)/p.length
  const inner=p.map(([x,z]):Point=>[cx+(x-cx)*.78,cz+(z-cz)*.78])
  const f=new Face([0,0],[1,0],b)
  for(const [i,q] of p.entries()){
    const j=(i+1)%p.length
    f.poly([p[j][0],top+.2,p[j][1]],[q[0],top+.2,q[1]],[inner[i][0],top+2.3,inner[i][1]],[inner[j][0],top+2.3,inner[j][1]],roof)
  }
  cap(b,inner,top+2.3,roof)
  // Corner turret over the chamfer.
  const axis=inward(avenue,avenue.length,0),c:Point=[(p[5][0]*2+cx*.25)/2.25,(p[5][1]*2+cz*.25)/2.25]
  const t=new Face(c,axis,b),o:Point=[0,0]
  prism(t,o,[[3.7,top-.5],[3.7,top+4]],8,0,cream)
  turned(t,o,[[3.8,top+3.6],[4.4,top+3.8],[4.4,top+4.1],[3.6,top+4.3]],lod===2?8:24,terra)
  turned(t,o,domeProfile(3.9,top+4.2,3,lod===2?3:7,.4),lod===2?8:16,roof)
  turned(t,o,[[.35,top+7.1],[.3,top+7.8],[.06,top+9.4],[0,top+9.5]],8,terra)
  for(let k=0;k<8;k++){
    const a=Math.PI*(k+.5)/4,r=3.7*Math.cos(Math.PI/8),n:Point=[Math.cos(a),Math.sin(a)]
    const g=new Face(inward(t,r*n[0]+n[1],r*n[1]-n[0]),inward(t,r*n[0]-n[1],r*n[1]+n[0]),b)
    rounded(g,g.length/2,top+1,1.1,2.2,lod,k)
  }
  return true
}}]]}
