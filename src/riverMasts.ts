import type {World} from './geography.ts'
import {Batch} from './street.ts'
import {corners,mastHeight,mastSpread,riverCrossingPaths,riverMastSites,footingWidth} from './riverMastPlan.ts'

const tiers=[0,11,24,37,50,62,mastHeight]
const red=0x7e4139,pale=0xbfb6a2

export function riverMasts(w:World){
  // One beam batch per shore keeps independent frustum bounds and the same
  // silhouette when the streaming district exchanges its ground pages.
  const shores=riverMastSites.map(triple=>{
    const batch=new Batch()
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
        const high=tiers[i+1],color=i%2?red:pale
        const middle=(low+high)/2
        for(let j=0;j<4;j++){
          const next=(j+1)%4
          const leg=low===0?foot(j):corner(j,low)
          batch.rod(...leg,...corner(j,high),.37,color)
          if(low>0)batch.rod(...corner(j,low),...corner(next,low),.26,color)
          batch.rod(...corner(j,middle),...corner(next,middle),.17,color)
          for(const [a,b] of [[low,middle],[middle,high]]){
            batch.rod(...corner(j,a),...corner(next,b),.17,color)
            batch.rod(...corner(next,a),...corner(j,b),.17,color)
          }
          if(!low){
            const [x,y,z]=foot(j)
            batch.rod(x,y-.35,z,x,y+.98,z,footingWidth,0x928a7b)
          }
        }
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
    const group=batch.finish(false)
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
