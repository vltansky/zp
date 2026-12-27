import {shopMark} from './chains.ts'
import type {Batches,Face} from './masonry.ts'
import type {Point} from './types.ts'

// The blade planes are built by the wall's own class, so this module needs
// no runtime import of the facade batches and stays testable in Node.
type Plane=new (a:Point,b:Point,batches:Batches)=>Face

// Awning cloth by venue. Catalogue cafes name their observed colours;
// other cafe fronts draw a seeded pair. These are type cues, not brand colours.
const cloths:(readonly [number,number])[]=[[0x8e2b24,0xeee2c6],[0x2f5a3c,0xeee2c6],[0x5a3424,0xe8d7b0],[0x23395a,0xf0e6cf]]
export const cloth=(seed:number,colors?:readonly [number,number])=>colors??cloths[seed%cloths.length]

// A striped drop awning over the whole frontage with a plain valance
// carrying the name, so the venue still reads under the fascia from the
// pavement. Same plain batch as the rest of the front: no extra material.
export function cafeAwning(f:Face,name:string,left:number,right:number,y:number,colors:readonly [number,number],near:boolean){
  const top=y+2.41,low=y+2.16,hem=y+1.97,back=.44,out=1.42
  if(!near){
    f.poly([left,top,back],[left,low,out],[right,low,out],[right,top,back],colors[0])
    f.panel((left+right)/2,hem,right-left,low-hem,out,colors[0])
    return
  }
  const w=right-left,n=Math.max(3,Math.round(w/.46)),s=w/n
  for(let i=0;i<n;i++){
    const a=left+i*s,b=a+s,c=colors[i%2]
    f.poly([a,top,back],[a,low,out],[b,low,out],[b,top,back],c)
    f.poly([b,top-.012,back],[b,low-.012,out],[a,low-.012,out],[a,top-.012,back],c,.55)
  }
  f.box((left+right)/2,hem,w,low-hem,out+.012,.024,colors[0])
  f.poly([left,top-.03,back],[left,hem,out],[left,low,out],[left,top,back],colors[0],.8)
  f.poly([right,hem,out],[right,top-.03,back],[right,top,back],[right,low,out],colors[0],.8)
  const size=Math.min(.135,(w-.4)/(name.length*.56))
  if(size>.06)f.text(name,(left+right)/2,hem+(low-hem-size)/2,size,out+.04,colors[1])
  for(const u of [left+.06,right-.06])f.box(u,low-.05,.03,.03,out-.02,out-.46,0x2b2a28,true)
}

// A perpendicular board at the far end of the fascia, readable while
// walking along the pavement. Lit lettering joins the night sign pass.
export function cafeBlade(f:Face,name:string,x:number,y:number,d:number,colors:readonly [number,number],mark?:'coffeeLife'|'chocolate'){
  const mid=d+.51
  const Side=f.constructor as Plane
  const front=new Side([f.x+x*f.u-mid*f.v,f.z+x*f.v+mid*f.u],[f.x+x*f.u-(mid+1)*f.v,f.z+x*f.v+(mid+1)*f.u],f.batches)
  const back=new Side([front.x,front.z],[front.x-front.u,front.z-front.v],f.batches)
  f.box(x,y+.46,.05,.04,mid+.43,.94,0x2b2a28)
  if(mark){
    const w=mark==='coffeeLife'?.5:.59
    front.box(0,y-.04,w+.06,.56,.045,.09,colors[0])
    for(const plane of [front,back])shopMark(plane,mark,0,y-.01,w,.5,.052)
    return
  }
  front.box(0,y,.86,.46,.045,.09,colors[0])
  const size=Math.min(.19,.74/(name.length*.56))
  for(const plane of [front,back])plane.text(name,0,y+.23-size/2,size,.05,0xffe6b0,true)
}

// Chalk menu stood behind the glass by the door and a warm strip along
// the transom: the window reads as a lit dining room at dusk.
export function cafeWindow(f:Face,door:number,right:number,y:number,transom:number){
  f.panel(door+1.12,y+.62,.46,.62,.3,0x24302b)
  for(let i=0;i<5;i++)f.panel(door+1.12,y+.74+i*.1,.3-(i%2)*.08,.016,.302,0xe9e2cf)
  f.lightStrip((door+.8+right)/2,y+transom-.06,right-door-1.1,.035,.33,0xffb35e)
}
