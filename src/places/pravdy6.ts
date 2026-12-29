import {Face,type Vertex} from '../masonry.ts'
import {sittingCat} from './pravdy6/tabby.ts'
import {pair} from '../laneWindows.ts'
import {HOME} from '../profiles.ts'
import {roundSection} from '../roundSection.ts'
import type {Place} from './place.ts'

// The July 2015 lane view shows an open iron shelf the width of the window: a dark
// slatted floor on a wall bearer, one pale board along the front edge, uprights
// ending in outward curls, and a clothes line on two arms. Depth, bar sections
// and the height of the line are estimated from the oblique view.
function windowShelf(f:Face,x:number,sill:number,lod:number){
  const lip=sill+.005,floor=lip-.121,half=.53,front=.547,iron=0x2f2b28
  f.box(x,floor-.012,2*half,.018,front-.02,front-.03,0x292624,true)
  f.box(x,floor-.09,2*half,.085,.055,.055,iron,true)
  f.box(x,floor-.03,2*half,.026,front,.026,iron,true)
  f.box(x,floor,2*half,lip-floor,front,.026,0xc9bd9c,true)
  for(const side of [-1,1]){
    f.box(x+side*(half-.013),floor-.03,.026,.026,front,front,iron,true)
    f.box(x+side*(half-.01),lip+.045,.012,.012,front,front,iron,true)
  }
  if(lod<2)for(let i=1;i<8;i++)f.box(x+(i/8-.5)*2*half,floor-.024,.022,.014,front-.03,front-.04,0x1d1b1a,true)
  sittingCat(f,x-.16,sill+.01,lod)
  if(lod>1)return
  const bar=(path:Vertex[],r:number)=>roundSection(f,path,r,iron,lod?3:5,r)
  // Each upright rises past the board, then rolls over towards the lane.
  const upright=(at:(out:number)=>[number,number])=>{
    const r=.036,top=lip+.105
    const path:Vertex[]=[]
    const add=(out:number,h:number)=>{const [u,d]=at(out);path.push([u,h,d])}
    add(.008,floor-.03)
    const steps=lod?5:10
    for(let i=0;i<=steps;i++){
      const a=Math.PI*(1-1.4*i/steps)
      add(.008+r+r*Math.cos(a),top+r*Math.sin(a))
    }
    bar(path,.0075)
  }
  for(const u of [-.36,0,.36])upright(out=>[x+u,front+out])
  for(const side of [-1,1])for(const d of [.1,.34])upright(out=>[x+side*(half+out),d])
  if(lod===0){
    const h=sill+1.12
    for(const side of [-1,1])bar([[x+side*half,h,.02],[x+side*half,h+.03,.6]],.007)
    for(const d of [.24,.41,.58]){
      const y=h+.03*(d-.02)/.58
      bar(Array.from({length:7},(_,i):Vertex=>[x+(i/3-1)*half,y-.03*(1-(i/3-1)**2),d]),.0025)
    }
  }
}

export const place:Place={name:'pravdy-6',buildings:[[HOME,{
  facade:({b,building,ring,y,top,lod})=>{
    const start=building.p[5],end=building.p[4]
    if(!start||!end||ring[(ring.indexOf(start)+1)%ring.length]!==end)return false
    const f=new Face(start,end,b)
    // School lane, the left of the two upper windows over the white balcony.
    // The lane renderer spaces 13 bays symmetrically and sets this sill
    // 1.38 m above the third floor. The eaves sit 0.66 m above the slabs.
    const rise=(top-y-.66)/3
    windowShelf(f,f.length/2-pair.offset,y+2*rise+1.38,lod)
    return false
  },
}]]}
