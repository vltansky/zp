import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {band,bays,edges,gable,mass,wall,type Span} from './parts/massing.ts'

// The history museum from a street photo of its portico, and the hall mapped as one
// building with it. No photo of the hall was at hand, so it stays a plain stone volume.
const yellow=0xe0b95c,groove=0xb8924a,white=0xf4f1e8,roof=0x6f6a63,wood=0x4a2f22,bronze=0x5a5446,stone=0xcfcac0,joint=0xb3aea4,plaque=0x2b2b2b,gilt=0x8a6a34

type Lod=0|1|2

/** A yellow part with a panelled plinth, grooved walls and a white entablature. */
function pavilion(f:Face,span:Span,front:number,back:number,y:number,lod:Lod){
  const walls=mass(f,span,front,back,y-2.5,y+12,yellow,roof)
  band(f,span,front,back,y+2.1,.45,.2,white)
  band(f,span,front,back,y+9.4,.45,.18,white)
  band(f,span,front,back,y+11.1,.9,.6,white)
  if(lod===0)for(const g of walls){
    for(let v=2.9;v<9.2;v+=.62)g.panel(g.length/2,y+v,g.length,.06,.02,groove)
    const n=Math.round(g.length/1.5)
    if(g.length>2)for(const x of bays(.2,g.length-.2,n))g.box(x,y+.5,(g.length-.4)/n-.25,1.2,.1,.1,yellow)
  }
  return walls
}

/** A tall wooden window between white pilasters. */
function tall(g:Face,x:number,y:number,lod:Lod,order=true){
  g.panel(x,y+2.9,2,5.4,.06,wood)
  if(lod===2)g.panel(x,y+3,1.8,5.2,.08,0x3f4a4e)
  else{
    for(const s of [-.47,.47]){g.pane(x+s,y+3,.84,3.5,.1,3);g.pane(x+s,y+6.65,.84,1.5,.1,3)}
    g.box(x,y+2.6,2.6,.3,.3,.3,white)
  }
  if(order)for(const s of [-1.55,1.55]){
    g.box(x+s,y+2.5,.75,6.3,.22,.22,white)
    if(lod<2)g.box(x+s,y+8.7,1,.75,.34,.34,white)
  }
}

export const place:Place={name:'dnipro-museum',buildings:[[3475229,{replace({b,building:{p},elevation,lod,cap}){
  const f=new Face(p[2],p[1],b),w=f.length,c=w/2,back=-27.7
  const y=Math.max(elevation(...p[1]),elevation(...p[2]),elevation(...p[0]),elevation(...p[11]))+.6
  const inner=5.7,outer=12.2
  const main=pavilion(f,[0,w],-4.2,back,y,lod)
  for(const g of [main[1],main[3]])for(const x of bays(.5,g.length-.5,5))tall(g,x,y,lod)
  for(const s of [-1,1]){
    const span:Span=s<0?[c-outer,c-inner]:[c+inner,c+outer],m=(span[0]+span[1])/2
    const [g]=pavilion(f,span,0,-4.3,y,lod)
    tall(g,g.length/2,y,lod)
    gable(f,span,.35,-3.5,y+12,1.9,white,roof,.3)
    f.poly([span[0]+1.2,y+12.3,.38],[span[1]-1.2,y+12.3,.38],[m,y+13.5,.38],[m,y+13.5,.38],yellow)
    // Carved shields between the capitals.
    if(lod<2)for(const q of [-2.75,2.75]){
      g.box(g.length/2+q,y+7.1,.55,1.3,.24,.24,white);g.box(g.length/2+q,y+6.6,.32,2.1,.16,.16,white)
    }
    f.box(c+s*(inner+.95),y+3.1,1.5,1.05,.14,.14,plaque)
    const wing=s<0?wall(f,[0,-4.2],[c-outer,-4.2]):wall(f,[c+outer,-4.2],[w,-4.2])
    tall(wing,wing.length/2,y,lod,false)
  }
  // The recessed porch: two free columns between end pilasters.
  f.box(c,y-2.5,2*inner,2.5,.25,4.6,stone)
  for(let i=1;i<5;i++)f.box(c,y-2.5,2*inner-1.4,2.5-i*.17,.25+i*.36,.4,stone)
  f.box(c,y+9.4,2*inner,2.6,.05,4.4,white)
  f.box(c,y+11.1,2*inner,.9,.62,.7,white);f.box(c,y+12,2*inner,1.1,-.1,.5,white,true)
  f.box(c,y+9.35,2*inner,.3,.16,.2,white)
  if(lod===0)for(const x of bays(c-inner,c+inner,38))f.box(x,y+10.85,.16,.24,.3,.3,white)
  const seg=lod===2?6:18
  for(const x of [c-1.9,c+1.9]){
    turned(f,[x,-.75],[[.68,y],[.68,y+.25],[.56,y+.5],[.55,y+3],[.47,y+8.3]],seg,white)
    turned(f,[x,-.75],[[.46,y+8.3],[.55,y+8.6],[.74,y+9.1]],seg,bronze)
    f.box(x,y+9.1,1.35,.3,-.07,1.35,bronze,true)
  }
  for(const s of [-1,1]){
    f.box(c+s*(inner-.35),y,.7,8.3,-.2,1.1,white);f.box(c+s*(inner-.35),y+8.3,.95,1.1,-.08,1.3,bronze)
  }
  f.text('ІСТОРИЧНИЙ МУЗЕЙ',c,y+9.95,.85,.1,gilt)
  const porch=wall(f,[c-inner,-4.15],[c+inner,-4.15])
  for(const x of [inner-3.6,inner+3.6])tall(porch,x,y,lod,false)
  porch.panel(inner,y,2.6,5.8,.05,white);porch.panel(inner,y,2,5,.1,wood)
  if(lod===0)markDoor(porch,'door',inner,y,{name:'Історичний музей'})
  // A low hipped roof behind the parapet.
  const t=y+14.6,l=.8,r=w-.8,a=-5.2,z=back+1
  f.poly([l,y+12,a],[r,y+12,a],[c+5,t,-16],[c-5,t,-16],roof);f.poly([r,y+12,z],[l,y+12,z],[c-5,t,-16],[c+5,t,-16],roof)
  f.poly([r,y+12,a],[r,y+12,z],[c+5,t,-16],[c+5,t,-16],roof);f.poly([l,y+12,z],[l,y+12,a],[c-5,t,-16],[c-5,t,-16],roof)

  const ring=p.slice(4),top=y+13
  for(const g of edges(b,ring)){
    g.panel(g.length/2,y-3,g.length,top-y+3,0,stone)
    g.box(g.length/2,y-3,g.length+.2,3.9,.18,.18,joint)
    g.box(g.length/2,top-.9,g.length+.2,.9,.2,.2,joint)
    if(lod===0&&g.length>5)for(const x of bays(0,g.length,Math.round(g.length/2.4)))g.panel(x,y+.9,.05,top-y-1.8,.02,joint)
  }
  cap(b,ring,top,roof)
  return true
}}]]}
