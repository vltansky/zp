import type {Group} from 'three'
import type {Face,Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import {clockHands,type ClockAnchor} from './clockHands.ts'
import {ring,type Lod} from './poliakStone.ts'

const light=0xe1c9a7,warm=0xc29d7d,ochre=0x9b7356,stone=0xc7aa89,dark=0x534235,roof=0x704337

function finial(f:Face,x:number,y:number,h:number,lod:Lod){
  f.box(x,y,.411*h,.246*h,.432,.474,warm,true)
  f.box(x,y+.23*h,.538*h,.117*h,.492,.593,light,true)
  const segments=lod?6:10
  const p=(i:number,r:number,t:number):Vertex=>[x+r*h*Math.sin(i*2*Math.PI/segments),y+t*h,.199+r*h*Math.cos(i*2*Math.PI/segments)]
  for(let i=0;i<segments;i++)for(const [r,v,d,t,c] of [[.132,.337,.196,.424,ochre],[.196,.424,.189,.524,stone],[.189,.524,.043,.698,warm]])
    f.poly(p(i,r,v),p(i+1,r,v),p(i+1,d,t),p(i,d,t),c)
}

export function clockCrest(group:Group,f:Face,x:number,t:number,lod:Lod){
  f.box(x,t,12.833,.657,.423,.902,stone,true)
  f.box(x,t+.602,12.945,.137,.536,1.072,ochre,true)
  f.box(x,t+.728,13.025,.093,.598,1.195,dark,true)
  f.box(x,t+.786,5.89,.234,.433,2.63,ochre,true)
  f.box(x,t+1.008,3.185,.207,.568,2.78,warm,true)
  f.box(x,t+1.196,2.739,1.961,.449,2.368,stone,true)
  for(const s of [-1,1]){
    strip(f,x,t+3.735,x+s*1.731,t+3.081,.619,.161,roof)
    strip(f,x,t+3.619,x+s*1.71,t+2.957,.615,.093,light)
    f.box(x+s*1.208,t+1.192,.174,1.92,.533,.464,light)
    strip(f,x+s*1.36,t+1.224,x+s*2.891,t+.844,.511,.244,warm)
    const e=x+s*1.735
    const a:Vertex=[e,t+3.107,.586],b:Vertex=[x,t+3.792,.586]
    const c:Vertex=[x,t+3.792,-2.208],d:Vertex=[e,t+3.107,-2.208]
    if(s===-1)f.poly(a,b,c,d,roof)
    else f.poly(b,a,d,c,roof)
    for(const u of [3.08,6.145,9.057,12.17]){
      const level=u>7?t-.196:t+.811
      finial(f,x+s*u,level,u>7?.869:1.294,lod)
    }
    if(lod===2)continue
    f.box(x+s*10.643,t+.256,8.403,.049,.138,.08,dark,true)
    for(let i=0;i<30;i++)f.panel(x+s*(6.658+i*.275),t-.277,.034,.538,.122,dark)
    for(const u of [3.081,6.15])f.box(x+s*u,t,.417,.643,.462,.671,warm)
  }
  f.poly([x-1.66,t+3.012,.46],[x+1.66,t+3.012,.46],[x,t+3.702,.46],[x,t+3.702,.46],warm)
  f.box(x,t+1.185,2.936,.122,.626,.751,ochre,true)
  // The round opening in the 2025 view has a dark metal grille. A fan
  // behind the grille keeps its centre opaque at all viewing distances.
  const y=t+2.197
  const p=(i:number):Vertex=>[x+.717*Math.sin(i*Math.PI/12),y+.717*Math.cos(i*Math.PI/12),.562]
  for(let i=0;i<24;i++)f.poly(p(i+1),p(i),[x,y,.562],[x,y,.562],0x312820)
  ring(f,x,y,.756,.59,.165,warm,Math.PI*2,24)
  ring(f,x,y,.705,.605,.061,dark,Math.PI*2,24)
  if(lod<2)ring(f,x,y,.436,.577,.038,ochre)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,u=Math.cos(a),v=Math.sin(a)
    strip(f,x+.506*u,y+.506*v,x+.656*u,y+.656*v,.606,i%3?.044:.079,light)
    if(!lod)ring(f,x+.345*u,y+.345*v,.091,.584,.026,ochre,Math.PI*2,7)
  }
  // Packed worker geometry assumes world-space vertices. Transfer the dial
  // transform instead, preserving its local pivot for the hand shader.
  const anchor:ClockAnchor=[f.x+f.u*x-f.v*.681,y,f.z+f.v*x+f.u*.681,-Math.atan2(f.v,f.u)]
  clockHands(group,anchor)
  ring(f,x,y,.043,.726,.087,light)
}
