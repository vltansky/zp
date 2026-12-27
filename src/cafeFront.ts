import {terraceCenters} from './cafeTable.ts'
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
export function cafeAwning(f:Face,name:string,left:number,right:number,y:number,colors:readonly [number,number],near:boolean,id?:string,lintel=2.39,door=left+.816){
  const canopy=id==='teplo'||id==='dobra-kava'
  const out=canopy?3.62:1.42,back=.44
  const top=y+lintel+.02,low=y+2.16,hem=y+1.97
  if(canopy){
    const [a,b]=terraceCenters((left+right)/2,door)
    left=a-1.22
    right=b+1.22
    // The pavement rises across both fronts. Start each support inside
    // its own opaque rail panel, above the table and aligned to its post.
    for(const table of [a,b])for(const side of [-1,1])
      f.box(table+side*1.07,y+.54,.072,1.78,3.466,.072,0x432e22,true)
  }
  const mid=(left+right)/2,width=right-left
  if(id==='khutorok'){
    // Shallow barrel canopy below the projecting lintel at 208.
    const steps=near?7:3
    for(let i=0;i<steps;i++){
      const a=i*Math.PI/(2*steps),b=(i+1)*Math.PI/(2*steps)
      const strip=(l:number,r:number,c:number)=>{
        const at=(x:number,t:number):[number,number,number]=>[x,hem+.24*Math.cos(t),1.26+.69*Math.sin(t)]
        f.poly(at(l,a),at(l,b),at(r,b),at(r,a),c)
        if(near)f.poly(at(r,a),at(r,b),at(l,b),at(l,a),c,.74)
      }
      strip(left,left+.17,colors[1])
      strip(left+.17,right-.17,colors[0])
      strip(right-.17,right,colors[1])
    }
    return
  }
  if(id==='dobra-kava'){
    // Quarter ellipse over the display. Keep the same hem at both distances.
    const steps=near?7:3
    let height=y+2.82,depth=back
    for(let i=1;i<=steps;i++){
      const t=i*Math.PI/(2*steps),h=low+.66*Math.cos(t),d=back+(out-back)*Math.sin(t)
      f.poly([left,height,depth],[left,h,d],[right,h,d],[right,height,depth],colors[0])
      if(near){
        f.poly([right,height,depth],[right,h,d],[left,h,d],[left,height,depth],colors[0],.68)
        for(const x of [left,right]){
          const a=[x,low,depth] as const,b=[x,low,d] as const
          if(x===left)f.poly([...a],[...b],[x,h,d],[x,height,depth],colors[0],.85)
          else f.poly([...b],[...a],[x,height,depth],[x,h,d],colors[0],.85)
        }
      }
      height=h;depth=d
    }
    f.panel(mid,hem,width,low-hem,out,colors[0])
    if(near)f.panel(mid,hem,width,.019,out+.004,0xc7a87d)
    return
  }
  if(id==='teplo'){
    const beam=0x40271f
    const size=.48
    f.text(name,mid,low+.11,size,out+.018,0xf3e8da,true)
    for(const side of [-1,1])f.text('cafe',mid+side*1.23,low+.23,.236,out+.018,0xf3e8da,true)
    f.box(mid,low,width,.115,out,out-.2,beam)
    f.box(mid,low+.105,width,.49,out,.16,0x3a2619,true)
    f.panel(mid,low,width,.052,out+.005,0xe6ddc6)
    if(near)for(let i=0;i<=8;i++)f.box(left+.05+i*(width-.1)/8,low-.055,.056,.06,out-.01,out-back,0x684333)
    // Gather the fabric at each edge, keeping the entrance clear.
    const folds=near?6:1
    for(const side of [-1,1])for(const offset of [.15,2.29]){
      const x=mid+side*(width/2-offset)
      for(let i=0;i<folds;i++){
        const a=i/folds,b=(i+1)/folds,c=i%2?0xa89783:0xe9dfc8
        const l=side<0?a:b,r=side<0?b:a
        const u=(v:number,w:number)=>x-side*v*w
        f.poly([u(l,.1),y+1.36,out],[u(r,.1),y+1.36,out],[u(r,.47),low,out],[u(l,.47),low,out],c)
        f.poly([u(l,.16),y+.23,out],[u(r,.16),y+.23,out],[u(r,.1),y+1.36,out],[u(l,.1),y+1.36,out],c)
      }
      if(near)f.box(x-side*.05,y+1.32,.13,.06,out+.014,.03,0x74513d)
    }
    return
  }
  if(id==='toki'||id==='jays-metalurhiv'){
    f.poly([left,top,back],[left,low,out],[right,low,out],[right,top,back],colors[0])
    f.panel(mid,hem,width,low-hem,out,colors[0])
    if(near){
      f.poly([right,top,back],[right,low,out],[left,low,out],[left,top,back],colors[0],.68)
      f.panel(mid,hem,width,.02,out+.005,colors[1])
      if(id==='toki')for(let i=-2;i<=2;i++)shopMark(f,'toki',mid+i*width/5,hem+.035,.14,.14,out+.012)
    }
    return
  }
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
export function cafeBlade(f:Face,name:string,x:number,y:number,d:number,colors:readonly [number,number],mark?:'coffeeLife'|'chocolate'|'toki'){
  const mid=d+.51
  const Side=f.constructor as Plane
  const front=new Side([f.x+x*f.u-mid*f.v,f.z+x*f.v+mid*f.u],[f.x+x*f.u-(mid+1)*f.v,f.z+x*f.v+(mid+1)*f.u],f.batches)
  const back=new Side([front.x,front.z],[front.x-front.u,front.z-front.v],f.batches)
  f.box(x,y+.46,.05,.04,mid+.43,.94,0x2b2a28)
  if(mark){
    const w=mark==='chocolate'?.59:.5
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
export function cafeWindow(f:Face,door:number,right:number,y:number,transom:number,id?:string){
  if(id==='khutorok'){
    // Woven fence and sunflower on the window, clear of the entrance.
    const l=door+.84,w=right-l-.16,x=l+w*.63
    for(let i=0;i<7;i++)f.panel(l+w/2,y+.29+i*.067,w,.065,.385,i%2?0xaf6533:0xcb8745)
    for(let i=0;i<4;i++)f.panel(l+i*w/3,y+.28,.048,.56,.389,0x78401e)
    f.panel(x,y+.65,.038,.42,.392,0x637432)
    for(let i=0;i<12;i++){
      const petal=(j:number,r:number):[number,number,number]=>[x+r*Math.cos(j*Math.PI/6),y+1.06+r*Math.sin(j*Math.PI/6),.405]
      f.poly(petal(i,.083),petal(i+.5,.235),petal(i+1,.083),petal(i+.5,.065),0xffba13)
    }
    f.panel(x,y+.976,.168,.168,.41,0x5e321a)
    return
  }
  if(id==='vulkan'){
    // Timber lattice and yellow summer-terrace sign, Metalurhiv 15.
    const l=door+.83,w=right-l-.17,x=l+w/2
    for(let i=0;i<6;i++)for(const side of [-1,1]){
      const a=l+w*i/6,b=a+w/6
      const lo=y+.48,hi=y+1.64
      const u=side<0?a:b,v=side<0?b:a
      f.poly([u,lo,.38],[u+.024,lo,.38],[v+.024,hi,.38],[v,hi,.38],0x835130)
    }
    f.panel(x,y+.72,w*.78,.54,.395,0xe7b442)
    f.text('ЛЕТНЯЯ',x,y+.99,.16,.401,0x352319)
    f.text('ПЛОЩАДКА',x,y+.81,.14,.401,0x352319)
    return
  }
  if(id==='surprise'||id==='villaggio'){
    f.box(door,y+.26,.058,transom-.27,.367,.05,id==='surprise'?0xb72721:0x593328)
    if(id==='surprise')f.box((door+.71+right)/2,y+1.13,right-door-.83,.072,.37,.055,0xbb2a23)
    else f.text('Villaggio',door+.29,y+1.45,.085,.379,0xf3ece3)
    return
  }
  if(id==='retro'){
    f.panel(door+1.12,y+.55,.61,.85,.38,0xe5d4b6)
    for(const [str,height,size] of [['АРТ-КАФЕ',1.22,.098],['РЕТРО',1,.174],['ЖИВАЯ МУЗЫКА',.84,.071],['КОКТЕЙЛЬ БАР',.72,.071]] as const)
      f.text(str,door+1.12,y+height,size,.387,0x41241c)
    return
  }
  if(id==='sushiya'){
    for(let i=0;i<3;i++){
      const x=door+1+(right-door-1.37)*i/2
      f.box(x,y+transom-.38,.21,.32,.37,.085,0xe64512)
      f.lightStrip(x,y+transom-.36,.18,.27,.377,0xff7522)
    }
    return
  }
  f.panel(door+1.12,y+.62,.46,.62,.3,0x24302b)
  for(let i=0;i<5;i++)f.panel(door+1.12,y+.74+i*.1,.3-(i%2)*.08,.016,.302,0xe9e2cf)
  f.lightStrip((door+.8+right)/2,y+transom-.06,right-door-1.1,.035,.33,0xffb35e)
}

// Red bird in the white medallion of the former Jays Coffee kiosks.
export function jaysBadge(f:Face,x:number,y:number,r:number,d:number){
  const red=0xc12929
  const at=(a:number):[number,number,number]=>[x+r*Math.cos(a),y+r*Math.sin(a),d]
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4
    f.poly([x,y,d],at(t),at(t+Math.PI/8),at(t+Math.PI/4),0xfff8ea)
  }
  const point=(u:number,v:number):[number,number,number]=>[x+u*r,y+v*r,d+.006]
  f.poly(point(-.83,-.21),point(.04,-.38),point(.47,-.14),point(.73,.22),red)
  f.poly(point(-.21,-.21),point(.27,-.15),point(.77,.46),point(.19,.3),red)
  f.panel(x,y-.54*r,1.2*r,.062*r,d+.009,red)
}
