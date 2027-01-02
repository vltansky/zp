import type {Point} from '../../../../types.ts'
import type {Scene} from '../../scene.ts'
import {aster,flowerStrip,petunia,rose} from '../parts/flowers.ts'

// Beds of roses, asters and petunias in regular shapes, along the mapped main alley of the City Garden.
const alley:Point[]=[[27814.77,24622.84],[27813.76,24687.79],[27812.97,24738.75],[27812.19,24788.91]]

const scene:Scene={
  name:'mariupolGardenAlley',
  points:alley,
  margin:3,
  draw(w,s){
    for(const [i,z] of [24634,24658,24682,24706,24730,24754,24778].entries()){
      const k=alley.findIndex((p,j)=>j>0&&z<p[1]),a=alley[k-1],b=alley[k]
      const u=(b[0]-a[0])/(b[1]-a[1]),x=a[0]+(z-a[1])*u
      for(const side of [-1,1]){
        const px=x+side*2.15
        s.at(px,0,z,Math.atan2(u,1))
        flowerStrip(s,5,1.1,t=>w.ground(px+u*t,z+t),[rose,aster,petunia][i%3])
      }
    }
  },
}
export {scene}
