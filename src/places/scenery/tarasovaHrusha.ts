import * as T from 'three'
import {wood} from '../../canopy.ts'
import {leaves} from '../../foliage.ts'
import type {World} from '../../geography.ts'
import type {Site} from '../../landmarks.ts'
import {corners,pear,railHeight} from './tarasovaHrushaPlan.ts'

const limb=new T.CylinderGeometry(.35,.5,1,10),card=new T.PlaneGeometry()

export function tarasovaHrusha(w:World,s:Site){
  // Four bays on each side. Follow the slope at each post.
  corners.forEach(([x,z],i)=>{
    const [u,v]=corners[(i+1)%4]
    for(let j=0;j<4;j++){
      const a=x+j*(u-x)/4,b=z+j*(v-z)/4,c=a+(u-x)/4,d=b+(v-z)/4,y=w.height(a,b)
      s.bar(a,y-.1,b,a,y+railHeight,b,.089,0xd7ae61)
      s.bar(a,y+railHeight-.04,b,c,w.height(c,d)+railHeight-.04,d,.068,0xc7a05b)
    }
  })

  // Low fork, long east arm and taller, denser west half. Each path
  // gives offsets east, up and south, then diameter at the lower end.
  s.at(pear[0],w.height(...pear),pear[1])
  s.coating=wood
  type Knot=[number,number,number,number]
  function branch(...path:Knot[]){
    for(let i=0;i<path.length-1;i++){
      const [x,y,z,d]=path[i],[a,b,c]=path[i+1]
      s.bar(x,y-.08,z,a,b+.08,c,d,0xd5c4ad,limb)
    }
  }
  branch([0,-.3,0,1.59],[-.08,1.8,0,1.24],[.1,3.4,.12,.96],[-.52,5.1,.2,.64],[-.7,7.5,.42,.4],[.2,11.9,-.4,0])
  branch([-.1,3.2,.1,.68],[-1.8,4.5,-.5,.48],[-2.5,6.9,-.8,.33],[-4.6,9,-.2,0])
  branch([-1.8,4.5,-.5,.37],[-3.4,5.3,.3,.24],[-5,6.6,1.4,0])
  branch([0,2.9,0,.72],[1.4,3.9,.1,.51],[3.5,4.1,.9,.34],[5.6,5.2,.8,0])
  branch([1.4,3.9,.1,.46],[2.1,6.6,-1,.29],[4,8.9,-2,0])
  branch([0,3.4,0,.56],[.5,5,-1.9,.34],[.2,8,-4.1,0])
  branch([-.5,5,.2,.52],[-1.3,5.7,2.1,.36],[-.4,8.4,4,0])
  branch([-.7,7.4,.4,.38],[-2.5,10,1,.23],[-3,11.5,1.8,0])
  // The exposed ends divide once more before disappearing into the leaves.
  branch([-3,11.5,1.8,.16],[-2.5,12.4,1.4,.085],[-2.8,12.9,.8,0])
  branch([-3,11.5,1.8,.13],[-3.6,11.9,1.4,0])
  branch([4,8.9,-2,.19],[3.8,9.6,-1.3,.09],[4.4,10.1,-1,0])
  branch([5.6,5.2,.8,.22],[5.4,5.9,.25,.11],[5.7,6.5,-.4,0])
  branch([5.6,5.2,.8,.16],[6.3,5.4,1,.08],[6.6,5.2,1.7,0])
  branch([-.4,8.4,4,.23],[.2,9.2,3.6,.12],[.1,9.85,3,0])
  branch([.2,11.9,-.4,.25],[1.3,12.4,-.2,.14],[1.9,12.9,.3,0])
  // Cross the seasonal leaf cards as at the Zaporizhzhia oak.
  const clusters=[
    [-4.9,6.7,1.4,4.4],[5.2,5.6,.9,4.3],[-3.7,8.5,-1.2,5.8],[3.1,8,-1.8,5.6],
    [-1.4,8.2,3.2,5.8],[1.8,7,2.3,5.3],[-.4,8.7,-3.7,5.7],[-.2,8,.2,7],
    [-2.6,10.8,1.1,5.6],[-1.9,11.4,-1.7,5.1],[1.7,10.7,1.4,5.4],[.4,12,-.5,5.6]]
  clusters.forEach(([x,y,z,size],i)=>{
    for(const k of [0,1])s.put(x,y,z,size*1.23,size,1,0xb9c48a,card,leaves[0],0,
      new T.Quaternion().setFromEuler(new T.Euler(.31*Math.sin(i),i*2.4+k*Math.PI/2,0,'YXZ')))
  })
}
