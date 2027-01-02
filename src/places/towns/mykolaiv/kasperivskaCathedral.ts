import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {domeCross,halfDisc,prism,tangent} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched,giant,pediment} from './parts/classical.ts'
import {cupola,kokoshniks,onion,turret} from './parts/cupolas.ts'
import {hipped} from './parts/roofs.ts'
import {bays,belt,edge,parallel,plot,walls} from './parts/walls.ts'

const brick=0xc2b59a,trim=0xece5d4,ochre=0xcdb679,black=0x2f2a28,gold=0xd8a830
const dome=0x3d2c25,sheet=0x5a5450,base=0xa79c86,glass=0x6b767e
// The nave runs along the wall frame: west is +x, its axis lies at this offset.
const axis=-4.1,eave=9.6,square=17.6,eighth=Math.PI/8

function courses(g:Face,low:number,high:number){
  for(let h=low;h<high;h+=.9)g.panel(g.length/2,h,g.length,.05,.012,0xb3a27b)
}

function belfry(f:Face,y:number,lod:number){
  const c=[-5.2,axis] as const,low=y+square
  prism(f,c,[[4.3,low],[4.3,low+1.1],[3.5,low+1.2]],8,eighth,trim)
  // Eight open arches between white piers, dark inside.
  prism(f,c,[[2.5,low+1],[2.5,low+5.6]],8,eighth,0x4b453e)
  const r=3.4
  prism(f,c,[[r,low+4.3],[r+.35,low+4.6],[r+.35,low+5.1],[r-.1,low+5.3],[r-.5,low+5.9],[0,low+6]],8,eighth,trim)
  for(let i=0;i<8;i++){
    const t=tangent(f,c,r*Math.cos(eighth),i*Math.PI/4),w=2*r*Math.sin(eighth)
    for(const s of [-1,1])t.box(s*(w/2-.22),low+1,.5,3.5,.05,.55,trim,true)
    halfDisc(t,0,low+3.3,w/2-.15,.04,trim,[8,5,3][lod],w/2-.55)
    halfDisc(t,0,low+5,w*.4,.12,trim,[8,5,3][lod])
    if(!lod)t.box(0,low+1,w,.75,.02,.2,trim,true)
  }
  const tent=low+5.7
  prism(f,c,[[3.05,tent],[2.75,tent+.8],[2.45,tent+4.6],[2.1,tent+5]],8,eighth,black)
  prism(f,c,[[2.25,tent+4.8],[.55,tent+12.6],[.75,tent+13],[.75,tent+13.3],[.4,tent+13.5]],8,eighth,black)
  if(lod<2)for(let i=0;i<8;i++)for(const [ry,rr,w,h] of i%2?[[5.4,2.05,.8,1.3]]:[[1.1,2.72,1,2.1],[7.7,1.55,.6,1]]){
    const t=tangent(f,c,rr*Math.cos(eighth),i*Math.PI/4)
    t.box(0,tent+ry,w,h,.28,.7,0x3a3432)
    t.panel(0,tent+ry+.2,w*.5,h*.7,.3,0x171513)
    t.poly([-w*.75,tent+ry+h,.38],[w*.75,tent+ry+h,.38],[0,tent+ry+h*1.75,-.1],[0,tent+ry+h*1.75,-.1],black)
  }
  onion(f,c,tent+13.4,1,lod,gold,gold)
  domeCross(f,c,tent+15.2,tent+18,8,gold)
}

function porch(f:Face,y:number,bottom:number,lod:number){
  const c=axis,floor=y+.5
  const ring=plot(f,-.1,5.9,c-4,c+4),faces=walls(f.batches,ring,bottom,floor,base)
  const front=faces.find(g=>-g.v*f.u+g.u*f.v>.9)!
  const w=front.length,n=[10,6,4][lod]
  for(const k of [0,1,2])front.box(w/2,bottom,w+.6-k*.2,floor-.16*k-bottom,.9-k*.3,.9-k*.3,0xb5aa98)
  for(const g of faces){
    const outer=g===front,step=outer?w/3:g.length/2
    if(!outer&&Math.abs(-g.v*f.u+g.u*f.v)>.9)continue
    const count=outer?3:2
    for(let i=0;i<=count;i++)giant(g,Math.min(g.length-.35,Math.max(.35,i*step)),-.35,floor,floor+2.5,.28,lod,trim,.5)
    for(let i=0;i<count;i++){
      const x=step*(i+.5)
      halfDisc(g,x,floor+2.5,step/2,.02,trim,n,step/2-.4)
    }
    g.box(g.length/2,floor+2.5+step/2-.1,g.length,1,.05,.6,trim)
    g.box(g.length/2,floor+3.3+step/2,g.length+.5,.25,.3,.9,trim)
  }
  const top=floor+3.55+w/6
  pediment(front,w/2,top,w+.6,3.1,.5,6.2,black,trim,black)
  const door=tower(f)
  door.panel(door.length/2,floor,2,3,.1,0x5b3a28)
  halfDisc(door,door.length/2,floor+3,1,.1,0x5b3a28,n)
  if(!lod)markDoor(door,'door',door.length/2,floor)
}

/** West wall of the bell tower as a frame of its own. */
function tower(f:Face){
  const ring=plot(f,-10.2,-.05,axis-4.9,axis+4.9)
  return [0,1,2,3].map(i=>edge(ring,i,f.batches)).find(g=>-g.v*f.u+g.u*f.v>.9)!
}

export const place:Place={name:'mykolaivKasperivskaCathedral',buildings:[[252175254,{
  shell({building,b,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==21)return false
    const f=edge(p,3,b),ring=[p[0],p[1],...p.slice(4)],top=y+eave,n=[10,6,4][lod]
    const faces=walls(b,ring,bottom,top,brick)
    cap(b,ring,top,sheet)
    belt(faces,bottom,y+1.1-bottom,.15,base)
    belt(faces,top-1.9,1.2,.06,ochre)
    belt(faces,top-.6,.6,.45,trim)
    for(const g of faces){
      if(g.length<1)continue
      if(!lod)courses(g,y+1.6,top-2)
      if(lod<2)bays(0,g.length,Math.max(1,Math.round(g.length/.9)),x=>halfDisc(g,x,top-1.25,.34,.1,trim,4,.2))
      if(g.length<2.2)continue
      const long=g.length>25
      bays(long?10.5:.2,g.length-(long?.6:.2),long?6:Math.max(1,Math.round(g.length/4.2)),(x,i,s)=>{
        arched(g,x,y+2.6,Math.min(1.5,g.length*.4),4,lod,trim,4,glass)
        if(long&&i)g.box(x-s/2,y+1,.7,eave-2.9,.28,.28,brick)
        if(long)kokoshniks(g,x-s*.3,x+s*.3,top,1,.35,lod,brick,trim)
      })
    }
    hipped(f,-33.6,-9,axis-11.3,axis+11.2,top,1.6,lod,sheet)
    // Raised crossing under five dark onions.
    const cross=plot(f,-28.5,-13.5,axis-7,axis+7),hall=y+12.8
    const sides=walls(b,cross,top-.2,hall,brick)
    cap(b,cross,hall,sheet)
    belt(sides,hall-.5,.5,.3,trim)
    for(const g of sides)kokoshniks(g,.6,g.length-.6,hall,5,.1,lod,brick,trim)
    const mid=[-21,axis] as const
    prism(f,mid,[[4.4,hall],[3.6,hall+1.8]],8,eighth,sheet)
    cupola(f,mid,hall+1.5,5.4,2.9,lod,brick,trim,dome,gold,gold)
    for(const a of [-1,1])for(const s of [-1,1]){
      const at=[mid[0]+a*9.3,axis+s*8.1] as const
      prism(f,at,[[2.1,top],[2.1,top+1.6],[1.4,top+2.4]],8,eighth,trim)
      cupola(f,at,top+2.2,3,1.35,lod,brick,trim,dome,gold)
    }
    // Bell tower: square brick stage, white octagon, black two-tier tent.
    const plan=plot(f,-10.2,-.05,axis-4.9,axis+4.9),shaft=y+square
    const stage=walls(b,plan,y,shaft,brick)
    cap(b,plan,shaft,sheet)
    belt(stage,top-.6,.5,.25,trim)
    belt(stage,shaft-2.3,.35,.15,ochre)
    belt(stage,shaft-.6,.6,.45,trim)
    for(const g of stage){
      const w=g.length
      if(!lod)courses(g,top,shaft-2.4)
      halfDisc(g,w/2,y+13.3,1.9,.05,trim,n,1.5)
      arched(g,w/2,y+10.5,1.9,3.9,lod,trim,4,glass)
      for(const s of [-1,1])g.box(w/2+s*(w/2-.45),y,.9,shaft-.6-y,.25,.25,brick)
      if(lod<2)bays(.9,w-.9,11,x=>g.box(x,shaft-1.5,.35,.9,.14,.14,trim))
      kokoshniks(g,.9,w-.9,shaft,3,.1,lod,brick,trim)
    }
    belfry(f,y,lod)
    for(const s of [-1,1])for(const x of [-9.4,-.9])turret(f,[x,axis+s*4.1],shaft,.62,2.3,1.6,lod,trim,trim,black,gold)
    for(const s of [-1,1]){
      const at=[-3.2,axis+s*7.9] as const
      prism(f,at,[[2.6,top],[2.6,top+1.2],[1.3,top+3]],8,eighth,trim)
      const g=parallel(f,s>0?axis+s*7.9+2.45:0)
      if(s>0)kokoshniks(g,-5.3,-1.1,top+.7,2,.05,lod,brick,trim)
      turret(f,at,top+2.8,.95,3.4,3.1,lod,trim,trim,black,gold)
    }
    porch(f,y,bottom,lod)
    return true
  }
}],[252175352,{
  // The church shop on the corner: one low octagonal room. Its looks are not documented, so it stays plain.
  shell({building,b,y,bottom,lod}){
    const faces=walls(b,building.p,bottom,y+3.1,trim),f=faces[0]
    belt(faces,y+2.8,.4,.3,brick)
    const centre=[f.length/2,-f.length*(.5+Math.SQRT1_2)] as const
    prism(f,centre,[[f.length*1.55,y+3.15],[.15,y+4.8]],8,eighth,black)
    if(lod<2)for(const [i,g] of faces.entries())g.pane(g.length/2,y+(i?1:.1),1.1,i?1.4:2.2,.04,i?4:12,glass)
    return true
  }
}]]}
