import {Face} from '../masonry.ts'
import {steps} from '../facades.ts'
import {coveredHallId} from '../bazaarGrounds.ts'
import {krytyiStair} from './entrances/krytyiRynok.ts'
import type {Batches} from '../masonry.ts'
import type {Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'

// Krytyi rynok hall, after life.zp.ua (2011) and UNIAN (2020) photos, see
// docs/places/krytyi-rynok.md. Footprint is OSM. Heights, bay rhythm and
// column count are read from the photos and are estimates.
const pink=0xe2b5b4,cornice=0xd6a3a1,white=0xf1ece4,dark=0x3b3f44,glass=0x5d6c76,plinth=0x9c8f88
const nave=.46,naveRise=3.8

function wall(f:Face,b:Batches,g:number,top:number,bottom:number){
  const w=f.length
  f.panel(w/2,bottom,w,top-bottom,0,pink,b.stucco,3.4,.9)
  f.box(w/2,bottom,w+.03,g+.5-bottom,.06,.08,plinth)
  f.box(w/2,top-.55,w+.24,.55,.32,.38,cornice)
}

// Pilastered bays: a recessed trading front below, a ribbon of glazing
// under the cornice. Replaces the earlier stepped arches, which no photo shows.
function bays(f:Face,from:number,to:number,g:number,top:number,lod:number,door=-1){
  const span=to-from,n=Math.max(1,Math.round(span/4.6))
  for(let i=0;i<=n;i++)f.box(from+span*i/n,g+.5,.62,top-.6-g-.5,.2,.24,white)
  if(lod===2)return
  for(let i=0;i<n;i++){
    const x=from+span*(i+.5)/n,bay=span/n-1
    f.panel(x,top-2.6,bay,1.5,.012,glass)
    if(!lod)for(let j=1;j<4;j++)f.panel(x-bay/2+bay*j/4,top-2.6,.08,1.5,.02,white)
    if(i===door){
      f.panel(x,g+.5,bay*.6,2.6,.01,0x2a2c2f)
      f.box(x,g+3.2,bay+1.2,.2,1.4,1.4,white)
      continue
    }
    f.panel(x,g+.5,bay,2.9,.012,dark)
    if(!lod)for(let j=1;j<5;j++)f.panel(x,g+.5+j*.55,bay,.03,.016,0x8b8e8a)
  }
}

// Street end: six square white columns over a wide flight, the raised
// nave behind with a window row and the roof letters (Russian in 2016).
function portico(f:Face,y:number,g:number,top:number,lod:number){
  const w=f.length,mid=w/2,span=w*nave,floor=y+krytyiStair.rise
  steps(f,coveredHallId,y,0xa49c94)
  f.box(mid,floor-.1,krytyiStair.width,.1,krytyiStair.landing,krytyiStair.landing,0xb8b0a6)
  f.panel(mid,floor,span-2,top-1.6-floor,.015,dark)
  if(lod<2)for(const k of [-1,0,1])f.panel(mid+k*4.2,floor,2.6,2.7,.03,0x2a2c2f)
  const n=6,col=.7
  for(let i=0;i<n;i++){
    const x=mid-(span-3)/2+(span-3)*i/(n-1)
    f.box(x,floor,col,top-1.2-floor,1.6,col,white,true)
  }
  f.box(mid,top-1.2,span-1,.75,1.95,2,white,true)
  bays(f,0,mid-span/2,g,top,lod)
  bays(f,mid+span/2,w,g,top,lod)
}

function hall(b:Batches,ring:Point[],y:number,top:number,bottom:number,lod:number,elevation:Elevation){
  const sides=ring.map((p,i)=>Math.hypot(ring[(i+1)%ring.length][0]-p[0],ring[(i+1)%ring.length][1]-p[1]))
  const long=Math.max(...sides),short=Math.min(...sides)
  const cz=ring.reduce((t,p)=>t+p[1],0)/ring.length
  for(let i=0;i<ring.length;i++){
    const f=new Face(ring[i],ring[(i+1)%ring.length],b),w=f.length
    const g=elevation(f.x+f.u*w/2,f.z+f.v*w/2),end=w<(long+short)/2
    // Only the street end (south-west) emits the nave box, otherwise two
    // coincident boxes flicker.
    const street=end&&f.z+f.v*w/2>cz
    wall(f,b,g,top,bottom)
    if(street){
      portico(f,y,g,top,lod)
      f.box(w/2,top-.2,w*nave,naveRise+.2,0,long,pink,true)
      f.box(w/2,top+naveRise-.38,w*nave+.24,.38,.2,.26,cornice)
      if(lod<2)for(let k=0;k<8;k++)f.panel(w/2-w*nave/2+w*nave*(k+.5)/8,top+.35,w*nave/8-.6,1.15,.012,glass)
      // August 2016 panorama: deep yellow letters with pale blue sides.
      if(lod<2)f.text('КРЫТЫЙ РЫНОК',w/2-.13,top+1.79,1.35,.05,0x6fa9cf)
      f.text('КРЫТЫЙ РЫНОК',w/2,top+1.75,1.35,.08,0xe2b41f)
      continue
    }
    bays(f,0,w,g,top,lod,end?Math.floor(Math.round(w/4.6)/2):-1)
    // Clerestory along both nave sides, set back from the long walls.
    if(!end&&lod<2){
      const set=(short-short*nave)/2
      for(let k=0;k<Math.round(w/3.2);k++)f.panel(3.2*(k+.5),top+.9,2.2,1.8,-set+.02,glass)
    }
  }
}

export const place:Place={name:'krytyi-rynok',buildings:[[coveredHallId,{
  facade:({b,ring,y,top,bottom,lod,elevation})=>(hall(b,ring,y,top,bottom,lod,elevation),true),
}]]}
