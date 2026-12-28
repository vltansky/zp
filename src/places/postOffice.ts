import {Face,type Vertex} from '../masonry.ts'
import type {Place} from './place.ts'

// Main post office on the corner of Sobornyi and Tsentralnyi. Its north end is
// a brick wall with six tall window bays and a mosaic beside them. Bay count,
// green spandrels and the outline of the mosaic follow the August 2016 street
// panorama; the drawing inside it is our own simplification.
// docs/places/post-office.md
const id=60908530
const north=1 // edge of the survey ring
const green=0x3f6a48,stone=0xa98d6c,frame=0xd9d6cc
const blue=0x3f62a4,deep=0x2c4a86,pale=0xaebcc6,shade=0x8d9eac,red=0xb8482f,amber=0xcf7a42

// Mosaic, in metres from the outer corner and above the pavement.
type P=readonly [x:number,y:number]
type Quad=readonly [P,P,P,P]
const bands=(left:readonly P[],right:readonly P[]):Quad[]=>
  left.slice(1).map((l,i)=>[left[i],right[i],right[i+1],l])
const shapes:readonly (readonly [colour:number,depth:number,quads:Quad[]])[]=[
  // The long bow that rises behind the figure.
  [blue,.05,bands([[2.5,6.4],[2,9],[1.7,12],[1.9,15],[2.6,17.4]],[[4.3,6.4],[3.6,9],[3,12],[3,15],[3.3,17]])],
  [pale,.055,bands([[3.6,9.6],[3,12],[3,15],[3.4,16.6]],[[5.1,9.6],[5,12],[5,15],[4.6,16.6]])],
  // The bent figure: outline, back, arm and head.
  [deep,.05,bands([[4.9,7.4],[5.2,9],[6,11],[6.1,13.4],[5.4,15],[4.7,17.6]],[[5.9,7.4],[7.6,9],[9.3,11],[9.2,13.4],[7.9,15.2],[6.3,17.6]])],
  [pale,.06,bands([[5,7.8],[5.4,9.2],[6,11],[6.2,13.1]],[[5.8,7.8],[7.3,9.2],[8.9,11],[8.8,13.2]])],
  [shade,.065,bands([[4.4,10],[4.4,10.6]],[[7.6,11.5],[7.7,12.2]])],
  [pale,.065,bands([[6.3,13.3],[6.1,14.2],[6.4,15.1]],[[7.7,13.3],[7.9,14.2],[7.4,15.1]])],
  [pale,.06,bands([[4.4,15.2],[4.3,17.4]],[[5.5,14.6],[5.6,17.2]])],
  // Ribs of the wing between them.
  [blue,.07,Array.from({length:5},(_,i):Quad=>[[5,9.9+i*.95],[6.1,10.7+i*.95],[6.1,11.05+i*.95],[5,10.4+i*.95]])],
  // Beams to the left and the sky patch above.
  [blue,.05,[[[6.4,17.4],[9.6,17],[9.6,17.7],[6.4,18.3]],[[7,16],[9,15.8],[9,16.1],[7,16.6]],[[2.5,18.9],[5.2,18.9],[5.2,19.6],[2.5,19.6]]]]
]
// Twelve uneven rays around the light, long and short in turn.
const light:P=[3.6,17.3]
const rays=Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6+.2,r=i%2?1.35:2.1+(i%3)*.2,w=.2
  const at=(t:number,s:number):P=>[light[0]+Math.cos(t)*s,light[1]+Math.sin(t)*s]
  return [i%2?amber:red,[at(a-w,.55),at(a,r),at(a+w,.55),light]] as const
})

function mosaic(f:Face,y:number){
  // The wall runs towards the outer corner. A quad faces the street only when
  // its corners run counter-clockwise.
  const draw=(q:readonly P[],d:number,c:number)=>{
    const p=q.map(([x,h]):P=>[f.length-x,h])
    let twice=0
    for(let i=0;i<4;i++){const [a,e]=p[i],[u,v]=p[(i+1)%4];twice+=a*v-u*e}
    if(twice<0)p.reverse()
    const at=p.map(([x,h]):Vertex=>[x,y+h,d])
    f.poly(at[0],at[1],at[2],at[3],c)
  }
  for(const [c,d,quads] of shapes)for(const q of quads)draw(q,d,c)
  // Pale glow, then the rays in front of it.
  for(let i=0;i<6;i++){
    const at=(k:number):P=>[light[0]+1.7*Math.cos(k*Math.PI/6),light[1]+1.7*Math.sin(k*Math.PI/6)]
    draw([light,at(i*2),at(i*2+1),at(i*2+2)],.058,i%2?pale:shade)
  }
  for(const [c,q] of rays)draw(q,.075,c)
}

const bays={from:11.8,pitch:3.1,count:6}
export const place:Place={name:'post-office',buildings:[[id,{
  // The wall supplies its own upper windows and leaves room for the mosaic.
  upperBay:edge=>edge===north,
  facade:({b,building,y,top,lod})=>{
    const f=new Face(building.p[north+1],building.p[north],b)
    const x=(fromCorner:number)=>f.length-fromCorner
    const rise=(top-.66-y)/5
    for(let i=0;i<=bays.count;i++)f.box(x(bays.from+(i-.5)*bays.pitch),y+rise-.2,.75,rise*4-.5,.32,.32,stone)
    f.box(x(bays.from+(bays.count-1)*bays.pitch/2),y+rise*5-.7,bays.count*bays.pitch+.75,.3,.36,.36,stone)
    for(let i=0;i<bays.count;i++)for(let j=1;j<5;j++){
      const m=x(bays.from+i*bays.pitch),h=y+rise*j
      f.panel(m,h-.2,bays.pitch-.75,1.35,.05,green)
      f.panel(m,h+1.15,bays.pitch-.75,rise-1.35,.03,frame)
      f.roomWindow(m,h+1.22,bays.pitch-.9,rise-1.5,.045,[0,3,6,9][(i*3+j)%4],0xf0efe8)
    }
    if(lod<2)mosaic(f,y)
    else f.panel(x(4.6),y+7,5.4,11.5,.05,0x7f90ab)
    return false
  }
}]]}
