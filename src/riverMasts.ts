import {LOD,Object3D} from 'three'
import type {World} from './geography.ts'
import {Batch} from './streetBatch.ts'
import {corners,mastHeight,mastSpread,riverCrossingPaths,riverMastSites,footingWidth} from './riverMastPlan.ts'

const bankTiers=[0,11,24,37,50,62,mastHeight]
const islandTiers=[0,10,21,32,43,54,63,mastHeight]
const red=0x7e4139,pale=0xbfb6a2
const oxide=0x842f30,white=0xc4c4be

type Site=typeof riverMastSites[number][number]
type Position=(across:number,up:number,along:number)=>[number,number,number]

// The three arms occupy about three quarters of a bay each in the frontal
// photo. Keep air between the chords, especially in the view from below.
function islandHead(batch:Batch,detail:Batch,at:Position){
  for(const side of [-1,1]){
    const depth=side*1.58
    batch.rod(...at(-15,72,depth),...at(15,72,depth),.21,oxide)
    batch.rod(...at(-13.5,mastHeight,depth),...at(13.5,mastHeight,depth),.19,oxide)
    for(let i=-5;i<5;i++){
      const x=i*3,y=i%2?72:mastHeight,h=i%2?mastHeight:72
      batch.rod(...at(x,y,depth),...at(x+3,h,depth),.115,oxide)
      if(x>-15&&x<12)detail.rod(...at(x,h,depth),...at(x+3,y,depth),.09,oxide)
    }
    for(const x of [-15,15]){
      detail.rod(...at(x,72,depth),...at(x*.9,mastHeight,depth),.125,oxide)
    }
    const axis=side*mastSpread(mastHeight)
    batch.rod(...at(axis,mastHeight,-1.58),...at(axis,mastHeight,1.58),.18,oxide)
  }
  for(let i=-5;i<=5;i++){
    const x=i*3
    detail.rod(...at(x,72,-1.58),...at(x,72,1.58),.13,oxide)
    if(Math.abs(i)<5){
      detail.rod(...at(x,mastHeight,-1.58),...at(x,mastHeight,1.58),.12,oxide)
    }
    if(i<5)detail.rod(...at(x,72,-1.58),...at(x+3,72,1.58),.1,oxide)
    if(i%2)detail.rod(...at(x,72,0),...at(x,61.2,0),.165,0x463935)
  }
}

// Follow the actual slope between measured sites. A constant absolute
// height would detach the gallery from the end towers on the quarry rim.
function gallery(batch:Batch,detail:Batch,sites:Site[],height:World['height']){
  const stations:[Site,number][]=[[sites[0],-16],...sites.map((s):[Site,number]=>[s,0]),[sites[2],16]]
  for(let i=1;i<stations.length;i++){
    const [a,from]=stations[i-1],[b,to]=stations[i]
    const base=height(...a.p),rise=height(...b.p)-base
    const n=a===b?8:20
    const rail=(side:number)=>{
      const [x,z]=a.point(from,side),[u,v]=b.point(to,side)
      return (t:number,h:number):[number,number,number]=>[x+(u-x)*t,base+rise*t+h,z+(v-z)*t]
    }
    const left=rail(-.61),right=rail(.61)
    for(const at of [left,right]){
      for(const h of [63,64.4])batch.rod(...at(0,h),...at(1,h),.155,oxide)
      for(let k=0;k<n;k++){
        detail.rod(...at(k/n,k%2?63:64.4),...at((k+1)/n,k%2?64.4:63),.095,oxide)
        if(k%2===0)detail.rod(...at(k/n,63),...at(k/n,64.4),.09,oxide)
      }
      if(i===stations.length-1)detail.rod(...at(1,63),...at(1,64.4),.1,oxide)
    }
    for(let k=0;k<n;k++)detail.rod(...left(k/n,63),...right(k/n,63),.09,oxide)
  }
}

export function riverMasts(w:World){
  // One beam batch per shore keeps independent frustum bounds and the same
  // silhouette when the streaming district exchanges its ground pages.
  const shores=riverMastSites.map(triple=>{
    const batch=new Batch(),detail=triple===riverMastSites[0]?new Batch():undefined
    const tiers=detail?islandTiers:bankTiers,brace=detail?.105:.17
    for(const {p,point,feet} of triple){
      const base=w.height(...p)
      const at=(across:number,up:number,along:number):[number,number,number]=>{
        const [x,z]=point(across,along)
        return [x,base+up,z]
      }
      const corner=(i:number,h:number)=>{
        const [sx,sz]=corners[i]
        const spread=mastSpread(h)
        return at(sx*spread,h,sz*spread)
      }
      // Keep each foot planted when the foundation crosses a slope.
      const foot=(i:number):[number,number,number]=>{
        const [x,z]=feet[i]
        return [x,w.height(x,z)-.18,z]
      }
      for(const [i,low] of tiers.slice(0,-1).entries()){
        const high=tiers[i+1],color=detail?(i%2?white:oxide):(i%2?red:pale)
        const middle=(low+high)/2
        for(let j=0;j<4;j++){
          const next=(j+1)%4
          const leg=low===0?foot(j):corner(j,low)
          batch.rod(...leg,...corner(j,high),detail?.235:.37,color)
          if(low>0)batch.rod(...corner(j,low),...corner(next,low),detail?.15:.26,color)
          batch.rod(...corner(j,middle),...corner(next,middle),brace,color)
          for(const [a,b] of [[low,middle],[middle,high]]){
            batch.rod(...(detail&&a===0?foot(j):corner(j,a)),...corner(next,b),brace,color)
            batch.rod(...(detail&&a===0?foot(next):corner(next,a)),...corner(j,b),brace,color)
          }
          if(!low){
            const [x,y,z]=foot(j)
            batch.rod(x,y-.35,z,x,y+.98,z,footingWidth,0x928a7b)
          }
        }
      }
      if(detail){
        islandHead(batch,detail,at)
        // The ladder is a fine silhouette inside the open shaft. Leave
        // the existing walkable space between the four feet unchanged.
        for(const x of [-.31,.31])detail.rod(...at(x,5,.7),...at(x,72,.7),.085,0x5e5244)
        for(const y of [5,21,43,63])detail.rod(...at(-mastSpread(y),y,.7),...at(mastSpread(y),y,.7),.13,oxide)
        for(let i=0;i<100;i++){
          const y=5+i*.67
          detail.rod(...at(-.31,y,.7),...at(.31,y,.7),.06,0x645445)
        }
        continue
      }
      // The upper red lattice reads as a crossbar in the 2010 ground view.
      // The mesh is a visual outline of the public landmark.
      batch.rod(...at(-9,73.2,0),...at(9,73.2,0),.76,red,1.35)
      batch.rod(...at(-8,74.5,0),...at(8,74.5,0),.38,red)
      for(let x=-8;x<8;x+=2){
        batch.rod(...at(x,73.2,0),...at(x+1,74.5,0),.16,pale)
        batch.rod(...at(x+1,74.5,0),...at(x+2,73.2,0),.16,pale)
      }
      for(const side of [-1,1]){
        batch.rod(...at(side*8,73.2,0),...at(side*3,74.5,0),.4,red)
        batch.rod(...at(side*.9,70,0),...at(side*8,73.2,0),.38,red)
      }
    }
    if(detail)gallery(batch,detail,triple,w.height)
    const group=batch.finish(false)
    if(detail){
      // One extra draw nearby. Distant views keep the three open heads
      // and connecting rails without processing subpixel rungs or braces.
      const [x,z]=triple[1].p,lod=new LOD(),fine=detail.finish(false)
      lod.position.set(x,w.height(x,z)+38,z)
      fine.position.copy(lod.position).negate()
      lod.addLevel(fine,0)
      lod.addLevel(new Object3D(),275,.08)
      group.add(lod)
    }
    group.name='river-masts'
    return group
  })
  // Draw the open-water arcs in one separate batch. Keeping the same
  // chords at every quality prevents movement from changing the silhouette.
  const crossing=new Batch()
  for(const path of riverCrossingPaths(w.height))for(let i=1;i<path.length;i++){
    crossing.rod(...path[i-1],...path[i],.24,0x716f69)
  }
  const span=crossing.finish(false)
  span.name='river-crossing'
  return [...shores,span]
}
