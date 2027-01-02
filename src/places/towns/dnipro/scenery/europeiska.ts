import {pave,spot,turn,type Plan} from '../parts/paving.ts'
import {bench,lamp,youngTree} from '../parts/plazaFurniture.ts'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// Pedestrian Європейська from a photo taken above the square: setts from wall to
// wall, white disc lamps in two rows and young trees. Local z runs back from the
// square; the middle stays open.
const plan:Plan={p:[28448.36,284.62],u:[.795,.606]}
const lamps:Point[]=[],trees:Point[]=[],benches:[number,number,1|-1][]=[]
for(let k=0;k<7;k++){
  const z=-72-k*18
  lamps.push([20,z],[35,z-4])
  // Mapped trees and benches already stand at some of these places.
  if(k!==0&&k!==2)trees.push([17.5,z-9])
  if(k!==0&&k!==2&&k!==3&&k!==5)trees.push([39,z-9])
  if(k%2)benches.push([20.4,z-7,1],[35.6,z-10,1])
}
const at=(p:Point)=>spot(plan,...p),across:Point=[-plan.u[1],plan.u[0]]
const scene:Scene={name:'dniproEuropeiska',points:[[14,-68],[45,-68],[27,-110],[27,-150],[14,-195],[45,-195]].map(p=>at(p as Point)),margin:8,
  solids:[...lamps.map((p,i)=>solidBox(`dnipro/europeiska/lamp${i}`,at(p),.34,.34,...plan.u)),
    ...trees.map((p,i)=>solidBox(`dnipro/europeiska/tree${i}`,at(p),1.8,1.8,...plan.u)),
    ...benches.map(([x,z],i)=>solidBox(`dnipro/europeiska/bench${i}`,at([x,z]),2,.6,...across))],
  *draw(w,s,out){
    // The fronts stand closer together toward the far end.
    for(const [xs,zs] of [[[11.5,46.9],[-128,-65]],[[10.1,47.2],[-215,-128]]] as [Point,Point][]){
      out.add(pave(w,plan,xs,zs))
      yield
    }
    const yaw=turn(plan),stand=(p:Point,more=0)=>{const q=at(p);s.at(q[0],w.ground(...q)+.05,q[1],yaw+more)}
    for(const [i,p] of lamps.entries()){stand(p);lamp(s,0,0,0,i%4===1)}
    yield
    for(const [i,p] of trees.entries()){stand(p);youngTree(s,0,0,0,5.5+i*5%4*.6,i*1.9)}
    for(const [x,z,side] of benches){stand([x,z],x<27?Math.PI*1.5:Math.PI/2);bench(s,0,0,0,side)}
  }}
export {scene}
