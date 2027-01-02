import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {pave,spot,within} from '../parts/paving.ts'

// The walk inside OSM footway 396886183, from the theatre to the basins.
const terrace:Point[]=[[28229.2,11739.5],[28272,11745],[28263.8,11782],[28247,11862],[28193,11851],[28197,11811.3],[28213.4,11814.7]]
// Basins of OSM ways 371180051-371180054, which the map draws itself.
const basins:Point[][]=[
  [[28240.73,11748.91],[28237.97,11760.51],[28247.21,11762.7],[28249.96,11751.1]],
  [[28230.64,11789.48],[28227.7,11803.52],[28239.98,11806.09],[28242.92,11792.05]],
  [[28200.08,11824.38],[28195.97,11843.21],[28213.39,11847.01],[28217.51,11828.17]],
  [[28224.74,11829.72],[28220.92,11848.26],[28236.13,11851.39],[28239.95,11832.83]]
]
const plan={p:[28229.06,11739.87] as Point,yaw:-.2068}
// Lamp places are read from one photograph, so they are good to a few metres.
const lamps:Point[]=[[28222,11820.5],[28241,11817],[28249,11785],[28257,11752]]
const WHITE=0xe9e8e2

export const scene:Scene={
  name:'kharkiv-opera-terrace',
  points:terrace,
  solids:lamps.map((p,i)=>solidBox(`scene/opera-kharkiv/lamp-${i}`,p,.8,.8,Math.cos(plan.yaw),-Math.sin(plan.yaw))),
  margin:20,
  *draw(w,s){
    pave(w,s,{...plan,x:[-20,46],z:[-2,128],cell:1.5,tint:(x,z,i,j)=>{
      const [u,v]=spot(plan,x,z)
      if(!within(u,v,terrace)||basins.some(ring=>within(u,v,ring)))return undefined
      return i%6===0||j%6===0?0x6c6866:(i*5+j*3)%7?0x7f7570:0x77706c
    }})
    yield
    for(const p of lamps){
      s.at(p[0],w.ground(...p),p[1],plan.yaw)
      s.put(0,.1,0,1,.5,1,WHITE)
      s.put(0,2.7,0,.66,5.3,.66,WHITE)
      s.put(0,5.45,0,1.5,.22,1.5,WHITE)
      // The crown is a wreath of small prongs with opal glasses.
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6,c=Math.cos(a),n=Math.sin(a)
        s.bar(.5*c,5.5,.5*n,1.45*c,5.85,1.45*n,.11,WHITE)
        s.put(1.45*c,5.95,1.45*n,.24,.3,.24,0xf7f5ea)
      }
    }
  }
}
