import {Face,type Batches} from './masonry.ts'
import {sobornyi153Front,zvezdaPit} from './sobornyi153Plan.ts'
import type {Building,Elevation} from './types.ts'

// Colours are not documented; the 2016 listing only gives the basement,
// two entrances and "massive steps". See docs/places/sobornyi-153.md.
const voidColour=0x15100e,nosing=0x8a857e,granite=0x6f6b66,parapet=0x8f8a82
const iron=0x2b2a28,canopy=0x4d1714,fascia=0x7c1d18,gold=0xf4c75c

// Areaway stair down to «Звезда Востока» in front of the east wing. The
// terrain has no holes, so the descent is a dark void with tread nosings
// fading below grade; collision comes from src/places/entrances/sobornyi153.ts.
export function zvezdaVostoka(b:Batches,building:Building,elevation:Elevation,lod:0|1|2){
  const p=building.p,f=new Face(p[sobornyi153Front+1],p[sobornyi153Front],b)
  const {center,length,depth}=zvezdaPit,l=center-length/2,r=center+length/2
  const g=elevation(f.x+center*f.u-depth/2*f.v,f.z+center*f.v+depth/2*f.u)
  const wall=.2,inner=depth-wall
  // Street parapet and the closed west end; the open east end meets the pavement.
  f.box(center,g,length,.45,depth,wall,parapet)
  f.box(r-wall/2,g,wall,.45,inner,inner,parapet)
  // Canopy on two posts with the lit name on its fascia.
  const roof=g+3.2
  f.box(center,roof,length+.4,.12,depth+.15,depth+.15,canopy)
  f.box(center,roof-.58,length+.4,.58,depth+.2,.06,fascia)
  f.text('ЗВЕЗДА ВОСТОКА',center,roof-.55,.52,depth+.21,gold,true)
  if(lod===2)return
  for(const a of [l+.1,r-.1])f.box(a,g+.45,.08,roof-g-.87,depth-.06,.08,iron)
  // Railing on the parapet and across the west end.
  f.box(center,g+1.02,length,.04,depth-.07,.05,iron)
  for(let a=l+.1;a<r;a+=.65)f.box(a,g+.45,.03,.57,depth-.08,.03,iron)
  const open=r-wall,ground=g+.06
  f.poly([l,ground,inner],[open,ground,inner],[open,ground,0],[l,ground,0],voidColour)
  // Top tread at pavement level, then nosings getting darker as they go down.
  f.poly([l,ground+.005,inner],[l+.32,ground+.005,inner],[l+.32,ground+.005,0],[l,ground+.005,0],granite)
  if(lod===1)return
  for(let i=1;i<8;i++){
    const a=l+.32+i*.31,fade=1-i/9,c=mix(nosing,voidColour,1-fade)
    f.poly([a,ground+.006,inner-.05],[a+.05,ground+.006,inner-.05],[a+.05,ground+.006,.05],[a,ground+.006,.05],c)
  }
}

function mix(a:number,b:number,t:number){
  const ch=(s:number)=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s
  return ch(16)|ch(8)|ch(0)
}
