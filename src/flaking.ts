import {hash} from './buildingStyle.ts'
import type {Elevation} from './types.ts'
import type {Face} from './masonry.ts'

// Sample both sides of each fracture from the same seed so adjoining
// strips share their endpoints. Keep UVs continuous through the break.
export function flake(f:Face,x:number,y:number,w:number,h:number,d:number,seed:number,tint:number,ceiling=Infinity){
  const n=Math.ceil(w*34)+3,buf=f.batches.paint
  function edge(i:number,side:number){
    const t=i/n,dx=x+(t-.5)*w
    const r=Math.sin(Math.PI*t)**.4
    const noise=(j:number)=>hash(seed+j*7+side)
    const jitter=.45*noise(i)+.27*noise(i-1)+.28*noise(i+1)
    const dy=Math.min(ceiling,y+h*(.13*Math.sin(seed+t*5)+side*r*(.28+.246*jitter+.058*Math.sin(t*19)+.021*Math.cos(t*38))))
    f.vertex(buf,[dx,dy,d],tint,dx/1.23,dy/1.23,side===1?.98:.72)
  }
  for(let i=0;i<n;i++){
    edge(i,-1);edge(i+1,-1);edge(i+1,1);edge(i,1)
    buf.quad()
  }
}

export function chippedRender(f:Face,x:number,y:number){
  const seed=Math.round(x*45)
  for(let i=0;i<8;i++){
    const s=seed+i*17
    const u=x+(hash(s)-.5)*1.73,v=y+hash(s+1)**2*.32
    const size=.027+hash(s+2)**2*.116
    flake(f,u,v,size,size*.71,.033+i*.0006,s,i%3?0xab8370:0xc39b82)
  }
}

// Domik.ua, Patriotychna 34-А. The photograph shows the red finish
// coming away on both returns. The direction of the corner is inferred.
export function wornCorner(f:Face,belt:number,side:boolean,grade:Elevation,number?:string){
  const x=side?f.length-1.18:1.18
  flake(f,x,belt-.72,2.33,1.49,.018,side?128:17,0xc6b89f,belt-.052)
  flake(f,side?x+.45:x-.41,belt-.61,1.38,1.19,.022,93,0xbcb4a4,belt-.061)
  flake(f,side?x-.62:x+2.24,belt-.58,1.12,.98,.019,63,0xc9b9a4,belt-.062)
  for(let i=0;i<22;i++){
    const u=x+(hash(i+45)-.5)*2.09,v=belt-.24-1.19*hash(i+604)
    flake(f,u,v,.077+hash(i+218)*.25,.05+hash(i+322)*.31,.024+i*.00016,i+88,i%3?0xa89c88:0x955950,belt-.051)
  }
  f.patina(x,belt-1.46,2.35,1.46,.031,2)
  f.box(f.length/2,belt-.027,f.length,.079,.139,.153,0x837768)
  if(!side)return
  if(number)f.text(number,f.length-.65,belt-.381,.29,.043,0xe4dfd1)
  // A blind service door occupies the bay beside the number in the
  // photo. Fit the frame between the local pavement and the cornice.
  const u=f.length-3.26
  const y=grade(f.x+u*f.u-.12*f.v,f.z+u*f.v+.12*f.u)+.05
  const h=belt-y-.162
  if(h<1.21||h>2.45)return
  f.panel(u,y,1.91,h,.036,0x342a24)
  for(const sign of [-1,1]){
    const a=u+sign*.444
    f.panel(a,y+.043,.876,h-.128,.042,0x73493e,f.batches.steel,1.3,.62)
    f.box(u+sign*.93,y,.063,h,.099,.114,0x856e60)
    f.patina(a,y+.054,.86,h-.166,.055,1)
  }
  f.box(u,y+h,2.04,.086,.218,.237,0x927f6d)
  f.box(u-.085,y+h*.51,.088,.041,.126,.084,0x342a24)
  f.box(u,y-.065,1.99,.096,.36,.397,0x87796a)
}
