import type {Face} from './masonry.ts'
import {shopDoor,type Frontage} from './storefronts.ts'

// The grey payphone stands on the first red post, with its receiver on
// the left. The dial and hanging cord share the plain facade batch.
function payphone(f:Face,x:number,y:number){
  const black=0x262329
  f.box(x,y,.22,.36,.42,.145,0xc3c6c8)
  f.panel(x,y+.083,.122,.055,.424,0x898989)
  f.box(x-.136,y+.115,.038,.176,.391,.053,black)
  for(const h of [.084,.265])f.box(x-.131,y+h,.073,.052,.408,.083,black)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,b=(i+1)*Math.PI/5
    const rim=(angle:number,r:number):[number,number,number]=>[x+r*Math.cos(angle),y+.256+r*Math.sin(angle),.425]
    f.poly(rim(a,.03),rim(a,.06),rim(b,.06),rim(b,.03),0x5e5954)
    f.panel(x+.045*Math.cos(a),y+.249+.045*Math.sin(a),.013,.014,.428,0xdacaa4)
  }
  for(let i=0;i<6;i++){
    const cord=(j:number,offset:number):[number,number,number]=>[x-.108-(.034+offset)*Math.cos(j*Math.PI/6),y+.087-(.19+offset)*Math.sin(j*Math.PI/6),.364]
    f.poly(cord(i,0),cord(i,.008),cord(i+1,.008),cord(i+1,0),0x848589)
  }
}

// May 2016, Sobornyi 186-A. Compress the cellar enclosure into the
// shop footprint, leaving the existing left approach and seats free.
export function tyrlo(f:Face,front:Frontage,y:number,near:boolean){
  const door=shopDoor(front),left=door+.54,right=front.center+front.width/2
  const mid=(left+right)/2,w=right-left,red=0xc4262e,iron=0x282322
  f.box(front.center,y-.4,front.width,3.18,.145,.18,0xd7bfa2)
  f.panel(door,y,1.02,2.09,.16,0x2c2927)
  f.box(mid,y+2.13,w,.123,.79,.67,red)
  f.text(front.name,mid,y+1.08,Math.min(.77,(w-.1)/2.8),.162,0x191514,true)
  f.box(mid,y-.33,w,1.31,.295,.19,0x98242c)
  for(const h of [.065,.91])f.box(mid,y+h,w,.075,.348,.08,red)
  const post=left+.067
  f.box(post,y-.23,.125,1.58,.351,.103,red)
  if(!near)return
  for(let i=0;i<19;i++)f.box(left+.14+(i+.5)*(w-.14)/19,y+.14,(w-.14)/24,.77,.329,.043,red)
  for(let i=0;i<9;i++){
    const x=left+(i+.5)*w/9
    f.box(x,y+1.86,.029,.27,.185,.05,iron)
    f.box(x,y+2.081,.042,.041,.347,.181,iron)
    f.box(x,y+2.036,.122,.086,.451,.16,iron)
    f.lightStrip(x,y+2.057,.094,.044,.455,0xffeabe)
  }
  payphone(f,post,y+1.115)
}
