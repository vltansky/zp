import * as T from 'three'
import {fountainSpray,poolSurface} from '../../../../fountainSpray.ts'
import {upright} from '../../../../sprayPlan.ts'
import type {Point} from '../../../../types.ts'
import {solidRound,type Scene} from '../../scene.ts'
import {aster,flowerStrip,rose} from '../parts/flowers.ts'

// The City Garden's central fountain among regular flower beds, with the sea behind it. No source gives
// its place or form: it stands on the lawn beside the junction of the mapped paths, and stays plain.
const fountain:Point=[27819,24803.4],basin=3.3
const white=0xeeece4,stone=0xc4bfb4
const drum=new T.CylinderGeometry(1,1,1,32)

const scene:Scene={
  name:'mariupolGardenFountain',
  points:[fountain],
  margin:6,
  solids:solidRound('scene/garden-fountain',fountain,basin+.2),
  draw(w,s,out){
    const [x,z]=fountain,around=Array.from({length:24},(_,i)=>i*Math.PI/12)
    const heights=around.map(a=>w.ground(x+basin*Math.cos(a),z+basin*Math.sin(a)))
    const level=Math.max(...heights)+.3,low=Math.min(...heights)-level-.3
    s.at(x,level,z)
    s.put(0,low/2-.06,0,basin,-low+.02,basin,stone,drum)
    s.put(0,-.03,0,basin-.12,.06,basin-.12,0x4b8fa8,drum,poolSurface)
    for(const a of around)s.put(basin*Math.cos(a),low/2+.06,basin*Math.sin(a),.36,-low+.16,.9,white,undefined,undefined,-a)
    s.put(0,.25,0,.3,.5,.3,stone,drum)
    s.put(0,.55,0,.95,.14,.95,white,drum)
    out.add(fountainSpray(x,level,z,[{...upright(0,0,.6,2.2,900),spread:.35}]))
    // Eight straight beds make a regular ring around the basin.
    const reach=basin+1.35
    for(let k=0;k<8;k++){
      const a=(k+.5)*Math.PI/4,px=x+reach*Math.cos(a),pz=z+reach*Math.sin(a),u=-Math.sin(a),v=Math.cos(a)
      s.at(px,0,pz,Math.atan2(u,v))
      flowerStrip(s,2.5,.9,t=>w.ground(px+u*t,pz+v*t),[rose,aster][k%2])
    }
  },
}
export {scene}
