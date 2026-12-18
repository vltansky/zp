import type {Face} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import {hash} from './buildingStyle.ts'

// Krytyi rynok: pink render, a pilastered arcade along every wall and a
// raised middle nave with red roof letters, after the 2011 photo on
// life.zp.ua. Heights are estimated: wings 7 m, nave 3.8 m higher.
const pink=0xe2b5b4,light=0xefcbc8,dark=0x46494d
export function coveredHall(f:Face,ring:Point[],top:number,bottom:number,lod:number,elevation:Elevation){
  const w=f.length,g=elevation(f.x+f.u*w/2,f.z+f.v*w/2)
  const sides=ring.map((p,i)=>Math.hypot(ring[(i+1)%ring.length][0]-p[0],ring[(i+1)%ring.length][1]-p[1]))
  const long=Math.max(...sides),short=Math.min(...sides),end=w<(long+short)/2
  f.box(w/2,bottom,w+.03,g+.55-bottom,.07,.09,0xa28f8a)
  f.box(w/2,top-.55,w+.24,.55,.32,.38,0xd6a3a1)
  const n=Math.max(2,Math.round(w/4.6)),door=end?Math.floor(n/2):-1
  for(let i=0;i<=n;i++)f.box(w*i/n,g+.5,.62,top-.6-g-.5,.2,.24,light)
  if(lod<2)for(let i=0;i<n;i++){
    const x=w*(i+.5)/n,bay=w/n-1.1
    if(i===door){
      f.panel(x,g,bay,3.4,.01,0x2a2c2f)
      f.box(x,g+3.5,bay+2.4,.22,1.9,1.9,0xe8e4dc)
      continue
    }
    // Tall glazing under a stepped arch.
    f.panel(x,g+.9,bay,3.3,.012,dark)
    for(const [k,step] of [.78,.55,.3].entries())f.panel(x,g+4.2+k*.28,bay*step,.3,.012,dark)
    if(!lod)for(let j=1;j<3;j++)f.panel(x,g+.9+j*1.1,bay,.05,.02,0xd8d2cc)
  }
  // The nave rises over the middle 46% of the short ends and runs the full length.
  const set=short*.27
  // Only the street end (south-west, Nezalezhnoi Ukrainy) emits the nave,
  // otherwise two coincident boxes flicker. Winding does not matter.
  const cz=ring.reduce((t,p)=>t+p[1],0)/ring.length,street=f.z+f.v*w/2>cz
  if(end&&street){
    f.box(w/2,top-.2,w*.46,4,0,long,pink,true)
    f.box(w/2,top+3.62,w*.46+.24,.3,.2,.26,0xd6a3a1)
    f.text('КРЫТЫЙ РЫНОК',w/2,top+4.05,1.55,.06,0xc0302a)
  }else if(!end&&lod<2){
    for(let i=0;i<Math.round(w/3.2);i++)f.panel(3.2*(i+.5),top+.9,2.2,1.8,-set+.02,dark)
  }
}

// One-storey market rows: roller shutters, a trade band and a tarpaulin.
const bands=[0x2f7a3a,0x1f58b5,0x8b1e1e,0xe8b81f,0xf2f0ea,0xe66a1f]
const words=['ПРОДУКТЫ','ОВОЩИ ФРУКТЫ','ОДЕЖДА','ОБУВЬ','ХОЗТОВАРЫ','КАНЦТОВАРЫ','МЯСО','ВЗУТТЯ','ТКАНИ','КВІТИ']
const tarps=[0x2459a6,0x3c7a44,0xb59a6a,0x4b6f8f,0x9a3a2e]
export function marketRow(f:Face,id:number,edge:number,top:number,lod:number,elevation:Elevation){
  const w=f.length
  if(w<1.8)return
  const g=elevation(f.x+f.u*w/2,f.z+f.v*w/2),h=(k:number)=>hash(id*31+edge*977+k)
  const band=bands[Math.floor(h(1)*bands.length)]
  f.box(w/2,top-.95,w+.04,.6,.08,.1,band)
  if(lod===2)return
  const n=Math.max(1,Math.round(w/3))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n,bay=w/n-.2,open=h(10+i)<.55
    f.panel(x,g+.05,bay,top-1.05-g-.1,.012,open?0x2b2823:0xb2b5b1)
    if(open&&!lod)for(let j=0;j<3;j++)f.panel(x+(j-1)*bay/3,g+.6+j*.45,bay/3.3,.38,.02,[0x1f2f5a,0x7a1f2a,0xc9c1ae,0x3f7a3a,0xf08a1c][Math.floor(h(20+i*3+j)*5)])
    else if(!open&&!lod)for(let j=1;j<4;j++)f.panel(x,g+j*.55,bay,.03,.016,0x8b8e8a)
  }
  if(w>4){
    const word=words[Math.floor(h(2)*words.length)],ink=band===0xf2f0ea||band===0xe8b81f?0x8b1e1e:0xffffff
    f.text(word,w/2,top-.9,.42,.11,ink)
    if(h(3)<.6)f.box(w/2,top-1.12,w,.05,1,1,tarps[Math.floor(h(4)*tarps.length)])
  }
}
