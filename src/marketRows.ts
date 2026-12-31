import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'
import {hash} from './buildingStyle.ts'

// One-storey market rows: roller shutters, a trade band and a tarpaulin.
const bands=[0x2f7a3a,0x1f58b5,0x8b1e1e,0xe8b81f,0xf2f0ea,0xe66a1f]
const words=['ПРОДУКТИ','ОВОЧІ ФРУКТИ','ОДЯГ','ВЗУТТЯ','ГОСПТОВАРИ','КАНЦТОВАРИ','М’ЯСО','ВЗУТТЯ','ТКАНИНИ','КВІТИ']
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
