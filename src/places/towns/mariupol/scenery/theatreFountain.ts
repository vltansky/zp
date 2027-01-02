import * as T from 'three'
import {fountainSpray,poolSurface} from '../../../../fountainSpray.ts'
import {upright,type Jet} from '../../../../sprayPlan.ts'
import type {Point} from '../../../../types.ts'
import {solidRound,type Scene} from '../../scene.ts'
import {apron} from '../parts/apron.ts'

// The flat round fountain east of the theatre. Its size and place are mapped; the
// kerb and the jet plan are plain because no dated close photograph was found.
const x=28240.3,z=23930.1,radius=11.3
const disc=new T.CylinderGeometry(1,1,1,48),unit=new T.BoxGeometry(),nozzle=new T.CylinderGeometry(.5,.5,1,8)
const around=(n:number,r:number):Point[]=>Array.from({length:n},(_,i)=>[r*Math.cos(i*Math.PI*2/n),r*Math.sin(i*Math.PI*2/n)])

const scene:Scene={
  name:'mariupolTheatreFountain',
  points:[[x,z]],
  margin:18,
  solids:solidRound('scene/theatre-fountain',[x,z],radius+.25),
  draw(w,s,out){
    const rim=around(48,radius),ground=[w.ground(x,z),...rim.map(([u,v])=>w.ground(x+u,z+v))]
    const high=Math.max(...ground),low=Math.min(...ground),level=high+.12
    s.at(x,level,z)
    s.put(0,(low-level-.4)/2-.04,0,radius*2/2,level-low+.32,radius,0x7f7b74,disc)
    s.put(0,-.03,0,radius-.2,.06,radius-.2,0x4b8fa8,disc,poolSurface)
    const edge=2*Math.PI*radius/48+.03
    for(const [i,[u,v]] of rim.entries()){
      const turn=-Math.atan2(v,u)
      s.put(u,(low-level-.3)/2+.05,v,.55,level-low+.4,edge,i%2?0xb9b4ac:0xd8d4cc,unit,undefined,turn)
    }
    const jets:Jet[]=[{...upright(0,0,.05,3,1500),spread:.5}]
    for(const [n,r,crest,count] of [[10,3.4,2.2,260],[20,7.2,1.5,150]])for(const [u,v] of around(n,r)){
      jets.push({...upright(u,v,.05,crest,count),spread:.16})
      s.put(u,.03,v,.2,.08,.2,0x605a50,nozzle)
    }
    // Blocks reach the mapped ring path. Their colour is described, the pattern is not.
    out.add(fountainSpray(x,level,z,jets),apron(w,x,z,radius,19.7))
  },
}
export {scene}
