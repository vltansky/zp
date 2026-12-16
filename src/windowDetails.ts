import {sheet,sidePlane} from './cladding.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'

// Small exposed areas of the base coat interrupt the coloured limewash. Keep
// this layer behind glazing and pipework so the repairs stop at the reveals.
export function repair(f:Face,x:number,y:number,w:number,h:number,seed:number,c=0xd7d6cd){
  const layer=f.batches.stucco
  const point=(a:number):Vertex=>{
    const reach=.81+.26*hash(seed*235+Math.floor(a*57))+.11*Math.sin(a*5)
    return [x+Math.cos(a)*w*.5*reach,y+Math.sin(a)*h*.5*reach,.020+seed%7*.00035]
  }
  const middle:Vertex=[x,y,.020+seed%7*.00035]
  for(let i=0;i<26;i++){
    const a=point(i*2*Math.PI/26),b=point((i+1)*2*Math.PI/26)
    for(const t of [middle,a,b,middle]){
      const edge=seed<=7&&h>.38?0xb69b94:c
      f.vertex(layer,t,t===middle?c:edge,t[0]*.45,t[1]*.45,.85+.14*hash(seed*97+Math.floor(t[0]*11+t[1]*21)))
    }
    layer.quad()
  }
}

export function rim(f:Face,x:number,y:number,w:number,h:number,c:number,seed:number){
  const split=seed%3===1
  for(const sign of [-1,1]){
    f.box(x+sign*(w*.5-.034),y+.02,.045,h-.04,.092,.055,c)
    f.box(x,y+(sign<0?.02:h-.061),w,.044,.088,.052,c)
  }
  for(const offset of split?[-.125,.134]:[0]){
    f.box(x+offset*w,y+.036,.044,h-.081,.084,.045,c)
    f.box(x+offset*w+.022,y+.57,.013,.103,.1,.022,0x867d6b)
  }
  if(seed%3!==2)f.box(x,y+h*.713,w,.042,.088,.046,c)
  f.box(x,y-.025,w+.087,.023,.232,.077,0x8a8980)
}

export function slimRail(f:Face,x:number,y:number){
  const edge=.58,d=.319
  f.box(x,y-.053,1.23,.067,d+.02,d+.025,0x9e8171,true)
  f.box(x,y-.049,1.23,.022,d+.024,.031,0x504539,true)
  for(const s of [-1,1]){
    f.box(x+edge*s,y+.797,.031,.038,d,d,0x5c5248,true)
    f.box(x+edge*s,y-.14,.064,.1,d-.06,d-.04,0x554538)
    f.box(x+edge*s,y,.027,.8,d,.023,0x372e27,true)
  }
  for(let i=1;i<10;i++)f.box(x+(i/10-.5)*1.16,y,.014,.82,d,.015,0x443931,true)
  for(const a of [.105,.67,.806])f.box(x,y+a,1.19,.017,d+.018,.025,0x534b45,true)
}

// The oblique 2015 view shows the broad, solid end more clearly than the front.
// Use shallow ribs with a shared perimeter flashing and a shaded soffit.
export function enclosure(f:Face,x:number,y:number,lane=false){
  const w=2.93,finish=0xffffff
  f.box(x,y-.105,w+.024,.11,1.08,1.086,0x927b68,true)
  f.box(x,y-.033,w,.925,1.063,1.073,finish)
  for(const s of [-1,1]){
    const u=x+s*(w/2-.033)
    f.box(u,y,.076,2.53,1.072,1.08,finish,true)
    const side=new Face(...sidePlane(f,u+s*.038,1.072,s),f.batches)
    sheet(side,.536,y,1.072,2.518,.007,0xf7faff,.047,2.11)
    for(const t of [.925,2.457])f.box(u+s*.034,y+t,.039,.044,1.088,1.102,0x635c59,true)
    f.box(u,y-.126,.094,.049,1.091,1.096,0x5e4840,true)
  }
  f.box(x,y+.96,w-.11,1.52,.918,.925,0x393c3a)
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*.7
    // The July 2015 lane photo shows a pale return continuing around
    // the near corner. The extent of the distant glass is uncertain.
    if(lane&&i<3)sheet(f,u,y+.934,.709,1.551,1.034,finish,.059,1.38)
    else f.pane(u,y+.93,.705,1.56,1.033,i===0?3:i+4)
    f.box(u-.335,y+.927,.045,1.56,1.075,.078,finish)
  }
  sheet(f,x,y,w-.04,.901,1.073,finish,.059,1.34)
  f.box(x,y+.898,w,.049,1.103,.119,0x534947)
  f.box(x,y+2.483,w+.12,.073,1.148,1.17,0x6e493e,true)
  f.box(x,y+2.535,w+.14,.027,1.154,1.18,0x9b6b57,true)
  for(let i=1;i<5;i++){
    const d=i*.211,l=x-w/2+.06,r=x+w/2-.06,b=y-.11
    f.poly([l,b,d],[r,b,d],[r,b,d+.012],[l,b,d+.012],0x67584d)
  }
}
export function ladderDetail(f:Face,x:number,y:number){
  for(let i=0;i<2;i++){
    const u=x-1.06+2.22*i,h=y+11.4+i*.28
    f.box(u,h-.26,.042,1.38,-.22,.047,0x4e4541,true)
    for(let j=0;j<6;j++)f.box(u,h+.61+j*.09,1.01-.073*j,.016,-.2,.021,0x5f5350,true)
  }
  for(let i=0;i<22;i++){
    const t=i/22,ng=(i+1)/22
    const drop=(a:number)=>y+9.09+.37*a-.88*4*a*(1-a)
    strip(f,x+4.88*t,drop(t),x+4.88*ng,drop(ng),.31,.024,0x342f29)
  }
}
